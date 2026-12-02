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

Brainstorm: done before the request; not re-run.

## Restatement
Cut what every model call re-reads: the rules table read whole, sessions that carry earlier requests, and read-heavy steps done inside the main session. Route easy steps to a cheaper model by default for new installs.

## Prior requests
- 058: baseline and `usage-report.mjs`; `token-usage` keeps per-session state — reused for the fresh-session note.
- 054 (rule checks) and the `light-rules` skill: rules are read whole before every task (`kit/skills/light-rules/SKILL.md` "Before a task" 1).
- Model routing exists (`light-model-routing`) but `models.json` ships empty (`kit/templates/models.json`).

## Assumptions
- A compact rules view keeps what the "Before a task" steps need (ID, State, Count, Rule, Check before); Prevents/Evidence are needed only when recording (verified by reading the skill's steps).
- Claude Code accepts `sonnet` as a subagent model (Agent tool `model` enum).

## Open questions (with proposed defaults)
- Note threshold? — 100,000 tokens of context at the request's first artifact (baseline: ≥200-call sessions ~203k, <50 ~49k).
- Default model for easy? — Claude `sonnet`; other clients empty (model names unknown).

## Requirements
1. `node .light-kit/hooks/rules-index.mjs` prints the rules as `ID | State | Count | Rule | Check before`; columns found by header name; malformed rows skipped; no file → message, exit 0.
2. `light-rules` "Before a task", the core instructions and the rules template read the compact view; the full file is read when recording a change or when the command is unavailable. Same wording everywhere (R-012).
3. `token-usage` adds one note when a session writes the first artifact of a request it has not written before and its latest call's context is ≥ 100,000 tokens: suggest a fresh session to the user. Once per session and request.
4. Core instructions: keep the session small (subagents for read-heavy steps with short reports, read only what is needed, fresh session between requests). Orchestrator: run discover, verify-and-review and conclude as subagents when the client supports them.
5. `kit/templates/models.json`: `claude.easy = "sonnet"`; existing tables untouched.
6. Docs: `docs/usage.md` and `kit/hooks/README.md`.

## Acceptance criteria
- AC1: rules-index on a fixture prints only the five columns, skips a malformed row (test); on ai-it-team's rules it is ≤ 40 % of the file size (command).
- AC2: the note appears once at the first artifact above the threshold and not below it or on a second write (test).
- AC3: generated instructions contain the new sentences (kit test with one constant per sentence, R-012).
- AC4: a fresh install seeds `claude.easy: "sonnet"`; a user table is not overwritten (test).
- AC5: `npm test` passes.

## In scope / Out of scope
- In: the four levers above. Out: rewriting skills for length (option D), commit batching (option B), measuring the saving (needs new requests).

## Triage
Scores: scope 1, ambiguity 0, risk 1, novelty 1, impact 1 (total 4)
Workflow: standard
Why: instructions, one hook note, one read-only command and a template value; existing patterns.

## Routing
- understand: medium; discover: easy (done with 058); plan: easy; implement: medium; verify-and-review: medium; fix: medium; rules: easy; conclude: easy

## Agent plan
- Baseline: standard roster.
- understand, discover, plan, implement, fix, rules, conclude: light-orchestrator in this session (same reason as 058).
- verify-and-review: + light-reviewer as a subagent.
- discover: merged into this file's Prior requests — 058's discovery covers the data; files named above.
