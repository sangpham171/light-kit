---
step: 00-request
runs:
  - agent: light-orchestrator
    model: claude-opus-5-5
    thinking: unknown
    level: easy
---

# Request 063 — test that light-tester runs on Sonnet

Date: 2026-12-05
Requested by: user

## Original request
make a test for light-tester agent to check if model sonnet work like in brainstorms/2026-12-05-agent-model-frontmatter.md

## Context
- User added `model: sonnet` to `kit/agents/light-tester.md` (uncommitted, kept as is).
- Brainstorm spike: frontmatter `model: sonnet` in a Claude Code agent file is honoured in a fresh session (`claude -p`); the subagent record shows the model.
