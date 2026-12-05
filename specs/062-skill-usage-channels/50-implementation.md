---
step: 50-implementation
runs:
  - agent: light-orchestrator
    part: implementation (T1–T3) in place of light-developer (Agent plan in 10-understanding)
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 48 input · 3,244,857 cache read · 45,202 cache write · 24,089 output · 3,314,196 total
  time: 9m 21s
---

# Implementation

## Tasks
| Task | Commit | Red → green | Check |
|---|---|---|---|
| T1 prompt channel | 93b8443 | 7 tests failed (G1–G7), then pass | `node --test tests/agent-skill-usage.test.mjs` 38/38 |
| T2 shell read channel | c006d5e | 3 failed (G8, G9/G11, G12; G10 guard passed before — it fails if `kit/skills/` were matched) | 42/42 |
| T3 wording and table note | 2b8ab32 | 2 failed (G13, G14), then pass | `npm test` 315/315 |

## Decisions
- Prompt dedupe: no id (prompts carry no tool-call id). Shell reads: id `<tool_use_id>#<skill>` so a re-delivered call counts no skill twice.
- A write in `count()` failing still refreshes the request copy, as before (behavior kept).
- Installed-skill lookup probes `root`, `scope`, `kitHome` and `os.homedir()` × `.claude|.github|.copilot|.agents/skills/<name>/SKILL.md`.
- `cp`, `mv`, `echo`, redirect targets and `sed -i` are not reads.
- Accepted: a typed `/light-x` followed by a `Skill` call or a `SKILL.md` read of the same skill in the same turn counts twice (a second load).

## Debt and open items
- Live prompt payload per client not captured (Claude tag form and raw form both handled; Copilot, Cursor, Codex unverified).
- Option B (skills applied from memory) still uncounted — map Option B, later request.
- R-001: earlier debt "Cursor and Codex matchers do not list agent or skill tools" (README) still open; the prompt channel works for them if they send `prompt`.

## Verification

Tester run at HEAD (base 1d69a1a). Commands: `node --test tests/agent-skill-usage.test.mjs` pass 44/44; `npm test` pass 315/315. Probes: installed hook (claude client) on temp projects, script `/private/tmp/claude-501/s/237296057930/scratchpad/probe.mjs`; mutations on a copy of the repo.

| Item | Result |
|---|---|
| AC1 prompt cases | pass (probe: `/light-plan 1`, command-name tag, mid-sentence, unknown name) |
| AC2 shell cases | pass (installed path counts; `kit/skills/` does not) |
| AC3 assertions can fail | partial: 6 of 7 mutations caught; F-T.1 survives |
| G1-G14 | pass; G6 prompt with secret exits 2 and counts nothing |

### Edge cases that behave as intended
Prompt counted: leading spaces, tab, leading newline, CRLF after name, `/light-plan\xa0x`, `<command-name>light-plan</command-name>` (no slash). Not counted: `/LIGHT-PLAN`, `/light-Plan`, `//light-plan`, `"/light-plan"`, `run\n/light-plan`, `/light-plan-x` (unknown). Shell counted: quoted path with spaces, `./` prefix, `--`, `&`, newline-separated segments (two skills), `cat x > .claude/skills/light-triage/SKILL.md` (reads light-plan only), `sed -n -e`. Not counted: `sed -i`/`-ni`, `>>` target, `tee`, `cp`, `ls`, `diff` of an installed vs kit file.

### Findings
- **F-T.1 (medium, R-009)**: no test fails if the `(?=\s|$)` boundary in `TYPED_COMMAND` is removed (mutation survived, 44/44). Add a fixture: `/light-plan.` or `/light-plan,` must count nothing. Behavior itself is correct today.
- **F-T.2 (low)**: shell channel does not check that the skill is installed (the prompt channel does). `cat .claude/skills/light-nope/SKILL.md` counts `light-nope: 1` and adds a bogus column. Same for a path that does not exist.
- **F-T.3 (low)**: `\b` after `SKILL.md` also matches `SKILL.md.bak`, and the regex is case-insensitive (`.CLAUDE/skills/LIGHT-PLAN/skill.md` counts as light-plan). A backup copy read counts as a use.
- **F-T.4 (low, surprising)**: `grep -rn foo .claude/skills/light-plan/SKILL.md` counts a use (grep/rg are readers), a search is not applying the skill. Undecided in 10-understanding ("grep?"); record the decision.
- **F-T.5 (low, undercount, accepted limit)**: not counted: `bash -c "cat …"`, `sh -c '…'`, `xargs cat`, `(cat …)`, `$(cat …)`, `time`/`env FOO=1`/`nice` prefixes, `git show HEAD:.claude/skills/…`, `grep -r foo .claude/skills` (directory). Document as known limits in hooks README or accept.
- **F-T.6 (low)**: `/light-plan.` and `/light-plan,` / `/light-plan:` (punctuation right after the name) count nothing; a user typing a trailing period loses the count. Clients send commands with a space, so likely fine; note only.
- **F-T.7 (info)**: no dedupe for prompts: a re-delivered prompt event counts twice (accepted in plan). Live payload per client remains unverified (open item already logged).

