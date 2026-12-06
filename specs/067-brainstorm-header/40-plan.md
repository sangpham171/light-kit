---
step: plan
runs:
  - agent: light-orchestrator
    part: plan (tech-lead step done by the orchestrator; recorded in 50-implementation)
    model: claude-opus-5-5
    thinking: medium
    level: medium
usage:
  tokens: 80 input · 3,559,605 cache read · 152,161 cache write · 41,721 output · 3,753,567 total
  time: 10m 20s
---

# Plan

TDD on: each task writes its failing test first (`tests/hooks.test.mjs`, `tests/runs-fill.test.mjs`, `tests/kit.test.mjs`), then the code. Focused test file per task, `npm test` before each commit (R-015).

- [x] T1 Template + pattern (AC1, AC2, AC3) — level: easy
  - `kit/templates/brainstorm.md`: front-matter header (step: brainstorm; runs entry `agent: light-brainstormer`, `part: round 1`, placeholders as in `10-understanding.md` template; `usage:` list with `- step: round-1` and `- step: total` rows using the conclusion row placeholders). Add `Request: <specs/NNN-slug or none>` line after `Depth:` in the round. Keep the `## Round 1 — <YYYY-MM-DD>\nCode at: <commit>\nDepth: <quick|full>` sequence.
  - `kit/hooks/lib/runs.mjs` RUNS_ARTIFACT += `/(^|\/)brainstorms\/\d{4}-\d\d-\d\d-[^/]+\.md$/`.
  - Check: artifact-header warns on a dated map without header, silent with complete header, silent on `brainstorms/notes.md`; runs-fill fills the last entry of a map written in the main session.
- [x] T2 token-usage: maps (AC4) — level: hard
  - Match `brainstorms/(<date>-<slug>).md`; same delta/baseline code as artifacts (factor it, no copy). Round = last `^## Round (\d+)` heading of the body; none → round 1.
  - State: `brainstorms[slug].rounds[N]` totals (same fields as a step); `readState` keeps `brainstorms`, sanitising nested rows (R-002, R-020: no `__proto__` keys).
  - Header: parse existing `usage:` rows (list or single block). Replace/insert only `round-N` (with `request: <slug>` line when attributed), keep every other row's text as is, sort rounds numerically, recompute `total` from all rows' parsed tokens/time (rows with `unknown` add nothing; time `unknown` when no row has one). Add `parseUsage`/`parseDuration` to `lib/usage.mjs` as the inverse of `formatUsage`/`formatDuration`.
  - No fresh-session note for maps. A map without a `usage:` entry gets a short message with the rows, file untouched.
  - Check: tests for first round, second round keeps row 1 byte-identical, reset state keeps rows, header/body preserved, unchanged totals → no write.
- [x] T3 Request attribution (AC5) — level: medium
  - Current round's `Request: specs/<slug>` line (inside that round section) naming an existing `specs/<slug>/` folder → also add the delta to `requests[slug].steps.brainstorm`; `none`, missing or non-existent → map only.
  - Check: conclusion written after a request-attributed round lists `- step: brainstorm`; a standalone round adds nothing to any request.
- [x] T4 usage-report (AC6) — level: medium
  - Read `brainstorms/*.md` dated maps: rows `round-*`. Section `## Brainstorms`: Map | Rounds | Tokens | Weighted | In a request (tokens of rows with `request:`). Totals section unchanged (requests only), so nothing is counted twice. No `brainstorms/` → no section.
  - Check: test in the existing usage-report tests.
- [x] T5 Instructions and docs (AC1, R-012) — level: easy
  - Rule 12 in `kit/instructions/core.md`: add "brainstorm maps in `brainstorms/`" to the list, and that a map's `runs:` has one entry per round and its `usage:` one row per round plus `total`. Same scope in every copy the tests pin.
  - `kit/hooks/README.md` rows/paragraphs of artifact-header, runs-fill, token-usage, usage-report; `docs/safety-hooks.md`, `docs/usage.md` where they list header files.
  - `light-brainstorm` SKILL §4 and `light-brainstormer` agent step 3: write the header; appending a round adds a `runs:` entry and a `round-N` row; an old map without header gets it with `unknown` entries for earlier rounds; record `Request:` per round.
  - Check: `npm test`.
