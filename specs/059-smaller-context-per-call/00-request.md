---
step: 00-request
runs:
  - agent: light-orchestrator
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 8 input · 907,278 cache read · 7,141 cache write · 5,670 output · 920,097 total
  time: 57s
---

# Request 059 — smaller context per model call, and model routing defaults

Date: 2026-12-02
Requested by: user (`/light-brainstorm` ×2, then `/light-request`)

## Original request
apply 2 recommended requests in order

## Conversation context
| # | User turn | What it established |
|---|---|---|
| 1 | `/light-brainstorm` the actual kit consume many token. I want to reduce and optimize token consumption, while keeping the quality output | Goal: fewer tokens per request at equal quality. |
| 2 | `/light-brainstorm` read specs and .light-kit in this project for measuring /Users/light/Documents/code/ai-it-team | ai-it-team's usage is the measurement base. |
| 3 | `/light-request` apply 2 recommended requests in order | This is the second request: Round 2 options E (smaller context per call) + C (model routing defaults), measured against 058's baseline. |

### Decisions
- Target context per call, not instruction wording: baseline shows cache read = 75 % of weighted cost and long sessions re-read ~4× more per call (`specs/058-usage-calls-and-report/baseline.md`) — rejected for now: round 1 option D (slim all instructions) and B (fewer commits: median 2 per request in ai-it-team).
- Quality guard: no mandatory step removed; hard and medium steps keep the session model; escalation stays.

### Constraints and preferences
- Keep output quality; dependency-free; safety hooks unchanged; existing `models.json` files are never overwritten.

### References
- Brainstorm: brainstorms/2026-12-02-token-consumption.md
- Baseline: specs/058-usage-calls-and-report/baseline.md

### Still open
- Saving target — proposed default: −40 % weighted per comparable request; measured on the next requests with `usage-report.mjs`.
