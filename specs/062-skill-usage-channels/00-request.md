---
step: 00-request
runs:
  - agent: light-orchestrator
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 32 input · 930,229 cache read · 78,846 cache write · 18,152 output · 1,027,259 total
  time: 20m 44s
---

# Request 062 — count skill uses the usage hook does not see

Date: 2026-12-05
Requested by: user (`/light-brainstorm`, then `/light-request`)

## Original request
option A

## Conversation context
| # | User turn | What it established |
|---|---|---|
| 1 | `/light-brainstorm` after inspect .light-kit/agent-skill-usage.json, …/ai-it-team/.light-kit/agent-skill-usage.json, …/ai-it-team-admin/.light-kit/agent-skill-usage.json, i see that many skills were not invoked. Some skill like light-audit that i can understand, because user never use light-audit. But others skills, i expected that it should be invoked, for exemple light-plan, light-review ... Find the problem and propose fix | Defect report: skill counts are far below real use. Map found 5 causes (user-typed commands, workflow steps by design, Bash reads, use from memory, subagents without Skill tool). |
| 2 | `/light-request` option A | Scope: Option A of the map — count user-typed `/light-<skill>` commands (prompt event) and shell commands that read an installed `light-*/SKILL.md`. |

### Decisions
- Option A only — the user's choice. Option B (skills reconciled from artifact evidence) stays a later request; C (count workflow steps as command skills) and D (force Skill calls) rejected in the map.
- Assistant's proposed defaults, not contradicted by the user (map Open questions):
  - Workflow steps do not count as their command skill; the table header says command skills count only when run.
  - No back-fill of past requests (R-006).

### Constraints and preferences
- Hook stays silent and never blocking; counts never fall; one count per use (no double count).
- Store only the skill name, never prompt text.
- Kit constraints: dependency-free, R-002, R-003 (no language keywords: match the `/name` syntax only), R-009, R-012, `TDD: on`.

### References
- Brainstorm: brainstorms/2026-12-05-skill-usage-undercount.md

### Still open
- Live UserPromptSubmit payload for a slash command not captured (map assumption 1); default: match both the raw `/light-x` form and the `<command-name>/light-x</command-name>` form.
