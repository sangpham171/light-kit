---
step: conclude
runs:
  - agent: light-tech-writer
    part: conclusion
    model: claude-sonnet-5-5
    thinking: low
    level: unknown
usage:
  - step: 00-request
    tokens: 24 input · 394,480 cache read · 108,118 cache write · 16,630 output · 519,252 total
    time: 16m 29s
  - step: 10-understanding
    tokens: 12 input · 497,213 cache read · 25,027 cache write · 8,494 output · 530,746 total
    time: 3m 8s
  - step: 40-plan
    tokens: 80 input · 3,559,605 cache read · 152,161 cache write · 41,721 output · 3,753,567 total
    time: 10m 20s
  - step: 50-implementation
    tokens: 50 input · 3,183,626 cache read · 80,983 cache write · 28,694 output · 3,293,353 total
    time: 12m 5s
  - step: 60-conclusion
    tokens: 8 input · 61,337 cache read · 24,798 cache write · 2,488 output · 88,631 total
    time: 20s
  - step: total
    tokens: 174 input · 7,696,261 cache read · 391,087 cache write · 98,027 output · 8,185,549 total
    time: 42m 23s
---

# Conclusion

## Summary
Brainstorm maps (`brainstorms/<date>-<slug>.md`) now carry the same signed header as request artifacts: `step`, `runs` (one entry per round) and `usage` (one row per round plus `total`). The hooks check and fill it, token use is counted per round, and the usage report lists maps in a `## Brainstorms` section. A round tied to a request (`Request: specs/<slug>`) is also charged to that request's `brainstorm` step.

## What changed
Range: `b02ca7e7ca31f65ad7da82d4fba2e8892589af03..9b790df` on `feat/067-brainstorm-header`
- Template and docs: signed header and per-round `Request:` line; rule 12, skill, agent, hooks README, docs updated (ffacfea, e87c94f).
- artifact-header and runs-fill act on dated maps; `brainstorms/notes.md` is ignored (ffacfea).
- token-usage fills round rows and total, keeps earlier rows byte for byte, survives a state reset (5f3bbd3, 3785c70).
- Request attribution to the `brainstorm` step (b44a323).
- usage-report `## Brainstorms` section (630009e).
- Review round 1: 01067b1, d3a7ad2, 2380304, 4dbd1c8.
- Rules: R-002 promoted to confirmed (manual check), R-024 count 2, R-025 added (dbd2582).
- Version bump: minor.

## Verification evidence
| AC | Evidence type | Artifact or command | Commit | Result |
|---|---|---|---|---|
| AC1 | test | tests/kit.test.mjs (template and pinned sentences) | e87c94f | pass |
| AC2 | test | tests/hooks.test.mjs artifact-header map test | ffacfea | pass |
| AC3 | test | tests/runs-fill.test.mjs map test | ffacfea | pass |
| AC4 | test | tests/hooks.test.mjs token-usage map tests | 5f3bbd3 | pass |
| AC5 | test | tests/hooks.test.mjs request attribution tests | b44a323 | pass |
| AC6 | test | tests/usage-report.test.mjs Brainstorms test | 630009e | pass |
| AC7 | command | `npm test` (450 tests: 449 pass, 0 fail, 1 skipped); after review fixes 453: 452 pass, 0 fail, 1 skipped (4dbd1c8) | 3785c70 | pass |

Tester run (independent, temp project driver): AC1–AC7 pass; edge cases (no Round heading, missing request folder, `__proto__`) pass.

## Deferred technical debt and open findings
- 066 TD-3: a whole-file Write fills the last `unknown` entry; now also applies to maps. Open (pre-existing).
- 066 TD-4: transcript read twice per write; applies to map writes too. Open (pre-existing).
- 066 TD-5: state rows never pruned; maps add a small `brainstorms` object. Open (pre-existing).
- 067 TD-3: usage-report keeps its own `TOKENS` regex besides `parseUsage`. Noticed, not fixed (pre-existing).
- F-1.4: recovered figures go to the map row only; "In a request" counts the whole row. Documented as a known limit.
- Tester finding (low): after a state reset, the first write absorbs the session's earlier use (round 2 showed 207 input). Same limit as artifacts; documented, not fixed.
- CRLF maps: header not parsed, a message is printed, file untouched. Not supported.
- Existing maps are not migrated; the next round adds the header, with `unknown` entries for earlier rounds.
- agent-skill-usage does not credit brainstormer runs listed in a map's `runs:`.

## Follow-ups
- Resolve 066 TD-3/4/5 together in a hooks cleanup request.
- Switch usage-report to `parseUsage` (TD-3).
- Decide whether agent-skill-usage should read map `runs:`.
