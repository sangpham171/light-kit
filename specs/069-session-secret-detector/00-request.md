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
  tokens: 16 input · 531,455 cache read · 113,051 cache write · 18,661 output · 663,183 total
  time: 14m 51s
---

# Request 069 — Fix false secret alarms on session records, and protect the clients' login files

Date: 2026-12-27
Requested by: user

## Original request
"option 2 and 3"

## Conversation context
| # | User turn | What it established |
|---|---|---|
| 1 | "/light-brainstorm it seems hooks secrets block .claude folder when reading session, because session id path is considered like a secret. I think it is safe to add standard folder like .claude, .copilot ... to ignore/allow folders" | The problem: secret checks get in the way when reading sessions. The proposed cure (ignore the folders) was examined and rejected in the brainstorm. |
| 2 | "/light-request option 2 and 3" | Options 2 and 3 of the brainstorm map are chosen, in one request. |

### Decisions
- Option 2, make the detector understand session records — it fixes the cause in all checks — rejected: Option 1 (skip the folders everywhere: a real key in a record would go unnoticed), Option 4 (change nothing).
- Option 3, protect login files inside the exempt folders — the folder exemption of request 050 lets them through.

### Constraints and preferences
- Real secret detection must not weaken (requests 031 and 050). No new dependency.

### References
- brainstorms/2026-12-27-session-folder-secret-false-positive.md

### Still open
- Which message the user saw — default taken: the output warning and the short session path; both are fixed.
- Whether `.env` and key files are blocked again inside `.claude`, `.copilot`, `.light-kit` and `specs` — default taken: yes. The user did not answer it separately; it is part of option 3.
