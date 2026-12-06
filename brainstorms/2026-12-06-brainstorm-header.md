# Brainstorm — `step`/`runs`/`usage` header for brainstorm maps

Date: 2026-12-06
Status: exploring
Request: specs/067-brainstorm-header

## Original idea
"add header to brainstorm.md like others file in templates: step, runs, usage. update scripts, hooks ... to make it effective to brainstorm file"

## Round 1 — 2026-12-06
Code at: b02ca7e7ca31f65ad7da82d4fba2e8892589af03
Depth: quick

### Framing
- Job: a brainstorm map shows who produced each round (agent, model, thinking) and what it cost (tokens, time), filled by the same hooks as request artifacts.
- Affected people: users reading cost of ideas; light-brainstormer and the main session running `light-brainstorm`; the orchestrator (auto-brainstorm); `usage-report` readers; hook maintainers (Claude, Copilot, Cursor, Codex).
- Success: in Claude Code, writing a round leaves a header with one `runs:` entry and one `usage:` row per round, filled with no copying; earlier rounds' rows survive later rounds, other sessions and state resets.
- Constraints: dependency-free hooks, TDD, shared hook behaviour for `specs/` unchanged; `brainstorms/` belongs to the user (no bulk rewrite, installer never touches it).

### Questions and answers
Count: 5 used (setting 3-5 from quick 3-5)

| # | Question | Current behavior | Expected change | Security |
|---|---|---|---|---|
| 1 | How do `runs:`/`usage:` represent several rounds, possibly from different sessions or requests? | `kit/templates/brainstorm.md` has no header; rounds are `## Round N — <date>` sections. `token-usage.mjs` keeps one block per step, or `- step:` rows only in `60-conclusion`, rebuilt from `.light-kit/usage.json` state (`STATE_VERSION` bump restarts it). | Header `step: brainstorm`; one `runs:` entry per round with `part: round N`; `usage:` as a list, one `- step: round-N` row per round plus `- step: total` (same row shape as the conclusion, so `usage-report` TOKENS parsing reuses). Hook charges a write to the last `## Round N` heading of the body. Rows already in the header are the source of truth: the hook replaces only the current round's row and recomputes `total`, never drops an earlier row missing from state. State kept apart: `state.brainstorms[<file slug>].rounds[N]`. | ok |
| 2 | Should brainstorm tokens show in a request's conclusion? | No path for them today. Verified side effect: an auto-brainstorm subagent that then edits `00-request.md` (References line) is charged its whole run (subagent baseline is zero, `token-usage.mjs`) to step `00-request`. | Only rounds run *for* a request count in it: each round records `Request: <specs/NNN-slug or none>` under `Code at:`; when it names a request, the hook also adds the delta to `state.requests[<slug>].steps.brainstorm` (conclusion row `- step: brainstorm`, in the total) and tags the map row `request: <slug>`. Writing the map first then leaves only the small remainder to `00-request`. Standalone rounds stay map-only. `usage-report` adds a "Brainstorms" section counting only rows without `request:` (no double count). | ok |
| 3 | Behavior on existing maps without a header (8 in `brainstorms/`)? | `artifact-header` and `runs-fill` match `RUNS_ARTIFACT` (specs + `.light-kit` docs) only; maps are never checked. | No bulk migration (user-owned). Migrate on touch: when a round is appended to an old map, the agent adds the header with one entry per earlier round (`model`/`thinking` `unknown`, usage row `unknown`) plus the new round's entry. `artifact-header` then nags only maps the agent writes. | ok |
| 4 | Which files does the pattern match? | n/a — new. | `(^|/)brainstorms/\d{4}-\d\d-\d\d-[^/]+\.md$` in `RUNS_ARTIFACT` and in `token-usage`: kit-named maps only, so a user's own notes in `brainstorms/` are never checked or rewritten; also nested projects in a workspace. | ok — the hook rewrites only the header of a file matched by name; a relative path starting with `../` (outside the project) must not match (same rule should hold for `specs/`). |
| 5 | Non-Claude clients? | `artifact-header` runs for all clients (needs `kitEnabled`); `runs-fill` Claude only; `token-usage` Claude + Copilot; Cursor/Codex write `unknown` (`lib/effort.mjs`, `lib/model.mjs`). | Same split as `specs/`: Copilot gets usage, Cursor/Codex keep `unknown` values the agent writes. No new client work. | ok |

### Directions
| Direction | What it surfaced | Options |
|---|---|---|
| Journey and lifecycle | Round N started in session A, continued in B; state reset; map later linked to a second request; agent edits an earlier round (charged to the latest round). | Header rows authoritative; per-round `Request:` line. |
| Second-order effects | Fixes auto-brainstorm cost misfiled under `00-request`; `runs-fill` targets the last entry of the writing agent = current round; `agent-skill-usage` reconcile reads `specs/` only (left as is). Docs to update: `kit/hooks/README.md`, light-brainstorm SKILL §4, light-brainstormer agent, CLAUDE.md rule 12 list, template. | Out of scope: `agent-skill-usage` reconcile of map credits. |

### Cases the user did not mention
| Case | Impact × uncertainty | Proposed default |
|---|---|---|
| `light-brainstorm` run in the main session (no subagent) | med × low | Entry `agent: light-brainstormer` (the role), `runs-fill` fills last entry as for specs. |
| Round run with no kit init (user-level install) | low × low | `token-usage` already keeps user-level state; `artifact-header` stays silent (`kitEnabled`). |
| `level:` for a brainstorm | low × low | The request's level when the round has `Request:`, else `unknown`. |
| Fresh-session note in `token-usage` (keyed by request) | low × low | Skip for standalone rounds. |
| Two maps named in one write | low × low | Each matched file handled; today `find` takes the first — keep first-match, map before specs is not needed. |

### Options
#### Option 1 — Per-round rows, header authoritative (recommended)
- Makes easy: rounds across sessions/requests; survives state resets; reuses `yamlRow`/TOKENS parsing.
- Makes hard: hook must merge rows instead of rewriting the block.
- Cost and risk: medium; new tests for merge and round detection.
- Reversible: yes.
- Evidence needed: none beyond tests.
- Recommendation: take it.
#### Option 2 — Single cumulative block
- Makes easy: reuse `rewriteUsage` as is.
- Makes hard: no per-round cost; a state reset loses earlier rounds; cannot exclude request-attributed rounds in `usage-report`.
- Recommendation: reject.

### Assumptions
| Assumption | Verify by |
|---|---|
| `## Round N` headings are always present and in order | template + SKILL §4; test with a map whose last heading is the current round |
| `runsOf` stops at `\nusage:` so list rows are not read as runs | existing `runs.mjs` comment; add a test |

### Open questions
| Question | Proposed default |
|---|---|
| Count rounds run for a request in its conclusion total? | Yes, as a `brainstorm` step row, tagged `request:` in the map; standalone rounds never. |
| Migrate the 8 existing maps now? | No; migrate on next round only. |
| Agent name for a main-session brainstorm | `light-brainstormer`. |

### Next step
Request (no spike): write `10-understanding.md` with Option 1 and the defaults above; TDD on `token-usage` merge + round detection, `RUNS_ARTIFACT`, `usage-report` Brainstorms section.
