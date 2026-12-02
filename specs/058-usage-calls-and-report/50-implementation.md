---
step: 50-implementation
runs:
  - agent: light-orchestrator
    part: implementation, evidence and technical debt, done by the orchestrator in this session
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
  time: 0s
---

# Implementation log

## Tasks
| Task | Commit | Check |
|---|---|---|
| 1. calls per step | a0fd372 | token-usage tests 24/24; new test fails without the old-baseline guard (R-009) |
| 2. usage-report | 6fdec06 | `tests/usage-report.test.mjs` 3/3 |
| 3. install | c42a354 | `tests/kit.test.mjs` asserts the installed script |
| 4. docs | same commit | one definition sentence pasted in README, docs and the script header (R-012) |
| 5. baseline | 16f95ad | `baseline.md`: counts only |

## Decisions and deviations
- Scope narrowed after discovery: attribution unchanged (Round 2's misattribution claim was wrong, `20-discovery.md`).
- Calls live in `.light-kit/usage.json` only; the header format is unchanged so parsers in user projects keep working.
- A session baseline saved before calls were counted adds 0 calls to its next step instead of the whole session's calls.
- The report is read-only and does not read `hooks.token-usage`: R-010 concerns writers; nothing here writes.
- Step grouping in the report uses the number prefix, else the step name (older artifacts name the step).
- Task 1 was committed after only the hook tests ran; `tests/usage.test.mjs` (`deltaUsage` shape) failed until the docs commit fixed its expectation. Recorded under rules.

## Evidence
- AC1 — test — `node --test tests/hooks.test.mjs` ("counts model calls per step…") — a0fd372 — pass
- AC2 — test — `node --test tests/usage-report.test.mjs` — HEAD — pass
- AC3 — test — same file, read-only snapshot assertion — HEAD — pass
- AC4 — command — `npm test` → 290 pass, 0 fail — HEAD — pass
- AC5 — artifact — `specs/058-usage-calls-and-report/baseline.md` — HEAD — pass

## Technical debt
- TD-1: Copilot chat-panel records have no cache figures, so the report counts cached input as input for them — inherited, documented in `baseline.md`; not introduced.
- None introduced.

rules: see 60-conclusion.
