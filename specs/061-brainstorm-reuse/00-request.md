---
step: 00-request
runs:
  - agent: light-orchestrator
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 24 input · 611,172 cache read · 75,881 cache write · 15,360 output · 702,437 total
  time: 8m 40s
---

# Request 061 — reuse brainstorm work in requests, and size the automatic brainstorm

Date: 2026-12-05
Requested by: user (`/light-brainstorm`, then `/light-request`)

## Original request
for A + D

## Conversation context
| # | User turn | What it established |
|---|---|---|
| 1 | `/light-brainstorm` when using light-brainstorm, i think somehow the 10-understanding and 20-discovery are using, or may be there are similar works. Then user switch to light-request, these kind of work (if already done), don't need to redo. I feel like there is a duplicate between light-brainstorm, understanding, discovery. And also when using light-request without light-brainstorm, for some request, it's may be interesting to make a auto brainstorm before going deeper into the task | Problem: work done in a brainstorm (framing, prior requests, code facts, open questions) is redone in `10-understanding.md` and `20-discovery.md`. Wish: a request without a brainstorm gets one automatically when it needs it. |
| 2 | `/light-request` for A + D | Scope: Option A (reuse handoff: cite and verify) + Option D (score-based automatic brainstorm with two depths) of round 1 of the map. |

### Decisions
- A + D — the user's choice. Rejected in the map: B (brainstorm writes the request artifacts — breaks standalone brainstorms and one owner per artifact), C (brainstorm stops reading code — loses grounding added in 055), E (keep judgment trigger, full depth only — kept only as fallback).
- Assistant's proposed defaults, not contradicted by the user (map Open questions):
  - Quick depth when any of ambiguity, novelty, impact scores 1 on a non-direct request; never on `direct`.
  - `20-discovery.md` is kept, short (verification and gaps), never skipped because a map exists.
  - Earlier maps are searched automatically by slug or title; an uncertain match is named, not used.

### Constraints and preferences
- Brainstorm stays usable without a request; the map is never copied into `specs/`.
- Every reused fact is verified against the current code before it is relied on.
- An automatic brainstorm never blocks a request; its open questions take their proposed defaults.
- Kit constraints: R-009, R-012 (same wording in every carrier), R-013, dependency-free, safety hooks unchanged, `TDD: on`.

### References
- Brainstorm: brainstorms/2026-12-05-brainstorm-request-reuse.md

### Still open
- None blocking; defaults above are adopted.
