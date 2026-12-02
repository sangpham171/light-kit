---
step: 50-implementation
runs:
  - agent: light-orchestrator
    part: implementation, evidence and technical debt, done by the orchestrator in this session
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 30 input · 3,126,925 cache read · 29,892 cache write · 17,074 output · 3,173,921 total
  time: 4m 47s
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
- AC4 — command — `npm test` → 290 pass, 0 fail — c42a354 — superseded by f0c6e51
- AC4 — command — `npm test` → 292 pass, 0 fail — f0c6e51 — pass
- AC5 — artifact — `specs/058-usage-calls-and-report/baseline.md` — HEAD — pass

## Review round 1 (light-reviewer, subagent)
| Finding | Severity | Fix | Commit |
|---|---|---|---|
| F-1.1 a step begun before calls were counted looked recorded | blocker | `callsUnknown` on the step; report shows — | 4e53d50 |
| F-1.2 medians never tested; even count took the upper value | should-fix | mean of the two middle values; fixture with 2 and 3 per workflow | fdb63d6 |
| F-1.3 malformed-state fixture exercised no guard | should-fix | fixtures: no `calls`, `null` step, `callsUnknown`; each guard mutation-tested (5/5 fail when removed) | fdb63d6 |
| F-1.4 conclusion rows hid steps it does not list | should-fix | merge per step, artifact header fills gaps | fdb63d6 |
| F-1.5 docs calls definition differed from the code | should-fix | one sentence: "since the previous artifact write in the session" | f0c6e51 |
| F-1.6 user-level state not read, docs implied it was | should-fix | docs state the scope; report says why no calls | fdb63d6, f0c6e51 |
| F-1.7 older-format rows skipped silently | nit | counted and reported; name→number mapping not done (TD-3) | fdb63d6 |
| F-1.8 fallback read the conclusion's first row | nit | conclusion excluded from the fallback | fdb63d6 |
| F-1.9 `--root` without value, unreadable folder, CRLF | nit | exit 2, exit 2, CRLF accepted | fdb63d6 |
| F-1.10 no date for when calls start | nit | `callsSince` in state, printed | 4e53d50, fdb63d6 |

Evidence re-check after fixes: `npm test` → 292 pass, 0 fail (head); `baseline.md` regenerated with the fixed report (66facdd).
Verdict after fixes: all blockers and should-fix items fixed; review turns used: 1 of 1.

## Technical debt
- TD-1: Copilot chat-panel records have no cache figures, so the report counts cached input as input for them — inherited, documented in `baseline.md`; not introduced.
- TD-2: the report reads only the project's `.light-kit/usage.json`; user-level installs without `.light-kit/` get no calls (documented; F-1.6).
- TD-3: older artifacts that name a step (`implement`) instead of numbering it stay separate rows in "By step" (F-1.7).

rules: see 60-conclusion.
