---
step: understand
runs:
  - agent: light-orchestrator
    model: claude-opus-5-5
    thinking: unknown
    level: hard
usage:
  tokens: 2 input · 68,520 cache read · 2,796 cache write · 1,742 output · 73,060 total
  time: 15s
---

# Understanding

Brainstorm: reused `brainstorms/2026-12-05-runs-model-thinking.md` (Round 1, Option A + C cleanup; Probe results). Not run again.

## Restatement
1. In Claude Code, when an artifact under `specs/<NNN-slug>/` is written, a hook fills `model:` and `thinking:` of the writing run's `runs:` entry when they are `unknown` or empty.
   - Run: hook input `agent_id`/`agent_type` → subagent record `<session>/subagents/agent-<agent_id>.jsonl` and the last entry whose `agent` equals `agent_type`; no `agent_id` → main record, last entry.
   - Thinking: hook input `effort.level`. Model: last `message.model` in that record (meta `model` only as an alias, not an id).
   - A written value that differs from the observed one is not overwritten; the hook message names the mismatch.
2. The usage hook reads the subagent's own record when `agent_id` is present (today: orchestrator's record → subagent steps show wrong tokens).
3. Orchestrator, agents and templates stop dictating `unknown` for model/thinking; they leave them for the hook and write `unknown` only where it stays empty (other clients).

## Prior requests
- 065-skill-fork-agent: reads `subagents/*.meta.json` safely in agent-skill-usage (brainstorm Precedent) — reuse the bounded read pattern. Evidence of the defect.
- 064-agent-model-effort: agent frontmatter sets model/effort → subagent model is chosen by the file, unknown to the caller (root of the tech-writer case).
- 058-usage-attribution: token-usage header rewrite — to verify in discovery.

## Assumptions (verify in discovery)
- token-usage rewrites the `usage:` header in place on artifact writes (brainstorm: token-usage.mjs:73-88); the `runs:` fill sits next to it.
- `normalize.mjs` exposes hook input fields; `agent_id`, `agent_type`, `effort` must be added.
- `message.model` of `<synthetic>` entries must be skipped.

## Open questions (defaults adopted)
- Overwrite a differing written value → no, flag it.
- Subagent usage fix in this request → yes (probe recommendation).
- Back-fill old specs → no.
- `/clear` SessionStart → unchanged.

## Requirements
1. A spec artifact written by a Claude subagent gets its own model id and effort in its matching `runs:` entry, where they were `unknown`/empty.
2. Same for the main session (last entry).
3. Non-unknown values never overwritten; a mismatch is reported in the hook output.
4. No record, no match, non-Claude client, malformed record → no change, no error.
5. Subagent writes get usage from the subagent record.
6. Instructions/templates no longer tell agents to write `unknown` for model/thinking when the hook fills them.
7. Docs (hooks README) describe the source of the values.

## Triage
| Criterion | Score | Why |
|---|---|---|
| Scope | 2 | hook libs, token-usage, normalize, agent/orchestrator instructions, templates, docs |
| Ambiguity | 1 | probe settled the payload; entry matching rules to fix |
| Risk | 1 | hook runs on every artifact write; must stay silent and best-effort |
| Novelty | 1 | variation of existing header rewrite and meta read |
| Impact | 1 | all Claude requests' headers |
Total 6 → **standard**.

## Routing
- brainstorm: — reused brainstorms/2026-12-05-runs-model-thinking.md
- understand: hard — scope 2
- discover: hard — scope 2
- plan: hard — scope 2
- implement: per task level
- verify-and-review: hard — scope 2
- fix: task tier
- conclude: easy — summary
models.json tiers are empty: agents run on their own model/effort; no override passed.

## Agent plan
Baseline standard roster; no change.
