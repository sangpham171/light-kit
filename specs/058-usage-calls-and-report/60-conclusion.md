---
step: 60-conclusion
runs:
  - agent: light-orchestrator
    part: conclusion, written by the orchestrator in this session
    model: claude-opus-5-5
    thinking: unknown
    level: easy
usage:
  - step: 00-request
    tokens: 54 input · 2,121,985 cache read · 134,128 cache write · 39,746 output · 2,295,913 total
    time: 21m
  - step: 10-understanding
    tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
    time: 0s
  - step: 20-discovery
    tokens: 2 input · 147,813 cache read · 7,744 cache write · 1,072 output · 156,631 total
    time: 11s
  - step: 40-plan
    tokens: 38 input · 3,260,052 cache read · 35,030 cache write · 19,751 output · 3,314,871 total
    time: 4m 40s
  - step: 50-implementation
    tokens: 30 input · 3,126,925 cache read · 29,892 cache write · 17,074 output · 3,173,921 total
    time: 4m 47s
  - step: 60-conclusion
    tokens: 4 input · 442,589 cache read · 3,600 cache write · 3,021 output · 449,214 total
    time: 29s
  - step: total
    tokens: 128 input · 9,099,364 cache read · 210,394 cache write · 80,664 output · 9,390,550 total
    time: 31m 9s
---

# Conclusion — 058 calls per step and a usage report

## What changed
- `token-usage` now records each step's model calls in `.light-kit/usage.json` (header format unchanged). A step begun before calls were counted is marked incomplete; the state keeps the date counting began.
- New read-only command `node .light-kit/hooks/usage-report.mjs [--root <dir>] [--weights i,r,w,o]`: totals, price-weighted cost, share by component and by step, medians per workflow, top requests, context per model call.
- Docs: `kit/hooks/README.md`, `docs/usage.md` ("Measuring token use").
- Baseline for 059: `specs/058-usage-calls-and-report/baseline.md`.
- Scope correction: Round 2's "misattributed usage" claim was wrong (`20-discovery.md`); attribution unchanged.

Commits (`git log dbebadb..HEAD`):
- b245798 chore(rules): confirm R-009 and record findings of 058-usage-calls-and-report
- 91e3baf docs(spec): log review round 1 fixes for 058-usage-calls-and-report
- 66facdd docs(spec): refresh the 058 baseline with the fixed report
- f0c6e51 fix(docs): state the calls definition and the report's state scope as the code does
- fdb63d6 fix(hooks): merge conclusion and artifact usage rows, use true medians, report unreadable rows
- 4e53d50 fix(hooks): mark a step's call count incomplete when it began before calls were counted
- 0b4c409 docs(spec): log implementation of 058-usage-calls-and-report
- 16f95ad docs(spec): record the token usage baseline for 058-usage-calls-and-report
- c42a354 docs(hooks): describe model calls and the usage report
- 6fdec06 feat(hooks): add a read-only token usage report command
- a0fd372 feat(hooks): record model calls per step in the token usage state
- fa65bf4 docs(plan): plan request 058-usage-calls-and-report (5 tasks)

## Verification evidence
| AC | Evidence type | Artifact or command | Commit | Result |
|---|---|---|---|---|
| AC1 calls per step | test | `node --test tests/hooks.test.mjs` (calls tests) | 4e53d50 | pass |
| AC2 report figures | test | `node --test tests/usage-report.test.mjs`; guards mutation-tested | fdb63d6 | pass |
| AC3 read-only | test | snapshot assertion in the same file | fdb63d6 | pass |
| AC4 suite | command | `npm test` → 292 pass, 0 fail | f0c6e51 | pass |
| AC5 baseline | artifact | `baseline.md` (counts only) | 66facdd | pass |

## Key findings for 059
- Weighted cost is dominated by cache read (ai-it-team 75 %): context re-read on every call.
- Median context per model call: ai-it-team 144k, light-kit 73k; sessions of ≥200 calls ~203k vs ~49k under 50 calls.

## Deferred technical debt and open findings
- TD-1 (inherited): Copilot chat-panel records lack cache figures.
- TD-2: report reads only the project's own state; user-level installs get no calls.
- TD-3: named (unnumbered) old steps stay separate rows in "By step".

## Rules
- R-009 confirmed (count 3) with a manual check file; R-012 count 4; R-006 count 2; new pending R-014 (verify a claimed cause before acting), R-015 (run dependents' tests before committing a shared-module change).
