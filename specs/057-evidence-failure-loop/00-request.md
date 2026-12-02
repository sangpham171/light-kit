---
step: 00-request
runs:
  - agent: light-orchestrator
    model: claude-opus-5-5
    thinking: medium
    level: medium
usage:
  tokens: 22 input · 719,345 cache read · 78,805 cache write · 20,328 output · 818,500 total
  time: 18m 48s
---

# Request 057 — evidence failures loop back to a fix

Date: 2026-12-02
Requested by: user (`/light-brainstorm`, then `/light-request`)

## Original request
option 1

## Conversation context
| # | User turn | What it established |
|---|---|---|
| 1 | `/light-brainstorm` when "## Verification evidence" in conclusion has somebug or some evidence prove that the goal or task is not completed, developer agent must correct these evidence failure | Requirement: a request whose evidence shows a bug or an unmet goal is not finished; the failure goes back to a fix. |
| 2 | `/light-request` option 1 | Decision: implement Option 1 of Round 2 of the brainstorm map (evidence failures are review findings, instructions only). |

### Decisions
- Option 1 — failing, missing-required or stale evidence becomes a `blocker` review finding; the tester re-captures after fixes and owns evidence (append-only); the reviewer cannot approve with one open; no `done` while one is open — chosen by the user — rejected: Option 2 (separate workflow step), Option 3 (stop hook, later), Option 4 (reviewer re-runs commands).
- Security (brainstorm Round 2 Q12, Q13): rejected — developer edits or deletes evidence to make a row pass (falsifies verification); rejected — capturing on production or staging to clear a failure.

### Constraints and preferences
- Text-only change to the kit's instructions, templates and docs; reversible.
- Reuse the existing review-cycle loop and turns; no new mechanism.

### References
- Brainstorm: brainstorms/2026-12-02-verification-evidence.md
- Earlier request: specs/056-verification-evidence

### Still open
- Who fixes what? — proposed default: split by cause (developer: behavior; tester: missing or stale capture; user: wrong criterion) (taken; the user did not object).
- Turns? — proposed default: share the review turns, escalate when they run out (taken).
- Status when a failure stays open? — proposed default: `blocked` (taken as the existing `waiting-for-user` state, see `10-understanding.md`).
