---
step: plan
runs:
  - agent: light-tech-lead
    model: claude-opus-5-5
    thinking: unknown
    level: hard
usage:
  tokens: 4 input · 148,547 cache read · 3,674 cache write · 939 output · 153,164 total
  time: 1m 59s
---

# Plan

Base: 20-discovery.md (HEAD 39789c7). Version bump: **minor** (new hook `runs-fill`, new capability; orchestrator sets `version_bump: minor` in `status.md`).

## Decisions (resolve discovery risks)
| # | Decision | Reason |
|---|---|---|
| D1 | New check `runs-fill` (own file), placed **before** `artifactHeader` in `checks/index.mjs` CHECKS. | artifact-header then sees filled values; token-usage keeps its own job. |
| D2 | One switch `hooks.runs-fill` (default `warn`) in `lib/config.mjs` DEFAULT_MODES and `kit/hooks/hooks.config.json`. The PostToolUse hook is its only entry point: no CLI, no importer, no back-fill (R-010). The subagent-usage fix stays under the existing `token-usage` switch (it changes that hook's own reading). | Off = no fill and no mismatch message, everywhere. |
| D3 | Subagent write (`agent_id` present): record `<session>/subagents/agent-<agent_id>.jsonl`; entry = last whose `agent` equals `agent_type`, or equals the part after its last `:` (namespaced plugin agent). No match → no change. | Probe: id and type are given; namespaced format unverified, suffix match covers both. |
| D4 | Main-session write (no `agent_id`): fill the **last** entry only when its agent has **no** `subagents/agent-*.meta.json` with that `agentType` in this session. Otherwise no change. | Avoids giving the orchestrator's model/effort to an entry a subagent signed (e.g. orchestrator edits 40-plan/50-implementation later). Leaving `unknown` is truthful; a wrong value is not. Cost: an agent that ran both as subagent and inline in one session is not filled from the main session. |
| D5 | Model = last assistant `message.model` of the chosen record, skipping `<synthetic>` (fix in `modelFromTranscript`, shared with session-context). Thinking = hook input `effort.level` (string) or `effort` (string); nothing else. | Probe; no transcript effort fallback (out of scope). |
| D6 | `agent_id` must match `^[A-Za-z0-9_-]{1,128}$`, `agent_type` the existing `AGENT_NAME`; invalid → treated as absent for the **path** (no record read) and the run is skipped, never falls back to the main record. Record file must be a regular file (lstat), inside `subagentsDir` (R-020, R-002). | A traversal or odd id never reaches `join`; no misattribution. |
| D7 | Move `META_FILE`, `AGENT_NAME`, `subagentsDir` and the bounded meta read out of `agent-skill-usage.mjs` into `kit/hooks/lib/subagents.mjs`; agent-skill-usage, runs-fill and token-usage all import it (R-019). Validated `agentId`, `agentType`, `effort` are exposed on ctx by `normalize.mjs` using the lib's regexes. | One locator, one validation. |
| D8 | token-usage, subagent write: usage from the subagent record, baseline key `<session>:<agent_id>`; main-session baseline untouched. `agent_id` present but record missing/invalid → return null (no header write): unfilled beats the orchestrator's numbers. Old state rows keep working; no STATE_VERSION bump. | Per-subagent baseline; R-006: a new key starts at the subagent record's start, which is that run's own work; runs in flight at install are charged from their start — stated in the README. |
| D9 | Mismatch (written non-`unknown` value differs from observed): no overwrite; message `runs-fill: <rel> entry <agent>: <field> is "<written>", the client record says "<observed>"`, values via `JSON.stringify` (R-020). Silent otherwise. | Requirement 3; rule 12 stays with the agent. |
| D10 | Requirement 6 reduced per discovery: no kit file dictates `unknown` in prompts. Change: rule 12 sentence, template `thinking:`/`model:` placeholders, artifact-header message, one orchestrator line. | Discovery contradiction resolved. |

Canonical rule-12 sentence (R-012, R-013 — identical in every copy): "Write the model and the reasoning setting when you know them, otherwise `unknown`, never a guess; in Claude Code the `runs-fill` hook replaces an `unknown` or empty value with the run's model and effort from the session record."

## Tasks
- [x] 1. Shared subagent-record lib and hook identity fields — level: medium — files: kit/hooks/lib/subagents.mjs (new), kit/hooks/checks/agent-skill-usage.mjs, kit/hooks/lib/normalize.mjs, kit/hooks/lib/model.mjs, tests/subagents.test.mjs (new), tests/model.test.mjs or tests/hooks.test.mjs — change: D5 (synthetic skip), D6, D7; agent-skill-usage behaviour unchanged — goals: (a) `subagentRecord(ctx)` returns the regular `agent-<id>.jsonl` path for a valid id, '' for `../x`, `a/b`, empty, a symlink, a missing file, a non-claude client (req 4); (b) `subagentAgents(ctx)` returns the agentTypes of valid meta files, skips oversized/malformed/symlinked/invalid-name metas (req 4, D4); (c) ctx exposes `agentId`/`agentType`/`effort`; `effort: {level:"high"}` → "high", `effort: "max"` → "max", object without level / number → '' ; invalid id/type → '' (D6); (d) `modelFromTranscript` returns the previous real model when the last assistant entry is `<synthetic>` (D5); (e) agent-skill-usage fork tests still pass unchanged (refactor) — tdd: failing-first for a–d (fixtures contain the forbidden state: traversal id, symlink, synthetic last — R-009) — verify: `node --test tests/subagents.test.mjs`, then `npm test` (shared modules, R-015) — commit: `refactor(hooks): share the subagent record locator and hook identity fields`
- [ ] 2. `runs-fill` check — level: hard — files: kit/hooks/checks/runs-fill.mjs (new), kit/hooks/lib/runs.mjs (add `setRunFields(text, index, fields)`: rewrites only that entry's `model:`/`thinking:` lines, inline or indented, header only), kit/hooks/checks/index.mjs, kit/hooks/lib/config.mjs, kit/hooks/hooks.config.json, tests/runs-fill.test.mjs (new) — change: D1–D6, D9 — goals: (a) subagent write fills `unknown`/empty model and thinking of the last entry matching `agent_type` from its own record and `effort.level`, other entries and body byte-identical (req 1); (b) namespaced `ns:light-x` matches entry `light-x` (D3); (c) main write fills the last entry when its agent ran no subagent; does not when a meta file names that agent (req 2, D4); (d) a written non-unknown value is never changed and the message names file, agent, field, both values, JSON-quoted (req 3); (e) no record, no matching entry, traversal `agent_id`, malformed jsonl, `<synthetic>`-only record, no effort, copilot/cursor/codex client, non-artifact path, Bash tool → file unchanged, no message, no throw (req 4); (f) mode `off` → no fill, no message (D2); (g) runs before artifact-header: an artifact with empty model/thinking filled by runs-fill gets no artifact-header warning in one post-tool run (D1) — tdd: independent — verify: `node --test tests/runs-fill.test.mjs`, then `node --test tests/hooks.test.mjs` — commit: `feat(hooks): fill model and thinking of the writing run from the Claude session record`
- [ ] 3. Per-subagent usage in token-usage — level: medium — files: kit/hooks/checks/token-usage.mjs, tests/hooks.test.mjs (reuse `usageEntry`/`usageArtifact`) — change: D8 — goals: (a) a subagent write's header gets the subagent record's tokens, not the main record's delta (req 5); (b) after a subagent write, the main session's baseline row is unchanged and the next main write is charged only main-record growth; (c) two subagents keep separate baselines `<session>:<id>`; (d) traversal/invalid `agent_id` or missing record → artifact unchanged and state unchanged (req 4); (e) a pre-existing v3 state file without per-agent keys still works (no reset) — tdd: failing-first (fixtures: main and subagent records with different token counts so a wrong source fails — R-009) — verify: `node --test tests/hooks.test.mjs`, then `npm test` (usage.mjs shared, R-015) — commit: `fix(hooks): charge a subagent's artifact write with its own usage record`
- [ ] 4. Rule 12 wording, templates, messages, orchestrator line — level: medium — files: kit/instructions/core.md (rule 12), kit/templates/00..60-*.md (`model: <model id or unknown>`, `thinking: <reasoning setting or unknown>` kept/aligned), kit/hooks/checks/artifact-header.mjs:48 message, docs/usage.md:55-56,:60, kit/hooks/README.md:16,:25,:35, kit/skills/light-model-routing/SKILL.md:64, kit/hooks/checks/session-context.mjs:18 (only if it repeats the rule), kit/agents/light-orchestrator.md item 3 (add: "Do not pass model or thinking values for the `runs:` header in a subagent's task; the agent writes what it knows and the hook fills the rest."), tests/kit.test.mjs (:690 pin + new test) — change: D10 with the canonical sentence — goals: (a) the canonical sentence appears verbatim in core.md, docs/usage.md, README (R-012); (b) artifact-header message says to write `unknown` when not known and that Claude Code fills it, asserted by a hook test (R-017); (c) every template's runs entry has the same placeholders, pinned by kit.test; (d) the orchestrator line exists, asserted by kit.test; (e) no kit source still says "when the client or the session context reports them" (negative assertion over a fixture string proven to match the old text first — R-009) — tdd: failing-first (prose pins in tests/kit.test.mjs) — verify: `node --test tests/kit.test.mjs tests/hooks.test.mjs` — commit: `docs(kit): tell agents the runs-fill hook fills model and thinking in Claude Code`
- [ ] 5. Hook docs — level: easy — files: kit/hooks/README.md (`runs-fill` row: event, source of each value, entry choice D3/D4, mismatch message, Bash writes not filled, other clients unchanged; token-usage: subagent record and per-agent baseline, history note per D8/R-006), docs/usage.md (hook id list / config line 7) — goals: (a) README names `runs-fill`, its switch and the value sources (req 7); (b) README states that per-subagent baselines begin at each subagent record's start (R-006); (c) docs/usage.md config list includes `runs-fill` — tdd: n/a — docs — verify: read both files; `grep -n runs-fill kit/hooks/README.md docs/usage.md` — commit: `docs(hooks): document runs-fill and per-subagent usage`
- [ ] 6. Full verification — level: easy — files: none (fixes only if a test fails) — goals: whole suite green incl. kit lint and generated-client build; installed copy contains `runs-fill` — tdd: n/a — spike (verification) — verify: `npm test`; `npm run install-kit -- <scratch dir>` then check `.light-kit/hooks/checks/runs-fill.mjs` and the claude hook registration exist there — commit: none unless a fix is needed (`fix(hooks): …`)

Each task = one verified, coherent commit.

## Risks
- Hook rewrites a file the agent just wrote (same pattern as token-usage): the agent's next Edit may need a re-read. Accepted; header-only rewrite.
- `effort.level` inside a subagent assumed to be that subagent's effort (probe showed the field, not a differing-effort case). Test can't prove the client semantics; README says the value is the client's report.
- D4 leaves `unknown` for an agent that ran both as subagent and inline in one session — accepted (truthful).
- Namespaced `agent_type` format unverified; suffix match (D3) is the hedge.
- Meta scan on each main-session artifact write: bounded (64 KB per meta, regular files only).
- Writes via Bash (heredoc, sed) are not filled — same as token-usage; documented.
- Installed copies (`~/.light-kit/hooks`) update only on reinstall.

## Test strategy
- Node test runner; fixtures in temp dirs: `<tmp>/sess.jsonl` + `sess/subagents/agent-<id>.jsonl` + `.meta.json` (reuse agent-skill-usage `session()` helper pattern).
- Every negative assertion has a fixture holding the forbidden state (R-009): differing written value, other agent's entry after the matching one, `<synthetic>` last, traversal id, symlinked record, meta naming the last entry's agent, main vs subagent records with different token totals.
- Byte-identity checks: body and other header lines unchanged after fill.
- Task 2 tests written by light-tester from goals before code (`tdd: independent`).
- `npm test` after tasks 1, 3 and 6 (shared libs, R-015).

## Parallelisable tasks
- 1 first (2 and 3 import its lib).
- 2 and 3 can run in parallel after 1 (separate files; 3 edits only token-usage.mjs and tests/hooks.test.mjs, 2 uses tests/runs-fill.test.mjs).
- 4 is independent of 1–3 (hook name fixed as `runs-fill`); can run in parallel with 2/3. Conflict point: kit/hooks/README.md shared with 5 — run 5 after 4.
- 5 after 2, 3, 4. 6 last.
