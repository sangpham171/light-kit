---
step: request
runs:
  - agent: light-orchestrator
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 64 input · 1,945,015 cache read · 104,946 cache write · 31,947 output · 2,081,972 total
  time: 28m 1s
---

# Request 064 — Per-agent model and effort from models.json

Date: 2026-12-05
Requested by: the user

## Original request
"round 4 B"

## Conversation context
| # | User turn | What it established |
|---|---|---|
| 1 | "run light-tester subagent to check if model sonnet is used. don't make specs or commit anything. just to confirm brainstorms/2026-12-05-agent-model-frontmatter.md work" | Spike: `model: sonnet` in the installed agent file is honoured (subagent ran on `claude-sonnet-5-5` without a call model) |
| 2 | "now propose a plan to set model for each agent. we need a file config for model, then when install these agent will inject to each subagent" | Requirement: one config file; install writes each agent's model into the generated agent files (brainstorm Round 2) |
| 3 | "how about thinking effort ?" | Requirement: effort configured the same way (Round 3) |
| 4 | "i set model: sonnet and effet: low to light-tester subgent, run and check if it works" | Verified: `effort: low` in agent frontmatter is honoured (`output_config.effort: low`) |
| 5 | "update the recommended. and make a smart default settings. think about caching, reduce cost, speed but always get the best quality" | Constraint: quality first, then cost and speed; produced Round 4 option B and its default table |
| 6 | "how can i make a one-minute test to confirm changin effort keeps cache ? do i need to update /Users/light/.claude/agents ?" | Answer: per-call effort, no agent-file edit needed |
| 7 | "ok run it" | Verified: changing effort keeps the prompt cache (9,004 of 9,345 tokens read) |
| 8 | "/light-request round 4 B" | Implement Round 4 option B |

### Decisions
- Model fixed per agent, effort varies per task tier — cache is per model (verified: model switch rewrites ~14.5k tokens; effort switch reads 96% from cache) — rejected: model per task (Rounds 2–3, option A), all Opus (option C).
- Config lives in `models.json` (seeded, user-owned) and install writes `model` + `effort` into generated agent frontmatter — rejected: `model:` in kit/agents source (kit-owned, same for all users), routing-only defaults (misses direct calls).
- Quality-critical agents on Opus; only light-tester and light-tech-writer default to Sonnet; reviewer and security-reviewer fixed at Opus high.
- Tiers map to effort (easy=low, medium=medium, hard=high); a tier's model is a minimum; routing may raise an agent's model, never lower it.
- Escalation: effort up first (to xhigh), then model; `max` only on the last retry.
- Values are validated (model name pattern, effort enum) and quoted — a raw value could inject frontmatter keys and widen an agent's tools.

### Constraints and preferences
- Quality is never traded for cost or speed.
- Claude Code first; Codex, Copilot, Cursor out of scope (field support unverified).
- Seed files are never overwritten; existing installs keep their table.

### References
- Brainstorm: brainstorms/2026-12-05-agent-model-frontmatter.md

### Still open
- Tester default effort: medium or low? — proposed default: medium (it designs test cases from acceptance criteria).
- Ship the defaults as the seed or only document them? — proposed default: ship as the seed.
- Does a per-call `effort` override an `effort:` in the agent file? — unverified; proposed default: rely on the Agent tool doc's order for model and verify in the live test.
