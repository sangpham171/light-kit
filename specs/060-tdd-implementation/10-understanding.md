---
step: 10-understanding
runs:
  - agent: light-orchestrator
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 4 input · 162,620 cache read · 7,750 cache write · 5,122 output · 175,496 total
  time: 46s
---

# Understanding

Brainstorm: done before the request (two rounds); not re-run.

## Restatement
Make the developer build each plan task test-first, with a depth set by the task's `level`, starting from goals the plan fixes per task and ending with a check of every goal. Tests prove behaviour (one per goal, seen failing); code is the least that makes them pass. A profile switch turns it off; tasks without testable behaviour are marked `n/a`.

## Prior requests
- 056/057 (verification evidence, failure loop): evidence lines per acceptance criterion, canonical sentences checked by `tests/kit.test.mjs` (R-012) — reused: same carrier-test pattern; goal check feeds, does not replace, evidence.
- 059: subagent and small-session guidance — kept.
- No earlier request on test-first (search for tdd/test-first in `kit/`: none).

## Facts from the code
- Developer: "Write or update tests alongside the code" (`kit/agents/light-developer.md:15`).
- Plan task line has `level`, `files`, `verify`, `commit` (`kit/templates/40-plan.md:17`); tech lead sets them (`kit/agents/light-tech-lead.md`).
- Review checklist item 3 "Tests" (`kit/skills/light-review-checklist/SKILL.md:11`).
- Skills are discovered from `kit/skills/*` and generated for every client (`tools/build.mjs`, test "every client produces agents and skills"); a skill needs `name`, `description`, `purpose`.
- `kit/init/merge.mjs` appends missing `key: value` settings of the profile template to an existing profile, so `TDD: on` reaches existing projects on upgrade.

## Decisions (defaults from 00-request, adopted — rule 10)
- Goals written by the tech lead in `40-plan.md`; the developer may add a goal, never drop one.
- `TDD` default `on`; a missing value means `on`.
- Review fixes: test-first for behaviour findings only.
- Independent test writer: opt-in per hard task (`tdd: independent`), run by light-tester from the goals.
- Cap: 3 attempts leaving a test red, then escalate the model tier or report to the orchestrator.
- One method file (`light-tdd` skill); other files carry one canonical sentence each, not a copy (R-012, small context).

## Requirements
1. New skill `light-tdd`: goals, modes by level (easy / medium / hard), what makes a test useful, KISS, red table, goal check, frozen tests, cap, `n/a` kinds, independent writer, review fixes, switch.
2. Tech lead and plan template: per-task `goals:` or `tdd: n/a — <kind>`.
3. Implementation log template: red table and goal-check table per task.
4. Developer and `light-implement`: use `light-tdd` when `TDD` is `on` or missing.
5. Profile template: `TDD: on` under `## Testing policy`; this repo's profile too.
6. Review checklist and review cycle: check the trail; behaviour findings fixed test-first.
7. `docs/usage.md`: a short section.

## Acceptance criteria
- AC1: each canonical sentence is present verbatim in every carrier, in the generated Claude install and in kit sources (kit test).
- AC2: `light-tdd` is generated for every client (existing test) and the kit lints clean.
- AC3: merging the profile template into an existing profile without `TDD` adds `TDD: on` and keeps a user's `TDD: off` (test).
- AC4: `npm test` passes.

## In scope / Out of scope
- In: kit instructions, templates, docs, tests. Out: hook enforcement, measuring token cost (needs later requests).

## Triage
Scores: scope 1, ambiguity 0, risk 1, novelty 1, impact 1 (total 4)
Workflow: standard
Why: instructions, templates and docs across one component (the kit); new method but existing patterns; user-visible for every project using the kit.

## Routing
- brainstorm: medium (done before); understand: medium; discover: easy; plan: medium; implement: medium; verify-and-review: medium; fix: medium; rules: easy; conclude: easy

## Agent plan
- Baseline: standard roster.
- discover: merged into "Facts from the code" — files already read during the brainstorm.
- plan, implement, fix, rules: light-orchestrator in this session — the method text was designed in this session; handing it over would re-read it all (059 precedent).
- verify-and-review: light-tester and light-reviewer as parallel subagents.
- conclude: light-tech-writer as a subagent.