## Fix round 1
| Finding | Fix | Test (seen failing on the pre-fix code) |
|---|---|---|
| F-1.1 warn-mode prompt not counted | `blocksPrompt()` exported by `redact-prompt-secrets`, used by the usage check (one predicate, no drift) | "a prompt the secret check only warns about is still counted" |
| F-1.2 tests read the real HOME | `prompt()`/`shell()` run with an empty temp HOME | "a skill installed only for the user counts…" |
| F-1.3, F-T.3 `SKILL.md.orig`, case-insensitive | end anchor `(?![\w.~-])`, no `i` flag | "a search, a backup copy and an in-place edit…" |
| F-1.4 `--in-place=.bak` | `startsWith('--in-place')` | same |
| F-1.5, F-T.4 grep/rg | dropped from readers: a search does not apply the skill | same |
| F-1.6 doubled "and" | sentences reworked around S1 (S1 verbatim) | carrier test |
| F-1.7 record-usage header stale | comment lists only uses no record covers | — (comment) |
| Spec fit: tag anywhere | tag counts only when it opens the prompt | "a command tag pasted inside a longer prompt…" |
| Spec fit: README Cursor/Codex | narrowed to agent/skill tool calls | — (doc) |
| F-T.1 boundary unpinned | fixture `/light-plan.`, `/light-plan,` | fails when `(?=\s|$)` is removed (mutation run) |
| F-T.2 shell skill not installed | shell reads filtered by the same `installed()` lookup | "…installed nowhere does not" |
| F-T.5 `bash -c`, `xargs`, subshell | accepted limit, documented in hooks README and `record-usage.mjs` | — |
| F-T.6, F-T.7 | accepted (clients send a space; one hook call per prompt) | — |

Check: `node --test tests/agent-skill-usage.test.mjs` 49/49; `npm test` 320/320.

## Verification after fix round 1
Commit under test: c2c09cb. Evidence role: tester.

| Finding | Check | Result |
|---|---|---|
| Suite | `node --test tests/agent-skill-usage.test.mjs` | pass 49/49 |
| Suite | `npm test` | pass 320/320 |
| F-T.1 boundary | probe: `"/light-plan"` in quotes counts 0; `/light-plan x` counts; fixture `/light-plan.`, `/light-plan,` in tests | pass |
| F-T.2 shell skill not installed | probe: `cat .claude/skills/light-nope/SKILL.md` counts nothing | pass |
| F-T.3 `.bak`/case | probe: `SKILL.md.bak` and `.CLAUDE/skills/LIGHT-PLAN/skill.md` count nothing | pass |
| F-T.4, F-1.5 grep/rg | probe: `grep -r`, `grep -rn ... SKILL.md` count nothing | pass |
| F-1.1 warned prompt | probe: prompt with a fake secret is blocked (exit 2, none); warn-mode covered by test "a prompt the secret check only warns about is still counted" | pass |
| F-1.2 real HOME | tests run with an empty temp HOME (suite passes) | pass |
| F-1.3, F-1.4 backup, `--in-place` | probe: `sed -ni` counts nothing; `cp`, `tee`, `>>` into a skill count nothing | pass |

Evidence freshness: `git log 1d69a1a..HEAD --oneline -- kit/hooks/checks/agent-skill-usage.mjs tests/agent-skill-usage.test.mjs` lists c2c09cb, 2b8ab32, c006d5e, 93b8443; all earlier evidence on those files is superseded by this run at c2c09cb.

New findings: none (F-T2: none). Accepted limits unchanged: `bash -c`, subshell, `time`/`env`/`nice` prefixes, `xargs` reads are not counted.
