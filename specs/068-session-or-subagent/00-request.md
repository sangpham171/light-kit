---
step: 00-request
runs:
  - agent: light-orchestrator
    mode: session
    part: request capture
    model: claude-opus-5-6
    thinking: medium
    level: easy
usage:
  tokens: 20 input · 847,999 cache read · 203,409 cache write · 22,587 output · 1,074,015 total
  time: 15m 18s
---

# Request 068 — Say, and record, whether a step runs in the session or as a subagent

Date: 2026-12-27
Requested by: user

## Original request
"option 3 in 2 parts as recommended"

## Conversation context
| # | User turn | What it established |
|---|---|---|
| 1 | "/light-brainstorm it seems sub agents is not a good ideas. For exemple in project /Users/light/Documents/code/ai-it-team. Sub agent are generally not invoke and it usually stay with light-orchestrator agent. Is it better to convert subagent to skills ?" | The problem: working roles are listed as agents but the main session does the work. |
| 2 | "/light-request option 3 in 2 parts as recommended" | Option 3 of the brainstorm (split by purpose) is chosen, delivered in the two parts its Next step names. |

### Decisions
- Split by purpose (Option 3) — the reviewers and the brainstormer do run as subagents and need independence; the working roles do not run and share the session's context — rejected: Option 1 alone (records only), Option 2 (convert all: the author would review its own work), Option 4 (force subagents).
- Two parts: (1) records say session or subagent, and a header credit is no longer counted as an agent call; (2) every workflow step states its mode and skill.
- Accepted with "as recommended", from the proposal's defaults: agent files stay for now, removal is a later major version; working roles run on the session's model, with subagent exceptions.

### Constraints and preferences
- Reviewer, security reviewer, brainstormer and the tester of `tdd: independent` tasks stay subagents.
- Keep all agent files.

### References
- brainstorms/2026-12-27-subagents-vs-skills.md

### Still open
- Which branch to start from — default taken: `feat/067-brainstorm-header`, the tip of the unmerged chain 060–067 and the version installed on this machine.
