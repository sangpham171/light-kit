---
step: 10-understanding
runs:
  - agent: light-orchestrator
    mode: session
    part: understanding, triage, routing
    model: claude-opus-5-6
    thinking: medium
    level: medium
usage:
  tokens: 6 input · 318,022 cache read · 52,206 cache write · 13,297 output · 383,531 total
  time: 2m 18s
---

# Understanding

Brainstorm: reused brainstorms/2026-12-27-tool-log-result.md (Options 2 and 3). Since its `Code at:` commit only `tool-log.md` files changed, none of the code it cites.

## Restatement
Each row of `tool-log.md` says how the call ended. Calls that fail, and calls a light-kit safety hook blocks, get a row too; today neither leaves one.

## Prior requests
- 027, 028, 030, 038: the log is silent, holds no tool output, moves into the request folder and is committed on stop. All kept.
- 069: `redact` and the secret rules used on the command are unchanged since.

## Assumptions
Settled by the spike (Claude Code 2.1.358, 10 calls plus one cancelled) and the clients' hook documentation, read on 2026-12-27; details in `20-discovery.md`.

## Open questions (with proposed defaults)
- None blocking.
- Map default changed: Cursor and Copilot document a failure event, so their results are recorded too instead of `unknown`. Codex stays `unknown`.

## Requirements
1. A `Result` column, last in the table: `ok`, `background`, `failed`, `failed (exit N)`, `interrupted`, `blocked (<check>)` or `unknown`.
2. `ok` is written only when the client reports success. A command still running is `background`.
3. A failed call gets a row in Claude Code, Cursor and Copilot. Only the exit code is taken from the error text.
4. A call blocked by a safety hook gets one row naming the check. Logging it can never undo the block.
5. A failed or blocked call never creates a request folder.
6. Existing logs keep their rows unchanged; the log stays append-only.

## Acceptance criteria
1. A successful Claude Code call logs `ok`; a background one `background`; a Codex call `unknown`.
2. A failed command logs `failed (exit 3)`, a failed read `failed`, and the error text appears nowhere in the log.
3. The failure event is registered for Claude Code, Cursor and Copilot, not Codex, and runs no check other than `tool-log`.
4. A blocked command is still blocked, and logs `blocked (guard-dangerous-commands)`; it is still blocked when the log cannot be written.
5. A failed or blocked write to `specs/002-new/x.md` creates no folder.
6. A log in the old format gets a second table with the new column; its earlier text is byte-for-byte the same.
7. The hook docs list the values and the calls that leave no row; `npm test` passes.

## In scope / Out of scope
- In: `kit/hooks`, `tools/build.mjs`, tests, docs.
- Out: calls refused by the user or by auto mode; `warn-secret-output` on failed calls (separate gap found by the map); filling old rows.

## Triage
Scores: scope 1, ambiguity 0, risk 1, novelty 1, impact 1 (total 4)
Workflow: standard
Why: one component and known patterns, but every installed project gets a new hook event.

## Routing
brainstorm: reused brainstorms/2026-12-27-tool-log-result.md
understand: medium — client behaviour had to be measured
discover: easy — code already read
plan: medium
implement: medium — task 3 hard, it touches the runner that enforces blocks
verify-and-review: hard — follows task 3
fix: hard
rules: easy
conclude: easy

## Agent plan
understand: light-orchestrator (session)
discover, plan: light-tech-lead (session)
implement, fix: light-developer (session)
verify-and-review: light-tester (session), light-reviewer (subagent)
verify-and-review: + light-security-reviewer (subagent) — the runner enforces the blocks, and the log is committed automatically
rules: light-orchestrator (session)
conclude: light-tech-writer (session)
