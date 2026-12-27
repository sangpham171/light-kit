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
  tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
  time: 0s
---

# Understanding

Brainstorm: reused brainstorms/2026-12-27-subagents-vs-skills.md (Option 3). Its code facts were read on `main` (`bf4b4f0`); this branch starts at `311ddea`, 160 commits later, so each fact used here was checked again on this branch.

## Restatement
The kit names an agent for every step, but the main session does most of them, and the usage table counts an agent whenever a document names it. Part 1 makes the records say what ran. Part 2 makes the workflows say what should run: in the session by default, as a subagent where independence or isolation matters.

## Prior requests
- 053-usage-record-reconcile: introduced the header floor (a header credit raises the agent count). **Reversed here** for `agents`; its TD-1 (a call and a header run cannot be told apart) is resolved by `mode:`.
- 059-smaller-context-per-call: told the orchestrator to run discover, verify-and-review and conclude as subagents. **Changed here** by the user's choice; its short-report rule for subagents stays.
- 065-skill-fork-agent: fork counting is reused unchanged. Its TD-2 (header names used as keys without a guard) is in the function rewritten here, so it is fixed.
- 066-runs-model-effort: `runs-fill` already knows whether a subagent or the session wrote; reused to fill `mode:`.

## Assumptions
- Session steps get their know-how from the role's existing agent file plus the step's skill. No role text moves, so nothing is duplicated; moving it belongs with the later removal of the files.
- Old counts cannot be split after the fact; the table says so instead.

## Open questions (with proposed defaults)
- None blocking.

## Requirements
1. A `runs:` entry carries `mode: session | subagent | unknown`; in Claude Code `runs-fill` fills an unset one from the record and reports a written one that disagrees.
2. `agents` in the usage stats counts only observed calls, forks and manual records. Roles done in the session, and credited runs no call confirms, are counted apart and shown in their own columns.
3. A stats file from before this change says that its older agent counts include header credits.
4. Every step of every workflow states a mode for each of its agents; the kit's lint fails otherwise, and fails when a reviewer is not a subagent.
5. The orchestrator, agent selection, model routing, core rules and docs state the same mode rule and the same exceptions.

## Acceptance criteria
1. An artifact crediting `light-developer` with `mode: session` and no call gives `agents` nothing and `session` 1; without a mode it gives `unconfirmed` 1; with one matching call it gives `agents` 1 and `unconfirmed` nothing.
2. In Claude Code, a missing or `unknown` mode becomes `session` for a main-session write and `subagent` for a subagent write; a false `mode: subagent` produces a message and is not changed.
3. A stats file without the new marker shows the note about older counts; a new one does not.
4. `lint` reports a step without a mode, an agent its mode does not cover, and a reviewer in `session`; the shipped kit lints clean.
5. The mode sentences are identical in every file that carries them.
6. `npm test` passes.

## In scope / Out of scope
- In: `kit/hooks`, `kit/workflows`, orchestrator, related skills, templates, core rules, docs, tests.
- Out: removing agent files; calls logged under the wrong request in ai-it-team (separate defect); measuring cost.

## Triage
Scores: scope 2, ambiguity 0, risk 1, novelty 1, impact 1 (total 5)
Workflow: standard
Why: several components on existing patterns, with a choice already made by the user.

## Routing
brainstorm: reused brainstorms/2026-12-27-subagents-vs-skills.md
understand: medium — option chosen, but the base branch differs from the map
discover: medium — hook and instruction carriers
plan: medium — two parts, existing patterns
implement: medium — counting logic and many text carriers
verify-and-review: hard — changes what the records mean
fix: medium
rules: easy
conclude: easy

## Agent plan
understand: light-orchestrator (session)
discover, plan: light-tech-lead (session) — context already loaded
implement, fix: light-developer (session)
verify-and-review: light-tester (session), light-reviewer (subagent)
rules: light-orchestrator (session)
conclude: light-tech-writer (session)
