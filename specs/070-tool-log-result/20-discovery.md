---
step: 20-discovery
runs:
  - agent: light-tech-lead
    mode: session
    part: discovery and spike
    model: claude-opus-5-6
    thinking: medium
    level: easy
usage:
  tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
  time: 0s
---

# Discovery

Reused: brainstorms/2026-12-27-tool-log-result.md (Main finding, Questions, Option 2, Option 3), verified against fce5584.

## Prior requests
See `10-understanding.md`.

## Relevant code
- `kit/hooks/checks/tool-log.mjs` — builds and appends the row.
- `kit/hooks/run.mjs` — runs the checks and collects the denials; its outer `catch` exits 0, so an error thrown before the answer is written would let a blocked call through.
- `tools/build.mjs` (`EVENTS`, `HOOK_CLIENTS`) — event registration per client. The uninstaller removes entries by marker, whatever the event.

## What clients report
| Client | Success | Failure | Source |
|---|---|---|---|
| Claude Code | `PostToolUse`; `tool_response.backgroundTaskId` when the command still runs | `PostToolUseFailure`: `error` starts with `Exit code N` for a shell command; `is_interrupt` | spike and docs |
| Cursor | `postToolUse`, "after successful tool execution"; `tool_output` is JSON with `exitCode` for a shell command | `postToolUseFailure`: `failure_type`, `is_interrupt` | docs only |
| Copilot | `postToolUse` with `resultType` / `result_type` = `success` | `postToolUseFailure`: `error` | docs only |
| Codex | `PostToolUse` also runs after a non-zero exit, with no documented result field | none | docs only |

Claude Code spike, call by call:
| Call | Events | Result |
|---|---|---|
| `exit 3`; read of a missing file | failure event | `failed (exit 3)`; `failed` |
| Edit whose old text is not found | none, not even before the call | no row possible |
| Blocked by a hook (exit 2 or a deny answer) | before-call event only, no failure event | no duplicate row |
| `grep` without a match | success | `ok` |
| Failing tests piped to `tail` | success, no field reveals it | `ok` |
| Timeout, or run in background | success with `backgroundTaskId` | `background` |
| Cancelled while running | before-call event only | no row possible |

## Constraints
No tool output in the log; silent; dependency-free.

## Reuse candidates
`redact`, `appendRow`, `moveShared`; the check id already used in the block message.

## Unknowns / risks
- Cursor may send `permission_denied` for a call our own hook blocked, which would log it twice: such an event adds no row.
- How a Claude Code version without the failure event treats its name in the settings was not tested.
