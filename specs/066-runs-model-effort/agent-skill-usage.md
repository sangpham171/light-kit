# Agent and skill usage

How often each agent (`A:`) and skill (`S:`) ran for 066-runs-model-effort. Written by the light-kit
`agent-skill-usage` hook from `.light-kit/agent-skill-usage.json`, which is the source of truth.
Safe to delete.
A command skill counts when it is run; a workflow step that does the same work counts under its agent.

| Request | A: light-developer | A: light-orchestrator | A: light-reviewer | A: light-tech-lead | A: light-tech-writer | A: light-tester | S: light-commit | S: light-tech-debt |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 066-runs-model-effort | 3 | 2 | 1 | 2 | 1 | 3 | 1 | 1 |
| **Total** | 3 | 2 | 1 | 2 | 1 | 3 | 1 | 1 |
