---
step: implement
runs:
  - agent: light-developer
    part: tasks T1–T5, technical-debt pass and review round 1 fixes
    model: claude-opus-5-5
    thinking: medium
    level: hard
usage:
  tokens: 50 input · 3,183,626 cache read · 80,983 cache write · 28,694 output · 3,293,353 total
  time: 12m 5s
---

# Implementation log

## Progress
- T1 ffacfea feat(brainstorm): signed header in the map template and header hooks on maps
- T2 5f3bbd3 feat(token-usage): fill a brainstorm map's round rows and total
- T3 b44a323 feat(token-usage): charge a request's brainstorm rounds to its brainstorm step
- T4 630009e feat(usage-report): report brainstorm maps in their own section
- T5 e87c94f docs(brainstorm): maps carry the signed header in rule 12, skill, agent and docs
- TD-1 3785c70 refactor(token-usage): share the usage entry span between rewrite and map rows

## Test-first cycles
| Task | Test | Goal | Failure reason |
|---|---|---|---|
| T1 | kit.test `brainstorm template: a signed header…` | template header + `Request:` per round (AC1) | template had no header |
| T1 | hooks.test `artifact-header: a dated brainstorm map needs the header…` | warn / silent / ignore notes.md (AC2) | map not in RUNS_ARTIFACT: no warning (empty output) |
| T1 | runs-fill.test `brainstorm map written in the main session…` | last round's entry filled (AC3) | map not in RUNS_ARTIFACT: entry left `unknown` |
| T2 | usage.test `parseUsage and parseDuration…` | inverse parsers | exports missing |
| T2 | hooks.test 6 `token-usage: a map…` tests + malformed state test | round-1 + total, round-1 kept byte for byte, reset keeps rows, seed from header, body kept / no rewrite, no usage → message, sanitised state (AC4, R-002, R-020) | maps not matched: file untouched |
| T3 | hooks.test `a round whose Request names an existing request…` | `brainstorm` step + `request:` on the row + conclusion row (AC5) | no attribution |
| T3 | hooks.test `a standalone round, a missing request or …` | none / missing folder / `specs/001-x/../001-x` / earlier round only → nothing | green before (negative); proven able to fail by mutation: section scope removed → fails, slug check removed → fails on the path case (R-009) |
| T4 | usage-report.test `a Brainstorms section…` | section, notes.md ignored, totals unchanged (AC6) | no section |
| T5 | kit.test `brainstorm maps carry the signed header…` | MAP_HEADER / MAP_APPEND verbatim in rule 12, skill, agent, hooks README, docs (R-012) | sentences absent |

| Task | Goal | Test or check | Result |
|---|---|---|---|
| T1 | AC1–AC3 | focused tests + `npm test` | pass (438: 437 pass, 1 skipped) |
| T2 | AC4 | focused tests + `npm test` | pass (446: 445 pass, 1 skipped) |
| T3 | AC5 | focused tests + mutation checks + `npm test` | pass (448: 447 pass, 1 skipped) |
| T4 | AC6 | focused tests + `npm test` | pass (449: 448 pass, 1 skipped) |
| T5 | AC1 docs, R-012 | focused tests + `npm test` | pass (450: 449 pass, 1 skipped) |

## Technical debt
- TD-1 kit/hooks/checks/token-usage.mjs — `mapRows` copied the end-of-entry scan of `rewriteUsage` — written in T2 — status: resolved (3785c70, shared `usageSpan`)
- TD-2 kit/hooks/checks/token-usage.mjs — the round is the body's last `## Round N` heading, not proven to be the one the write touched (R-024): an edit to an earlier round was charged to the latest — status: resolved (01067b1, review F-1.1: a map write is charged only when it landed in the last round's section; shared `wroteRange` in lib/runs.mjs, also used by runs-fill)
- TD-3 kit/hooks/usage-report.mjs — keeps its own `TOKENS` regex although `parseUsage` now exists in lib/usage.mjs — status: noticed (pre-existing; the report also reads rows without the total figure)
- Earlier debt (R-001): 066 TD-3 (a whole-file Write fills the last `unknown` entry) now also applies to maps — still open; 066 TD-4 (transcript read twice per write) applies to map writes too — still open; 066 TD-5 (state rows never pruned) — still open, maps add a small `brainstorms` object.

