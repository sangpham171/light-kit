---
step: request
runs:
  - agent: light-orchestrator
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 48 input · 1,263,187 cache read · 74,706 cache write · 15,194 output · 1,353,135 total
  time: 23m 31s
---

# Request 065 — Run /light-brainstorm in the light-brainstormer agent

Date: 2026-12-05
Requested by: the user

## Original request
"yes" — to: open a request for option 1 (hand `/light-brainstorm` off to `light-brainstormer`) plus making the usage hook count these runs.

## Conversation context
| # | User turn | What it established |
|---|---|---|
| 1 | "/light-brainstorm it seems light-brainstormer agent has never used, because user only invoke the skill light-brainstorm. So the model and effort settign for each agent is not applied. how to invoke subagent when using skills slash command ?" | Problem: a typed skill runs inline on the session model; agent model/effort (request 064) never apply. Brainstorm Round 1: Claude Code skill frontmatter `context: fork` + `agent:` + `background:` spawns a named agent |
| 2 | "run test now" | Spike: fork ran as `light-tester` on `claude-sonnet-5-5`, effort `medium` (the agent file's values); usage hook did not count it; `<session>/subagents/agent-*.meta.json` holds `agentType` and `model` |
| 3 | "yes" | Open the request for option 1 + usage-hook counting |

### Decisions
- Fork only `light-brainstorm` → `light-brainstormer`, Claude Code only — orchestrating skills (`light-request`, `light-review`, `light-implement`, `light-plan`) must stay in the main session (they ask the user and call agents).
- `background: false` — the user waits for the map path, as today.
- Rejected: `model`/`effort` on the skill itself (duplicates agent config; a model switch rewrites the main cache); a skill body that asks the model to call the agent (not deterministic).
- Count forks from `subagents/*.meta.json` — the only record a typed fork leaves.

### Constraints and preferences
- Other clients (Codex, Copilot, Cursor) unchanged.
- No recursion: the forked agent must not be able to call the Skill tool.

### References
- Brainstorm: brainstorms/2026-12-05-skill-slash-subagent.md

### Still open
- Fork `light-discovery` / `light-codebase-map` too? — default: no, only `light-brainstorm` now.
- Questions the brainstorm would ask the user arrive at the end with defaults — default: accepted.
