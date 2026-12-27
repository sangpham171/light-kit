---
step: 40-plan
runs:
  - agent: light-tech-lead
    mode: session
    part: task list
    model: claude-opus-5-6
    thinking: medium
    level: medium
usage:
  tokens: 8 input · 1,081,250 cache read · 19,504 cache write · 8,691 output · 1,109,453 total
  time: 3m 9s
---

# Plan

Part 1 — honest records
- [x] 1. Usage stats split — level: medium — files: kit/hooks/lib/usage-stats.mjs, kit/hooks/checks/agent-skill-usage.mjs, tests/agent-skill-usage.test.mjs — goals: AC1 (session, unconfirmed, call-confirmed; an unsafe name in a header counts nothing), AC3 (note only for an older file) — verify: node --test tests/agent-skill-usage.test.mjs tests/record-usage.test.mjs tests/backfill-usage.test.mjs — commit: feat(usage): count session roles apart from subagent runs
- [x] 2. `mode:` in the header — level: medium — files: kit/hooks/lib/runs.mjs, kit/hooks/checks/runs-fill.mjs, kit/hooks/checks/artifact-header.mjs, kit/templates/*.md, tests/runs-fill.test.mjs, tests/kit.test.mjs — goals: AC2 (fill, insert when missing, report a false claim); every template carries the field — verify: node --test tests/runs-fill.test.mjs tests/kit.test.mjs tests/hooks.test.mjs — commit: feat(hooks): record whether a run was in the session or a subagent
- [x] 3. Rule 12 and hook docs — level: easy — files: kit/instructions/core.md, kit/hooks/README.md, kit/hooks/record-usage.mjs, docs/safety-hooks.md, docs/usage.md, tests/kit.test.mjs — goals: AC5 for the record sentences — verify: npm test — commit: docs(usage): explain session, subagent and unconfirmed runs

Part 2 — workflows state the mode
- [x] 4. Modes in workflows and lint — level: medium — files: kit/workflows/*.md, tools/build.mjs, tests/kit.test.mjs — goals: AC4 — verify: node --test tests/kit.test.mjs — commit: feat(workflows): state the mode of every step
- [x] 5. Mode rule in the instructions — level: medium — files: kit/agents/light-orchestrator.md, kit/skills/{light-agent-selection,light-model-routing,light-review}/SKILL.md, kit/instructions/core.md, kit/templates/10-understanding.md, docs/usage.md, docs/model-routing.md, tests/kit.test.mjs — goals: AC5 for the mode sentences — verify: npm test — commit: feat(orchestrator): run working roles in the session, reviewers as subagents

Each task = one verified, coherent commit.

## Risks
- Existing tests pin the old counting (053); they change because the goal changes, and the log says so.
- A header written before its call is recorded looks unconfirmed for a moment; the figure is derived again at each reconcile, not accumulated.

## Test strategy
Tests first for tasks 1, 2 and 4; sentence-carrier tests for 3 and 5; full suite before each commit.

## Parallelisable tasks
None: tasks share files.