## Decisions and deviations
- Agent selection: the discovery step was folded into 10-understanding.md and the brainstorm map `brainstorms/2026-12-06-brainstorm-header.md` (both cite the files read); the plan step (tech-lead) was written by the orchestrator (`part:` in 40-plan.md).
- A round with no record in the state starts from the figures its header row already holds (`callsUnknown` set), so a state reset never loses the current round's earlier figures; a template placeholder row does not parse and starts at zero.
- A single unnamed `usage:` block in a map (step form) yields no rows and is replaced by the list.
- Row order: rounds in numeric order, rows with other ids after them, `total` last.
- `Request:` is read only inside the current round's section; the slug must be one path segment of `[\w.-]` (not `.`/`..`) and `specs/<slug>/` must exist next to `brainstorms/`. A malformed request record in the state is left alone (no attribution).
- The template keeps its top-level `Request:` line (the map's link, request 061); the per-round line is the attribution.
- The runs-fill map test compares only the `runs:` part: token-usage fills the usage rows in the same hook run.
- The usage-report Brainstorms section carries one line saying request rounds are already in the totals.

## Verification (commands run and results)
- Review round 1 — command — `npm test` — 4dbd1c8 — pass (453 tests: 452 pass, 0 fail, 1 skipped)
- AC1 — test — tests/kit.test.mjs (template + sentences) — e87c94f — pass
- AC2 — test — tests/hooks.test.mjs artifact-header map test — ffacfea — pass
- AC3 — test — tests/runs-fill.test.mjs map test — ffacfea — pass
- AC4 — test — tests/hooks.test.mjs token-usage map tests — 5f3bbd3 — pass
- AC5 — test — tests/hooks.test.mjs request attribution tests — b44a323 — pass
- AC6 — test — tests/usage-report.test.mjs Brainstorms test — 630009e — pass
- AC7 — command — `npm test` — 3785c70 — pass (450 tests: 449 pass, 0 fail, 1 skipped)

## Review rounds

## Review round 1 fixes
| Finding | Severity | Status | Commit | Test |
|---|---|---|---|---|
| F-1.1 | should-fix | fixed (closes TD-2) | 01067b1 | tests/hooks.test.mjs `a map edit is charged only when its new text lands in the last round…` (preamble, earlier round, ambiguous text → nothing; last round → round-2 + request) and `an untouched map write leaves its delta to the next artifact`; red before the fix |
| F-1.2 | should-fix | fixed | d3a7ad2 | tests/usage-report.test.mjs Brainstorms test: a round for 001-a joins its totals (10,338) when the conclusion has no brainstorm row, and is not added again once it has one; README and docs reworded to match |
| F-1.3 | nit | fixed | 2380304 | tests/hooks.test.mjs `a malformed requests record never throws on a map write` (`requests`: 5, `brainstorm`: 5, `steps`: 7, `__proto__` key); red before the fix |
| F-1.4 | nit | documented | 4dbd1c8 | — (kit/hooks/README.md and docs/usage.md: recovered figures go to the map row only; In a request counts the whole row) |
| F-1.5 | nit | fixed | d3a7ad2 | usage-report reads round rows with `parseUsage`; same Brainstorms test |
| Tester defect (low) | — | known limitation, no fix | 4dbd1c8 | — after a state reset the first write (map round or artifact) absorbs the session's earlier use; documented |

## Verification (tester)

runs:
  - agent: light-tester
    part: independent verification of AC1-AC7 and edge cases
    model: claude-sonnet-5-5
    thinking: unknown
    level: unknown

Commit: HEAD (ab61685). Driver: scratchpad script installing the kit into a temp project and calling `.light-kit/hooks/run.mjs` with a fake transcript.

| AC | Evidence | Result |
|---|---|---|
| AC1 | npm test (kit.test template + pinned sentences) | pass |
| AC2 | dated map without header warns; `brainstorms/notes.md` silent | pass |
| AC3 | runs-fill map test in npm test | pass |
| AC4 | round 1 fills round-1 + total; round 2 keeps round-1 row, adds round-2; state reset keeps earlier rows | pass |
| AC5 | round with `Request: specs/001-x` adds `request: 001-x` and a `brainstorm` row in the conclusion; standalone, missing-folder rounds add nothing | pass |
| AC6 | usage-report prints `## Brainstorms`; totals count the request round once | pass |
| AC7 | `npm test`: 450 tests, 449 pass, 0 fail, 1 skipped | pass |

Edge cases: map without a Round heading counts into round-1, no crash. Missing request folder: map only. `__proto__` slug and `__proto__` keys in state: no crash, no pollution. CRLF map: header not parsed, a message is printed, file untouched (safe fallback, no CRLF support).

Findings:
- low: after a state reset, the current round's row is seeded from its header row plus the whole session total since zero, so round 2 became 207 input (header 50 + the full session 157, which includes round 1's use). Repro: write round 1, round 2 (Request specs/001-x), delete .light-kit/usage.json, append transcript, write the map again. Same limitation as artifacts after a reset (066 TD-4/TD-5 area); not fixed.
