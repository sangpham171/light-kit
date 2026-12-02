---
step: 20-discovery
runs:
  - agent: light-orchestrator
    part: discovery, done by the orchestrator in this session
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 2 input · 147,813 cache read · 7,744 cache write · 1,072 output · 156,631 total
  time: 11s
---

# Discovery

## Verified against raw records (ai-it-team, Claude Code transcripts, counts only)
| Claim (Round 2) | Raw record | Verdict |
|---|---|---|
| 064's 47.7M is misattributed | Session `88e524ab` (647 model calls, 155M) ran 063→064→065→066. Between 063's conclusion (32.1M) and 064's first artifact (49.8M): 130 calls investigating 064's user report after a `/compact`. 064 total = 17.7M + 30.0M = 47.7M | **Wrong**: real 064 work, done before its spec existed |
| ~114k tokens per tool call | Tool logs miss calls (064: 4 rows vs ~250 model calls) | **Wrong metric**: tool-log rows ≠ model calls |
| Context per call is large | Median context per model call: 226k (`88e524ab`), 214k (`42789e23`), 151–183k (others), 72–90k (short sessions) | **Confirmed**: long sessions re-read 2–3× more per call |
| 117/118 outliers | No Claude or Copilot session record found (likely pruned) | unknown |

## Consequences
- Attribution stays as is. What is missing is the explanation: calls per step and context per call.
- 059's main lever is confirmed: sessions that span several requests and continue after `/compact` carry 150–450k tokens into every call.

## Code
- `kit/hooks/lib/usage.mjs`: readers already return `calls`; `deltaUsage` drops it.
- `kit/hooks/checks/token-usage.mjs`: per-step totals in `state.requests[r].steps[s]`; session baseline in `state.sessions`.
- Installed scripts beside the hooks: `kit/hooks/check-rules.mjs`, `record-usage.mjs` — the report follows the same pattern.
- Tests: `tests/hooks.test.mjs` (token-usage), `tests/usage.test.mjs`.
