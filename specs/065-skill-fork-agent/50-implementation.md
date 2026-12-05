---
step: implement
runs:
  - agent: light-developer
    part: implementation
    model: unknown
    thinking: unknown
    level: medium
  - agent: light-developer
    part: fix round 1
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 32 input · 1,933,005 cache read · 34,998 cache write · 6,907 output · 1,974,942 total
  time: 15m 26s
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
- TD-5 kit/agents/light-brainstormer.md, kit/skills/light-brainstorm/SKILL.md — in a git worktree `.git` is a file, so the no-shell `.git/HEAD` fallback cannot read the commit and a fork writes `Code at: unknown` (F-1.7) — status: accepted (`unknown` is the allowed value; reading `gitdir:` would add another path to follow, outside this request)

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

## Verification

Developer runs:
- npm test before each code commit: T2 369 pass / 0 fail (370 tests); T4 375/0 (376); T5 383/0 (384); T6 383/0 (384); final after TD-1: 384 pass / 0 fail / 1 skipped (385).
- Spike usage side effect: `.light-kit/agent-skill-usage.*` and the request copy restored from the pre-spike backup.

Tester run at HEAD 9599722, scratch install in /private/tmp/claude-501/s/893289244480/scratchpad/inst2.

| Req | Command | Result | Verdict |
|---|---|---|---|
| all | `npm test` | 385 tests, 384 pass, 0 fail, 1 skipped | pass |
| 1 | `npm run install-kit -- <scratch>/inst2` (claude, copilot, cursor, codex: 242 files); `head` of each client's light-brainstorm skill | .claude skill has `context: fork`, `agent: light-brainstormer`, `background: false`; .github and .agents skills have only name and description; cursor rule has none | pass |
| 1 | `grep -rlE '^(context: fork\|agent:\|background:)'` over every installed client skill and rule | only .claude/skills/light-brainstorm/SKILL.md matches | pass |
| 2 | `grep tools .claude/agents/light-brainstormer.md` on the install; pinned by the T2 test | `tools: Read, Grep, Glob, Write, Edit` (no Skill, no Agent) | pass |
| 3 | Fixture session (transcript_path plus subagents/ with a fork meta, and two metas carrying `toolUseId`); stop payload through the installed `run.mjs --client claude --event stop`, twice | exit 0 both times; `agents` = `{light-brainstormer: 1}`; the `toolUseId` metas (light-developer, light-tester) not counted | pass |
| 3 | Added a second fork meta, stopped again | `light-brainstormer: 2`, forks list `[f1, f2]`; no recount of f1 | pass |
| 3 | Same payload with `--client codex` | count unchanged (2) | pass |
| 4 | `grep subagents docs/safety-hooks.md kit/hooks/README.md`; FORK_CHANNEL test in tests/kit.test.mjs (covered by `npm test`) | sentence present in both docs | pass |


Tester re-verification after fix round 1, HEAD e5f510c, scratch install /private/tmp/claude-501/s/893289244480/scratchpad/inst3 (fresh `npm run install-kit`).
Staleness check: `git log 9599722..HEAD -- <files>` lists commits for every earlier line (Req 1: kit, tools; Req 2: kit; Req 3: kit/hooks, tools; Req 4: docs/safety-hooks.md, kit/hooks/README.md), so each was captured again at e5f510c.

| Req | Command | Result | Verdict |
|---|---|---|---|
| all | `npm test` at e5f510c | 391 tests, 390 pass, 0 fail, 1 skipped | pass |
| 1, 2 | fresh install; `grep -cF` of the F-1.1 sentence in installed claude files | skill: 1, light-brainstormer agent: 2 (step 3 and Rules) | pass |
| 3 (F-1.2) | installed `run.mjs --client claude --event stop` on a fixture session: first stop, then an old-mtime (2020) fork meta plus a new one, stop twice | first stop: exit 0, `forksSince` set, no agents; then `forks: [new1]`, `light-brainstormer: 1`; second stop no recount | pass |
| 3 (F-1.3) | `api/.light-kit/agent-skill-usage.json` with `forks: [x9]`; fork metas x9 and y9; stop | x9 skipped, y9 counted: `forks: [new1, y9]`, `light-brainstormer: 2` | pass |
| 4 | docs sentence | pinned by FORK_CHANNEL in `npm test` (docs changed in a05d4e0) | pass |

## Fix round 1
| Finding | Fix | Commit | Test |
|---|---|---|---|
| F-1.1 should-fix | One canonical sentence (R-012) in the skill and twice in the agent (step 3, Rules): in a fork (no orchestrator) the run adds the `00-request.md` reference line itself, the only specs edit allowed | cb4e3da | tests/kit.test.mjs FORK_REFERENCE in both installed files; seen red first |
| F-1.2 should-fix | Stats keep `forksSince`; the first scan with a valid transcript records it (even with no fork yet) and a meta whose mtime is older is not counted; readStats keeps only a parseable time, so record-usage and backfill round-trip it; docs sentence updated in the hook header, docs/safety-hooks.md, kit/hooks/README.md and FORK_CHANNEL | a05d4e0 | first scan skips a pre-existing fork; old-mtime meta (utimesSync) not counted; readStats/record-usage/backfill keep `forksSince`; all seen red first |
| F-1.3, F-1.4 nit | Fork ids of every root's stats (`roots(ctx)`) are checked before the transcript is read | af588a1 | id in a sub-project's stats is not counted again; seen red first. F-1.4 has no observable effect beyond F-1.3 (same result), covered by that test |
| F-1.5 nit | `lstatSync` regular-file check before reading a meta or a transcript; meta over 64 KB skipped | 91c3fa8 | oversize and symlinked meta skipped; symlinked transcript not read; each seen red first |
| F-1.6 nit | Lint moved above the purpose comment | 9e5d3d1 | npm test |
| F-1.7 nit | Recorded as TD-5, no code change | this log | n/a |

Decisions:
- F-1.2: a scan also needs the transcript file to exist, so a stop with a made-up `.jsonl` path writes no baseline (keeps the "invalid paths count nothing" test true).
- F-1.2: fork tests now run one stop (`begin`) before creating the fork, since a fork older than the baseline is history by design. Cost: a fork in the first turn after install is not counted (R-006: history begins at install).
- Merged the two Verification sections into one; the tester's table is unchanged.

Verification: npm test before each commit; final 391 tests, 390 pass, 0 fail, 1 skipped.
