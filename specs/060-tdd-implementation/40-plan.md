---
step: 40-plan
runs:
  - agent: light-orchestrator
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
  time: 0s
---

# Plan

Each task is built test-first on itself: extend the canonical-sentence test in `tests/kit.test.mjs` first, run it red, then write the text.

- [ ] 1. Add the `light-tdd` skill and the canonical TDD sentences test — level: medium — files: kit/skills/light-tdd/SKILL.md, tests/kit.test.mjs — goals: skill generated for every client; each canonical sentence present in the skill — verify: `node --test tests/kit.test.mjs` — commit: feat(tdd): add light-tdd skill
- [ ] 2. Plan side: per-task goals and log tables — level: easy — files: kit/agents/light-tech-lead.md, kit/templates/40-plan.md, kit/templates/50-implementation.md, tests/kit.test.mjs — goals: goals sentence in tech lead and plan template; red and goal-check table headers in the log template — verify: `node --test tests/kit.test.mjs` — commit: feat(tdd): add task goals to the plan and cycle tables to the log
- [ ] 3. Developer side and switch — level: medium — files: kit/agents/light-developer.md, kit/skills/light-implement/SKILL.md, kit/templates/project-profile.md, .light-kit/project-profile.md, tests/kit.test.mjs, tests/init.test.mjs — goals: use sentence in developer and implement; `TDD: on` merged into a profile lacking it, user `off` kept — verify: `node --test tests/kit.test.mjs tests/init.test.mjs` — commit: feat(tdd): build tasks test-first when TDD is on
- [ ] 4. Review side — level: easy — files: kit/skills/light-review-checklist/SKILL.md, kit/skills/light-review-cycle/SKILL.md, tests/kit.test.mjs — goals: checklist and review-fix sentences present — verify: `node --test tests/kit.test.mjs` — commit: feat(tdd): review the test-first trail
- [ ] 5. Docs — level: easy — files: docs/usage.md, tests/kit.test.mjs — goals: usage section carries the use, goals and modes sentences — verify: `npm test` — commit: docs(tdd): document test-first implementation

Each task = one verified, coherent commit.

## Risks
- Wording drift between carriers (R-012) — mitigated by the carrier test.
- Heavier plans and logs — one-line goals, tables only.

## Test strategy
- Carrier test per canonical sentence (R-009: each assertion fails before its text exists — seen red per task).
- Profile merge test for the new key.
- `npm test` before each commit (R-015: build.mjs and merge.mjs are shared).

## Parallelisable tasks
- None: all tasks extend `tests/kit.test.mjs`.
