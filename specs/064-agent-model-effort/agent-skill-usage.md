# Agent and skill usage

How often each agent (`A:`) and skill (`S:`) ran for 064-agent-model-effort. Written by the light-kit
`agent-skill-usage` hook from `.light-kit/agent-skill-usage.json`, which is the source of truth.
Safe to delete.
A command skill counts when it is run; a workflow step that does the same work counts under its agent.

| Request | A: light-developer | A: light-orchestrator | A: light-reviewer | A: light-security-reviewer | A: light-tech-lead | A: light-tech-writer | A: light-tester | S: light-review-checklist | S: light-tdd | S: light-tech-debt |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 064-agent-model-effort | 2 | 2 | 1 | 1 | 2 | 1 | 3 | 1 | 1 | 1 |
| **Total** | 2 | 2 | 1 | 1 | 2 | 1 | 3 | 1 | 1 | 1 |
