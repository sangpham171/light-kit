---
step: 00-request
runs:
  - agent: light-orchestrator
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 22 input · 488,223 cache read · 67,973 cache write · 14,318 output · 570,536 total
  time: 16m 54s
---

# Request 056 — typed verification evidence in the conclusion

Date: 2026-12-02
Requested by: user (`/light-brainstorm`, then `/light-request`)

## Original request
apply option 2

## Conversation context
| # | User turn | What it established |
|---|---|---|
| 1 | `/light-brainstorm` in 60-conclusion.md "## Verification evidence", I expect to see screenshot evidence if there is any changes in UI. For backend api, i want some evidence but i don't have any ideas. Propose me some more type of evidence | Requirement: UI changes show screenshot evidence in the conclusion. Need: a menu of evidence types for backend APIs and other change kinds. |
| 2 | `/light-request` apply option 2 | Decision: implement Option 2 of the brainstorm map (evidence folder + evidence table mapped to acceptance criteria, typed evidence menu in tester and tech-writer instructions). |

### Decisions
- Option 2 — evidence table in `60-conclusion.md` mapped to acceptance criteria, files under `specs/<NNN-slug>/evidence/`, evidence menu and redaction rule for the tester and tech-writer — chosen by the user — rejected: Option 1 (guidance only, no structure), Option 3 (profile setting + enforcing hook, later), Option 4 (re-runnable verify script as default).
- Security (brainstorm Q8, Q9): evidence uses local or test environments and test data only; tokens, cookies, keys and personal data are redacted or cropped — rejected: raw captures, captures from production or staging.

### Constraints and preferences
- Screenshots required when the UI changes.
- Dependency-free kit; works in every client and stack.
- Evidence must be real: never claim a capture that was not taken.

### References
- Brainstorm: brainstorms/2026-12-02-verification-evidence.md
- `kit/templates/60-conclusion.md`, `kit/agents/light-tester.md`, `kit/agents/light-tech-writer.md`, `kit/templates/50-implementation.md`

### Still open
- Screenshots in git under `evidence/`? — proposed default: yes, cropped, at most 500 KB each (taken: Option 2 defines the folder).
- Required or advisory? — proposed default: UI screenshots and API request/response records required; others advised; `not captured — <reason>` allowed (taken).
- Enforcing check now? — proposed default: no, after 3 requests use the format (taken: that is Option 3).
