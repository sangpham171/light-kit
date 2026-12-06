---
step: understand
runs:
  - agent: light-orchestrator
    model: claude-opus-5-5
    thinking: medium
    level: medium
usage:
  tokens: 12 input · 497,213 cache read · 25,027 cache write · 8,494 output · 530,746 total
  time: 3m 8s
---

# Understanding

## Restatement
Brainstorm maps (`brainstorms/<YYYY-MM-DD>-<slug>.md`) get the same signed header as request artifacts — `step`, `runs`, `usage` — and the hooks that check and fill those headers act on maps too, so a map shows who produced each round and what it cost without copying by hand.

## Prior requests
- 066-runs-model-effort: `runs-fill` (model/thinking) — reused as is, only its file pattern widens.
- 061 (brainstorm reuse) / 062 (round `Code at:`): round structure `## Round N — <date>` reused; verbatim sentences pinned by `tests/kit.test.mjs` must stay intact.
- Brainstorm map: `brainstorms/2026-12-06-brainstorm-header.md` (Option 1 chosen, its open-question defaults adopted).

## Assumptions
- Rounds are always `## Round N` headings in order; a write belongs to the last one (an edit to an earlier round is charged to the latest — accepted, documented).
- The map's claim that a brainstormer subagent's whole run is charged to `00-request` today: confirmed in this request — this request's `00-request.md` header shows the brainstormer's run after its References edit.

## Open questions (with proposed defaults, adopted)
| Question | Default |
|---|---|
| Count rounds run for a request in its conclusion? | Yes: a round with `Request: specs/<slug>` adds a `brainstorm` step to that request; standalone rounds stay in the map. |
| Migrate the existing maps? | No; a map gets the header when its next round is written. |
| Agent named for a main-session brainstorm | `light-brainstormer`. |

## Requirements
1. `kit/templates/brainstorm.md` starts with `step: brainstorm`, `runs:` (one entry per round, `part: round N`) and `usage:` as a list: one `- step: round-N` row per round plus `- step: total`. Each round records `Request: <specs/NNN-slug or none>` under `Depth:`.
2. `RUNS_ARTIFACT` matches `brainstorms/<YYYY-MM-DD>-<slug>.md`, so `artifact-header` warns on a map without a header and `runs-fill` fills model/thinking (Claude Code). Other files in `brainstorms/` are ignored.
3. `token-usage` fills a map's header: the write's delta goes to the last round in the body, state kept in `brainstorms[<slug>].rounds[N]`; only that round's row is rewritten, other rows in the header are kept as written (the header is authoritative, survives state resets), and `total` is recomputed from all rows.
4. A round whose `Request:` names an existing request also adds its delta to that request's `brainstorm` step (so it appears in the conclusion rows), and its row carries `request: <slug>`.
5. `usage-report` adds a Brainstorms section (per map: rounds, tokens, weighted, share already counted in a request) without double-counting.
6. Instructions and docs say maps carry the header: core rule 12, hooks README, docs, `light-brainstorm` skill §4, `light-brainstormer` agent.

## Acceptance criteria
- AC1 template header present; generated copies carry it; existing pinned brainstorm sentences unchanged.
- AC2 `artifact-header` warns for a dated map without header, silent with a complete one, silent for `brainstorms/notes.md`.
- AC3 `runs-fill` fills the last round's entry of a map.
- AC4 `token-usage`: first round write fills `round-1` + `total`; a second round keeps round-1's row byte-for-byte and adds round-2; a reset state keeps earlier rows.
- AC5 a round with `Request:` adds `brainstorm` to that request's conclusion rows; a standalone round does not.
- AC6 `usage-report` prints a Brainstorms section; request-attributed rounds are not added twice.
- AC7 `npm test` passes.

## In scope / Out of scope
- In: template, `lib/runs.mjs`, `token-usage`, `usage-report`, docs/instructions, tests.
- Out: migrating existing maps; `agent-skill-usage` crediting map `runs:` (the brainstormer call is already counted); Cursor/Codex usage (unchanged: `unknown`).

## Triage
Scores: scope 1, ambiguity 1, risk 1, novelty 0, impact 1 (total 4)
Workflow: standard
Why: several hooks and docs, shared header machinery; no new dependency or security surface. Discovery step folded into this file and the brainstorm map (both cite the files read); recorded as an agent-selection change.
