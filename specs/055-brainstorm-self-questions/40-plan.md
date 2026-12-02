---
step: 40-plan
runs:
  - agent: light-tech-lead
    part: ordered tasks and acceptance checks
    model: claude-opus-5-5
    thinking: unknown
    level: easy
usage:
  tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
  time: 0s
---

# Plan

| # | Task | Files | Acceptance check | Level |
|---|---|---|---|---|
| 1 | Setting: `## Brainstorm` / `Questions: 10-20` in the profile template and this repo's profile; `light-init` default line; merge test. | `kit/templates/project-profile.md`, `.light-kit/project-profile.md`, `kit/skills/light-init/SKILL.md`, `tests/init.test.mjs` | `node --test tests/init.test.mjs` passes. | easy |
| 2 | Method: self-questioning in the skill, agent, template; security rule; `--questions` override in `light-request` and orchestrator; kit test assertions. | `kit/skills/light-brainstorm/SKILL.md`, `kit/agents/light-brainstormer.md`, `kit/templates/brainstorm.md`, `kit/skills/light-request/SKILL.md`, `kit/agents/light-orchestrator.md`, `tests/kit.test.mjs` | `node --test tests/kit.test.mjs` passes. | medium |
| 3 | Docs. | `docs/usage.md`, `README.md` | `npm test` passes. | easy |
| 4 | Review cycle (1 turn). | all | Findings fixed; `npm test` passes. | medium |

## Commits
Plan → task 1 → tasks 2–3 → review fixes → conclusion.

## Rules carried
R-005, R-009 (pending; warnings).
