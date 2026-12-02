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
| 1. rules-index | 15fabdd | `tests/rules-index.test.mjs` 4/4; 4 guards mutation-tested; ai-it-team: 13,254 of 37,874 bytes (35 %) |
| 2. rules read via the index | 9d3a5cd | kit test: RULES_READ verbatim in skill, template, docs |
| 3. fresh-session note | 635fdba | 2 new hook tests; 4 guards mutation-tested; `lastContext` added to the three readers |
| 4. small session, subagent steps | 9d3a5cd | kit test: SMALL_SESSION in CLAUDE.md and docs, SUBAGENT_STEPS in orchestrator and docs |
| 5. models.json default | f4da121 | `tests/models.test.mjs` asserts `claude.easy: "sonnet"`, user table untouched |
| 6. docs | e32b44e | `npm test` 299/0 |

## Decisions and deviations
- Note fires once per request (first artifact in the state), not once per session and request: simpler and covers the measured case (one session carrying several requests). Requirement 3 reworded in docs; same sentence in README and docs (R-012).
- Threshold is configurable (`tokenUsage.freshSessionContext`, 0 = off) and added to the hooks config template.
- `lastContext` added to the reader outputs; 12 strict-equality expectations in `tests/usage.test.mjs` updated.
- The existing test "groups thousands" uses a 5.2M context and now receives the note; its assertion checks that no usage block is printed.
- This repository's own `.light-kit/rules.md` keeps "Read this file." (a project file the kit never rewrites); new installs get the template's sentence.
- Only Claude gets a default model: model names for Copilot, Cursor and Codex are not known to be stable.
- R-015 applied: `npm test` before each commit.

## Evidence
- AC1 — test + command — `node --test tests/rules-index.test.mjs`; `node kit/hooks/rules-index.mjs --root ai-it-team` → 35 % of the file — 15fabdd — pass
- AC2 — test — token-usage fresh-session tests — 635fdba — pass
- AC3 — test — kit test "token-saving sentences…" — 9d3a5cd — pass
- AC4 — test — `tests/models.test.mjs` — f4da121 — pass
- AC5 — command — `npm test` → 299 pass, 0 fail — e32b44e — pass

## Technical debt
- TD-1: the saving is not measured yet; it needs new requests recorded with calls (`usage-report.mjs` against `specs/058-usage-calls-and-report/baseline.md`).
- TD-2: projects installed earlier keep an empty `models.json` and the old "Read this file." line in their own `rules.md` until the user changes them.
