---
step: 50-implementation
runs:
  - agent: light-orchestrator
    part: implementation, evidence and technical debt, done by the orchestrator in this session
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 8 input · 1,081,971 cache read · 10,242 cache write · 6,559 output · 1,098,780 total
  time: 3m 58s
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
- AC5 — command — `npm test` → 299 pass, 0 fail — e32b44e — superseded by 47e6f97
- AC5 — command — `npm test` → 299 pass, 0 fail — 47e6f97 — pass

## Review round 1 (light-reviewer, subagent)
| Finding | Severity | Fix | Commit |
|---|---|---|---|
| F-1.1 15-line report cap would cut a reviewer's findings (reviewer cannot write) | blocker | "…at most 15 lines besides findings, which are reported in full" in orchestrator, docs, test constant | 4607c3c |
| F-1.2 rows with extra cells (unescaped pipe) shifted columns | should-fix | `!==` header width; fixture row; mutation-tested | af9c9d5 |
| F-1.3 core dropped the user-level path and fallback | should-fix | RULES_READ verbatim in core rule 15; kit test checks CLAUDE.md | 4607c3c |
| F-1.4 rule rows after a blank line hidden silently | nit | counted until the next heading; mutation-tested | af9c9d5 |
| F-1.5 workspace root picks workspace rules | nit | skill: add `--root <project>` in a workspace | 47e6f97 |
| F-1.6 brief could omit confirmed rules | nit | "pass the request folder path and the applicable confirmed rules" | 4607c3c |
| F-1.7 "suggest a fresh session" could stop a multi-request run | nit | "in your report, without stopping for it" | 4607c3c |
| F-1.8 repo rules.md and user-level install untested | nit | repo rules.md updated; user-level install asserted | 47e6f97, 4607c3c |

Evidence re-check after fixes: `npm test` → 299 pass, 0 fail (head). Review turns used: 1 of 1; all findings fixed.

## Technical debt
- TD-1: the saving is not measured yet; it needs new requests recorded with calls (`usage-report.mjs` against `specs/058-usage-calls-and-report/baseline.md`).
- TD-2: other projects installed earlier keep an empty `models.json` and the old "Read this file." line in their own `rules.md` until the user changes them (this repository's file is updated).
