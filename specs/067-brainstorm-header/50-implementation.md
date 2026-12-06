---
step: implement
runs:
  - agent: light-developer
    model: claude-opus-5-5
    thinking: medium
    level: hard
usage:
  tokens: 6 input · 447,128 cache read · 4,944 cache write · 4,628 output · 456,706 total
  time: 1m 40s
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
- TD-2 kit/hooks/checks/token-usage.mjs — the round is the body's last `## Round N` heading, not proven to be the one the write touched (R-024): an edit to an earlier round is charged to the latest — accepted in 10-understanding Assumptions — status: deferred (needs the edit's offsets as runs-fill uses; follow-up only if maps get edited across rounds)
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
- AC1 — test — tests/kit.test.mjs (template + sentences) — e87c94f — pass
- AC2 — test — tests/hooks.test.mjs artifact-header map test — ffacfea — pass
- AC3 — test — tests/runs-fill.test.mjs map test — ffacfea — pass
- AC4 — test — tests/hooks.test.mjs token-usage map tests — 5f3bbd3 — pass
- AC5 — test — tests/hooks.test.mjs request attribution tests — b44a323 — pass
- AC6 — test — tests/usage-report.test.mjs Brainstorms test — 630009e — pass
- AC7 — command — `npm test` — 3785c70 — pass (450 tests: 449 pass, 0 fail, 1 skipped)

## Review rounds
