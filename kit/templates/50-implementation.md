---
step: <step>
runs:
  - agent: <agent>
    mode: <session|subagent|unknown>
    part: <what this run produced>
    model: <model id or unknown>
    thinking: <reasoning setting or unknown>
    level: <easy|medium|hard|unknown>
usage:
  tokens: <input> input · <cache read> cache read · <cache write> cache write · <output> output · <total> total
  time: <time spent or unknown>
---

# Implementation log

## Progress
<!-- one line per task: task, short commit hash, subject -->
## Test-first cycles
<!-- With TDD on (see the `light-tdd` skill): one row per test of the red run, then one row per goal once the task passes. -->
| Task | Test | Goal | Failure reason |
|---|---|---|---|

| Task | Goal | Test or check | Result |
|---|---|---|---|

## Technical debt
<!-- Written by the developer when implementation is done (see the `light-tech-debt` skill). One line per item:
- TD-1 <where> — <what> — <why> — status: open | resolved (<hash>) | deferred (<reason, follow-up>) | noticed (pre-existing) -->
## Decisions and deviations
## Verification (commands run and results)
<!-- one line per item: AC n — evidence type — artifact or command — commit — result; files in specs/<NNN-slug>/evidence/
Each result starts with `pass`, `fail` or `not captured`.
The evidence role is the tester, or the developer when no tester step runs.
Only the evidence role writes evidence; a replaced line is kept and marked `superseded by <commit>`, never otherwise edited or deleted. -->
## Review rounds
<!-- Round n of N (see the `light-review-cycle` skill). One line per finding:
- F-1.1 [blocker|should-fix|nit] <path:line> — <problem> — suggested fix — status: open | fixed (<hash>) | declined (<reason>) | deferred (<reason>)
Verdict: approve | changes requested -->
