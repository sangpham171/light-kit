---
step: 40-plan
runs:
  - agent: light-orchestrator
    part: task list, done by the orchestrator in this session
    model: claude-opus-5-5
    thinking: unknown
    level: easy
usage:
  tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
  time: 0s
---

# Plan

- [ ] 1. `usage.mjs`: `deltaUsage` keeps `calls`. `token-usage.mjs`: session baseline stores `calls`; each step row adds `calls`. Header format unchanged. — level: easy — check: updated and new hook tests pass (AC1).
- [ ] 2. New `kit/hooks/usage-report.mjs` (read-only; `--root`, `--weights`): reads `specs/*/status.md` (workflow), the conclusion's usage rows (else each artifact's header block), and `.light-kit/usage.json` calls. Prints totals, weighted cost, component and step shares, medians per workflow, top 10 requests, context per call where calls are known, and the date note for unrecorded calls. — level: medium — check: `tests/usage-report.test.mjs` on a fixture (AC2, AC3, R-009: fixture includes a request without calls).
- [ ] 3. Install: confirm the generator copies the new script beside the hooks; add to the generated-file test if one lists scripts. — level: easy — check: install test.
- [ ] 4. Docs: `kit/hooks/README.md` (token-usage row + report), `docs/usage.md` "Measuring token use". Same metric definitions everywhere (R-012). — level: easy — check: read-through + `npm test` (AC4).
- [ ] 5. Baseline: run the report on ai-it-team and light-kit, save `baseline.md` (counts only), plus the verified per-call context from `20-discovery.md`. — level: easy — check: no prompt text in the file (AC5).

Rules applied: R-012 (confirmed — same definitions in hook, report, docs), R-006 (history note), R-009 (fixture can fail), R-010 (report honours `hooks.token-usage: off`? — read-only report, decide in task 2), R-002 (sanitize state rows when reading usage.json).
Test strategy: focused `node --test tests/hooks.test.mjs tests/usage-report.test.mjs`, then `npm test`.
