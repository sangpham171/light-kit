---
step: 50-implementation
runs:
  - agent: light-developer
    mode: session
    part: implementation of tasks 1-5
    model: claude-opus-5-6
    thinking: medium
    level: medium
  - agent: light-reviewer
    mode: subagent
    part: review round 1
    model: claude-sonnet-5-5
    thinking: high
    level: hard
  - agent: light-tester
    mode: session
    part: verification
    model: claude-opus-5-6
    thinking: medium
    level: medium
usage:
  tokens: 24 input · 3,063,836 cache read · 63,672 cache write · 29,330 output · 3,156,862 total
  time: 10m 31s
---

# Implementation log

## Progress
- Task 1 (577164e): usage stats split into agent runs, session roles and unconfirmed credits.
- Tasks 2 and 3 (one commit): `mode:` in every header, filled by `runs-fill`; rule 12 and hook docs.
- Task 4: a mode on every workflow step; lint enforces it.
- Task 5: the mode rule, its exceptions and the session-model rule in the orchestrator, skills, core rules and docs.

## Test-first cycles
| Task | Test | Goal | Failure reason |
|---|---|---|---|
| 1 | a header credit no call confirms is counted as unconfirmed… | AC1 | header credit was in `agents` |
| 1 | one count per header run, including repeated agents | AC1 | no `unconfirmed` |
| 1 | three stop-reconciliation tests | AC1 | header credit was in `agents` |
| 1 | a role done in the session is counted under session… | AC1 | session role was in `agents` |
| 1 | session and unconfirmed follow the headers… | AC1 | no `unconfirmed` |
| 1 | a header agent named like an object prototype key… | AC1 | no `unconfirmed` |
| 1 | a stats file from before session counting… | AC3 | no note in the table |
| 2 | mode: unknown, empty, placeholder or missing is filled… and the existing fill tests | AC2 | no `mode:` line in the file |
| 2 | mode: a claim the record contradicts is reported… | AC2 | no message |
| 2 | setRunFields: adds a missing mode line… | AC2 | text unchanged |
| 2 | artifact headers: every artifact template… | AC2 | template without `mode:` |
| 4 | lint wants a mode for every agent… | AC4 | lint silent |
| 4 | workflow steps: working roles run in the session… | AC4 | no modes parsed |
| 5 | token-saving and mode sentences are written verbatim… | AC5 | sentence missing |

| Task | Goal | Test or check | Result |
|---|---|---|---|
| 1 | AC1, AC3 | tests/agent-skill-usage.test.mjs; full suite 457 pass, 0 fail, 1 skipped | pass |
| 2 | AC2 | tests/runs-fill.test.mjs, tests/kit.test.mjs | pass |
| 3 | AC5 (record sentences) | tests/kit.test.mjs carriers; full suite 461 pass, 0 fail, 1 skipped | pass |
| 4 | AC4 | tests/kit.test.mjs; full suite | pass |
| 5 | AC5 (mode sentences) | tests/kit.test.mjs carriers; full suite 463 pass, 0 fail, 1 skipped | pass |

## Technical debt
- TD-1 workflow steps design, verify-and-review and conclude — name no skill, because their know-how is only in the role's agent file — status: deferred (it moves into skills when the agent files are removed, the later major version the user accepted)
- TD-3 `kit/hooks/checks/runs-fill.mjs` — `mode:` is filled only when the record also gives a model and an effort (review F-1.6) — status: deferred (stated in the hooks README; the agent still writes the mode itself)
- TD-2 `kit/hooks/lib/usage-stats.mjs` matching — an observed run and a header entry match by agent name only, so one can confirm another run of the same agent — status: deferred (needs a run identity in the header; documented in the hooks README)
## Decisions and deviations
- Five existing tests pinned 053's rule (a header credit raises the agent count). Their expectation changed because the goal changed.
- `session` and `unconfirmed` are derived from the headers at each reconcile, so they can go down; `agents` still never falls.
- The test for malformed `session`/`unconfirmed` values passed before the code too (the old reader dropped unknown fields). Kept as a guard for the new reader.
- Tasks 2 and 3 share one commit: the header rule, its hook and its pinned wording fail each other's tests when split.
- 065 TD-2 (header names used as keys without a guard) is resolved in `reconcileRuns`; 053 TD-1 is narrowed to TD-2 above.
- 059's instruction to run discover, verify-and-review and conclude as subagents is replaced by the user's choice; its short-report rule stays.
- A session step reads the role's agent file, so no role text was copied into skills.
## Verification (commands run and results)
Probe: a fresh project install driven through its own hooks (session write, reviewer call, a codex header without a mode).
- AC 1 — test + probe — tests/agent-skill-usage.test.mjs; probe table: A light-reviewer 1, R light-developer 1, ? light-tech-lead 1 — 8605f23 — pass
- AC 2 — test + probe — tests/runs-fill.test.mjs; the probe's header got `mode: session` — 8605f23 — pass (needs a record with a model and an effort, see TD-3)
- AC 3 — test — tests/agent-skill-usage.test.mjs, old and new stats file — 8605f23 — pass
- AC 4 — test — tests/kit.test.mjs, lint cases and shipped workflows — 8605f23 — pass
- AC 5 — test — tests/kit.test.mjs sentence carriers — 8605f23 — pass
- AC 6 — command — `npm test`: 465 tests, 464 pass, 0 fail, 1 skipped — 8605f23 — pass
## Review rounds
### Round 1 of 1
- F-1.1 [should-fix] kit/skills/light-review-cycle/SKILL.md — reviewers without write tools were told to write their round — status: fixed (8605f23)
- F-1.2 [should-fix] kit/agents/light-orchestrator.md — no fallback for a reviewer entry's model, thinking and level — status: fixed (8605f23)
- F-1.3 [should-fix] kit/skills/light-agent-selection/SKILL.md — mode exceptions sat under "must not change" — status: fixed (8605f23), own section
- F-1.4 [should-fix] orchestrator and model-routing descriptions stated the old behavior — status: fixed (8605f23)
- F-1.5 [nit] usage-stats.mjs — a header agent named like an inherited method stored junk — status: fixed (8605f23), test first
- F-1.6 [nit] runs-fill.mjs — mode not filled without a model and effort — status: deferred (TD-3)
- F-1.7 [nit] workflow step parser duplicated — status: fixed (8605f23), one parser in kit/hooks/lib/workflows.mjs
- F-1.8 [nit] docs left out light-tester for `tdd: independent` — status: fixed (8605f23)
- F-1.9 [nit] Verification section empty — status: fixed

Verdict: changes requested. All should-fix findings fixed; no second review (1 turn configured).
