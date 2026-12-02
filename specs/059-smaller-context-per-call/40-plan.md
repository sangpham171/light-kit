---
step: 40-plan
runs:
  - agent: light-orchestrator
    part: task list, done by the orchestrator in this session
    model: claude-opus-5-5
    thinking: unknown
    level: easy
usage:
  tokens: 34 input · 4,266,006 cache read · 34,830 cache write · 20,136 output · 4,321,006 total
  time: 4m 32s
---

# Plan

Canonical sentences (R-012), held once each as a constant in `tests/kit.test.mjs`:
- RULES_READ: Read the rules through `node .light-kit/hooks/rules-index.mjs` (`~/.light-kit/hooks/` with a user-level install), which prints each rule's ID, State, Count, Rule and Check before; read `.light-kit/rules.md` itself when you record a change or when the command is unavailable.
- SMALL_SESSION: Keep the session small: every model call re-reads the whole session. Delegate read-heavy steps to subagents with short reports, read only the part of a file you need, and between requests suggest a fresh session to the user.
- SUBAGENT_STEPS: When the client supports subagents, run the discover, verify-and-review and conclude steps as subagents: pass the request folder path, not its content, and ask for a report of at most 15 lines; the artifact holds the detail.

- [x] 1. `kit/hooks/rules-index.mjs` + `tests/rules-index.test.mjs` — level: easy — check: AC1 (fixture + size on ai-it-team).
- [x] 2. RULES_READ in `light-rules` "Before a task" 1 and `kit/templates/rules.md` "Before a task" 1; core rule 15 and Project knowledge point to the command — level: easy — check: kit test constants (AC3).
- [x] 3. `usage.mjs` readers return `lastContext`; `token-usage` note at a session's first artifact of a request when `lastContext` ≥ 100,000, once per session and request — level: medium — check: AC2 tests (above, below, second write).
- [x] 4. SMALL_SESSION in core Communication; SUBAGENT_STEPS in orchestrator step 3 — level: easy — check: kit test constants (AC3).
- [x] 5. `kit/templates/models.json` `claude.easy: "sonnet"`; update `tests/models.test.mjs` — level: easy — check: AC4.
- [x] 6. Docs: `docs/usage.md` "Keeping token use down", `kit/hooks/README.md` (note + rules-index) — level: easy — check: `npm test` (AC5).

Rules applied: R-012 (confirmed: canonical sentences), R-009 (confirmed: mutation-check new assertions), R-002 (malformed rows/state), R-015 (full `npm test` before each commit touching shared code), R-014 (claims from 058 baseline only).
