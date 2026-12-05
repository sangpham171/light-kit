---
step: 00-request
runs:
  - agent: light-orchestrator
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 34 input · 762,964 cache read · 68,288 cache write · 18,509 output · 849,795 total
  time: 18m 42s
---

# Request 060 — test-first (TDD) implementation, tiered by task level, with a goal check

Date: 2026-12-05
Requested by: user (`/light-brainstorm` ×2, then `/light-request`)

## Original request
option 2 of round 1, together with option B of round 2

## Conversation context
| # | User turn | What it established |
|---|---|---|
| 1 | `/light-brainstorm` when implement a task, i want developer using Test Driven Developpement. the test must be useful and reflect the feature, not just to make coverage. The implement then a minimaliste to pass the test. The implementation must be in principle KISS keep it simple and stupid. The test case and implementation will work together by iteration to reach the final goal. Then verify every goal of the task that defined at the beginning | Goal: developer works test-first; tests prove behaviour, not coverage; minimal KISS code; iterate tests and code; goals fixed at task start and all verified at the end. |
| 2 | `/light-brainstorm` if using tdd for each test, the task will be long to finish. is there any better ideas for tdd by using AI ? it must be balance between test case, speed and quality | Constraint: one red/green loop per test is too slow; balance test quality, speed and cost. |
| 3 | `/light-request` option 2 of round 1, together with option B of round 2 | Scope: round 1 option 2 (per-task goals in the plan, logged red/green, goal-check table, `TDD` profile switch, `n/a` kinds) + round 2 option B (depth by task level: easy = code and tests then one proof run without the change; medium = batch red then green; hard = batch red then green goal by goal, optional independent test writer). |

### Decisions
- Round 1 option 2 + round 2 option B — the user's choice. Rejected: instruction only (no proof), hook enforcement (brittle across stacks, gameable, blocks Markdown-only work), classic per-test TDD as default (about two model turns per test), separate tester writing tests by default (two agents per cycle), test-after only (tests shaped by the code).
- Round 2 replaces round 1's per-test cycle: assistant's proposed default, accepted by choosing option B.

### Constraints and preferences
- Tests reflect the feature: one per goal, observable outcome, seen failing; no coverage targets.
- Minimal, KISS code: only what the failing tests require.
- Speed: few test runs per task; focused test file per loop, full suite once before commit.
- Kit constraints: one commit per task, R-009, R-012 (same wording everywhere), R-013, dependency-free, safety hooks unchanged.

### References
- Brainstorm: brainstorms/2026-12-05-tdd-implementation.md

### Still open
- Who writes the goals — proposed default: tech lead in `40-plan.md`; developer may add, never drop.
- Switch default for existing projects — proposed default: `on` (a missing value means `on`), with `n/a` kinds for non-code tasks.
- Test-first for review fixes — proposed default: yes for behaviour findings, no for wording or style.
- Independent test writer for hard tasks — proposed default: opt-in.
- Iteration cap — proposed default: 3 attempts to reach green, then escalate the model or report to the orchestrator.
