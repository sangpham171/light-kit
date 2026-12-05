---
step: implement
runs:
  - agent: light-developer
    model: unknown
    thinking: unknown
    level: medium
usage:
  tokens: 6 input · 317,431 cache read · 6,543 cache write · 1,308 output · 325,288 total
  time: 3m 19s
---

# Implementation log

## Progress
- T1 86555f3 docs(spec): record skill-tool fork meta spike
- T2 e027725 feat(build): fork light-brainstorm into light-brainstormer on Claude
- T3 4c75dc5 docs(kit): let light-brainstormer run as a slash-command fork
- T4 b21d9f4 feat(hooks): keep counted fork ids in usage stats
- T5 c6d87a8 feat(hooks): count slash-command forks as agent runs
- T6 632dd58 docs(hooks): document skill forks and their usage count
- TD-1 f78007f test(kit): pin the fork counting sentence in both hook docs

## Spike (T1): meta shape of a Skill-tool fork
- Scratch skill `~/.claude/skills/lk-fork-test2` (`context: fork`, `agent: light-tester`, `background: false`), run `claude -p "Use the Skill tool to run the lk-fork-test2 skill" --output-format json` from the repo (session e2593bde…), then deleted.
- Main transcript: one `Skill` tool call (`toolu_01CD…`, input `{skill: "lk-fork-test2"}`).
- Skill-tool fork meta keys: `agentType`, `isBuiltIn`, `spawnDepth`, `requestShape`, `requestNonInteractive`, `model`, `modelNotNamed`, `pickedEffortModel`. No `toolUseId`, no `description`.
- Typed fork meta keys (session 1973838a…): `agentType`, `isBuiltIn`, `requestShape`, `requestNonInteractive`, `model`, `modelNotNamed`, `pickedEffortModel`. No `toolUseId`, no `description`.
- Fork transcript `agent-<id>.jsonl` first line: `type: user`, `isSidechain: true`, `agentId`, `cwd`, `sessionId`; content = "Base directory for this skill: …" + skill body.
- Classification T5 uses (unchanged from plan): a `subagents/agent-<id>.meta.json` **without `toolUseId`** is a fork. Both fork kinds match; Agent-tool spawns carry `toolUseId`. The Skill-tool call counts the skill side only (via `callOf`), the meta the agent side: no double count. No deviation.
- Side effect handled: the spike's hooks counted `lk-fork-test2` in `.light-kit/agent-skill-usage.*` and the request copy; the four files were restored from a backup taken before the run.

## Test-first cycles
| Task | Test | Goal | Failure reason |
|---|---|---|---|
| T2 | Claude forks light-brainstorm … no other skill or client gets the fork keys | AC1 frontmatter, pairing set | set of skills with `agent` was `[]`; after adding the source key, frontmatter values were absent |
| T2 | lint reports a skill whose agent names no kit agent | lint | no lint error for `light-nope` |
| T2 | the forked light-brainstormer cannot start skills or agents | AC2 tools | pin: passed before the change (regression guard; fails if a tool is added) |
| T3 | light-brainstormer can run the skill as a fork | commit w/o shell, no mid-run questions, no second read | the three sentences missing in skill and agent |
| T4 | readStats keeps forks as strings only … | forks sanitised, ≤500 | `forks` dropped (undefined) |
| T4 | recordFork adds a fork id once | dedupe | stub returned true twice |
| T4 | record-usage keeps the counted forks | round-trip | `forks` dropped on rewrite |
| T4 | backfill keeps the counted forks (tests/backfill-usage.test.mjs) | round-trip | `forks` dropped on rewrite |
| T4 | recordCall refuses a name that would reach the prototype | R-020 | returned true for `__proto__`; request guard confirmed red by removing it |
| T5 | (a) counts its agent once, in the working request and its copy | count | no stats file |
| T5 | (b) Agent-tool spawn beside a fork is not counted again | no double count | no stats file |
| T5 | (c) counted once across stops, after `recent` turned over | dedupe | no stats file |
| T5 | (d) prompt names another active request | request rule | no count in 002-y |
| T5 | (e) invalid records and transcript paths | silent, no count | control fork not counted |
| T5 | (f) header in the same turn | ordering | `forks` empty; confirmed red with the post-tool scan removed (count 2) |
| T5 | (g) Claude only | client | confirmed red with the client guard removed |
| T5 | (h) switched-off hook | off | pin: run.mjs skips an `off` check; passed before the change |

