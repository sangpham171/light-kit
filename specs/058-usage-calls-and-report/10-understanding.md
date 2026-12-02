---
step: 10-understanding
runs:
  - agent: light-orchestrator
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
  time: 0s
---

# Understanding

Brainstorm: done before the request (two rounds, `brainstorms/2026-12-02-token-consumption.md`); not re-run.

## Restatement
Make a request's token cost explainable: for each step, how many model calls it made and how large the context was per call, and give a command that reports a project's usage (price-weighted) so 059 can be measured against a baseline.

## Prior requests
- 048/049/053 (usage history, record script) and the `token-usage` hook: reused as is; per-step totals are attributed as "everything since the previous artifact write" (`kit/hooks/checks/token-usage.mjs`).
- Round 2 claimed that attribution was wrong (064: 4 logged calls, 47.7M). **Contradicted by discovery** (`20-discovery.md`): 064's tokens are real 064 work done before its folder existed; the tool log, not the usage, was incomplete. No attribution change is needed.

## Assumptions
- Claude Code transcripts give a per-call usage record (verified: `usageFromTranscript` counts `calls`). Copilot event logs too (`session.usage_record`); the chat log counts one call per request.

## Open questions (with proposed defaults)
- Price weights? — default input 1, cache read 0.1, cache write 1.25, output 5 (Anthropic list-price ratios), overridable with `--weights`.
- Change the artifact `usage:` block format? — default no: calls stay in `.light-kit/usage.json` and the report, so parsers in user projects keep working.

## Requirements
1. `token-usage` records model calls per step in `.light-kit/usage.json`; the artifact header format is unchanged.
2. A read-only command `node .light-kit/hooks/usage-report.mjs [--root <dir>] [--weights i,r,w,o]` prints a Markdown report: totals and price-weighted cost; share by component and by step; medians per workflow; top requests; calls and context per call where recorded.
3. Requests recorded before calls were tracked show `—` for calls, and the report says from when calls are recorded (R-006).
4. Docs describe the report and the metrics.
5. Baseline for ai-it-team and light-kit saved in this request (counts only).

## Acceptance criteria
- AC1: a step's state row gains `calls` equal to the model calls between its snapshots (test).
- AC2: the report on a fixture project prints the expected medians, shares, weighted totals and `—` for unrecorded calls (test).
- AC3: the report reads nothing outside `--root` and writes nothing (test: no file changes).
- AC4: `npm test` passes.
- AC5: `baseline.md` holds the ai-it-team and light-kit reports, with no prompt text.

## In scope / Out of scope
- In: hook state field, report command, docs, baseline.
- Out: changing attribution; changing the artifact header; reducing tokens (059).

## Triage
Scores: scope 1, ambiguity 0, risk 1, novelty 1, impact 1 (total 4)
Workflow: standard
Why: one hook plus a new read-only command, existing patterns; user-visible numbers.

## Routing
- understand: medium — measurement semantics
- discover: medium — verify Round 2 claims against raw records
- plan: easy
- implement: medium
- verify-and-review: medium
- fix: medium
- rules: easy
- conclude: easy

## Agent plan
- Baseline: standard roster.
- understand, discover, plan, implement, verify, fix, rules, conclude: light-orchestrator does the work itself in this session (as in 054–057) — keeps one context instead of re-loading artifacts per subagent.
- verify-and-review: + light-reviewer as a subagent — an independent review keeps quality (after implementation).
