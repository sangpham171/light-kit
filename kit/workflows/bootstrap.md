---
name: bootstrap
description: New project. Define the vision, choose the architecture, plan and build a minimal working skeleton.
purpose: structure
---

# Workflow: bootstrap

Use for a brand-new project, started with the `light-bootstrap` command (not chosen by triage). Assumes `light-init` has filled the project profile.

The agents and steps named below are the baseline; the orchestrator may add, skip, split, repeat or reorder them as the request unfolds (`light-agent-selection`).

steps:
1. understand — agent: light-orchestrator — skill: light-triage — mode: session — writes: 10-understanding.md
2. vision (parallel) — agents: light-product-owner, light-business-analyst — skill: light-spec-writing — mode: session — writes: 10-understanding.md (users, outcomes, first-release scope, requirements)
   - **Decision point:** record the vision and first-release scope.
3. architecture (parallel) — agents: light-architect, light-ux-designer — mode: session — writes: 30-design.md (structure, key decisions as ADRs)
   - **Decision point:** record the architecture and why.
4. plan — agent: light-tech-lead — skill: light-spec-writing — mode: session — writes: 40-plan.md (skeleton tasks: repo layout, build and test commands, CI, one thin end-to-end slice)
5. implement — agent: light-developer — skill: light-tech-debt — mode: session — writes: 50-implementation.md
6. verify-and-review (parallel) — agents: light-tester, light-reviewer, light-security-reviewer — mode: session (light-tester), subagent (light-reviewer, light-security-reviewer) — writes: notes in 50-implementation.md
7. fix — agent: light-developer — skill: light-review-cycle — mode: session — writes: 50-implementation.md
8. rules — agent: light-orchestrator — skill: light-rules — mode: session — writes: `.light-kit/rules.md` when a rule changes
9. conclude — agent: light-tech-writer — mode: session — writes: 60-conclusion.md and a project README; update `.light-kit/project-profile.md` with the real build, test and run commands