| Task | Goal | Test or check | Result |
|---|---|---|---|
| T1 | meta keys and rule recorded | this log | pass |
| T2 | AC1, AC2, lint | node --test tests/kit.test.mjs tests/models.test.mjs | pass 88/0 |
| T3 | fork wording | node --test tests/kit.test.mjs | pass 41/0 |
| T4 | forks list, R-020 | focused files, then npm test | pass |
| T5 | AC3 (a)–(h) | node --test tests/agent-skill-usage.test.mjs | pass 57/0 |
| T6 | AC4 docs | grep "subagents" docs/safety-hooks.md kit/hooks/README.md; FORK_CHANNEL test | pass |

## Technical debt
- TD-1 docs/safety-hooks.md, kit/hooks/README.md — the canonical fork-channel sentence (R-012) was only checked by grep (T6 `tdd: n/a`) — status: resolved (f78007f; test, seen failing with the sentence removed from the README)
- TD-2 kit/hooks/lib/usage-stats.mjs `reconcileAgents` — an agent name from a `runs:` header is used as a plain-object key without the `__proto__`/`constructor`/`prototype` guard (R-020); assigning a number there is a no-op, so no corruption seen — status: noticed (pre-existing, outside this request's goals)
- TD-3 .light-kit/rules.md — IDs R-020 and R-021 are each used twice for different rules — status: noticed (pre-existing; for the orchestrator, light-rules)
- TD-4 Fork counting is verified only against the meta format observed in Claude Code 2.1.337 (spike); a format change makes the hook count nothing, silently — status: deferred (accepted risk in 40-plan Risks; no fix possible ahead of the change)

## Decisions and deviations
- T1: no deviation — the Skill-tool fork carries no `toolUseId`, so T5 keeps "no `toolUseId` = fork". A Skill-tool fork additionally has `spawnDepth`.
- T2: the fork keys are derived in `CLIENTS.claude` from `meta.agent` (`context: fork`, `agent`, `background: false`); lint message: "<file>: skill agent names no agent <name>".
- T3: the three canonical sentences are appended next to the existing ones; BS_PASS ("… or `unknown` when none was given") is canonical in four files (R-012) and was left unchanged; the new FORK_COMMIT sentence narrows its `unknown` case to "none of these can be read" for a run without a given commit and without a shell.
- T4: goal added — `recordCall` also refuses an unsafe **request** name (same R-020 class); test added and seen red.
- T5: forks are scanned before **every** post-tool reconcile (call served or artifact written), not only on an artifact write — discovery requires the scan before any reconcile, else a header reconciled on an `Agent` call could precede the fork count. Cost: one `readdir` per agent/skill call or artifact write.
- T5: agent names must match `^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$` (rejects newlines/table breaks and `__proto__`); a rejected fork's id is not stored.
- T5 test (c): the 250 later `Agent` calls are simulated by writing 250 ids into `recent` (one spawn each would add ~25 s to the suite); same effect on a fork id kept in `recent`.
- T5 test (g): first version read the stats file after a codex stop (ENOENT, wrong failure reason); changed to assert the file is absent, then confirmed red with the client guard removed.
- T5 test (f): added the assertion `forks == ['f1']` after the Write, because the header alone already gave 1 before the change (R-009).

## Verification (commands run and results)
- npm test before each code commit: T2 369 pass / 0 fail (370 tests); T4 375/0 (376); T5 383/0 (384); T6 383/0 (384); final after TD-1: 384 pass / 0 fail / 1 skipped (385).
- Spike usage side effect: `.light-kit/agent-skill-usage.*` and the request copy restored from the pre-spike backup.
