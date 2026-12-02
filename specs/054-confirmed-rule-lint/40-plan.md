---
step: 40-plan
runs:
  - agent: light-tech-lead
    part: ordered tasks and acceptance checks
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
  time: 0s
---

# Plan

| # | Task | Files | Acceptance check | Level |
|---|---|---|---|---|
| 1 | Rules lib: parse confirmed rule ids from `rules.md`; list changed files since the active request's base; load and run check files. | `kit/hooks/lib/rule-checks.mjs` (new) | Covered by task 3 tests. | medium |
| 2 | CLI runner `check-rules.mjs` (`--root`, `--all`, files) with exit codes and `off` switch; hook `rule-checks` (stop block with loop cap, post-edit report, rules.md reminder); config defaults. | `kit/hooks/check-rules.mjs`, `kit/hooks/checks/rule-checks.mjs`, `checks/index.mjs`, `lib/config.mjs`, `kit/hooks/hooks.config.json` | Task 3 tests. | medium |
| 3 | Tests for acceptance 1–8, each with a violating fixture (R-009). | `tests/rule-checks.test.mjs` (new) | `node --test tests/rule-checks.test.mjs` passes. | medium |
| 4 | Skill, template, core instruction, review checklist, docs, hooks README, hooks-config skill; wiring assertions in kit test. | `kit/skills/light-rules/SKILL.md`, `kit/templates/rules.md`, `.light-kit/rules.md` (process text only), `kit/instructions/core.md`, `kit/skills/light-review-checklist/SKILL.md`, `kit/hooks/README.md`, `docs/safety-hooks.md`, `tests/kit.test.mjs` | `node --test tests/kit.test.mjs` passes. | easy |
| 5 | Full suite, review cycle. | all | `npm test` passes; findings resolved in one turn. | medium |

## Commits
Plan → tasks 1–3 together (lib alone has no effect) → task 4 → review fixes → conclusion.

## Rules carried
R-002, R-005, R-007, R-009, R-010 (pending; warnings).
