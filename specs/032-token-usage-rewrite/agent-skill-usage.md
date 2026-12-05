# Agent and skill usage

How often each agent (`A:`) and skill (`S:`) ran for 032-token-usage-rewrite. Written by the light-kit
`agent-skill-usage` hook from `.light-kit/agent-skill-usage.json`, which is the source of truth.
Safe to delete.
A command skill counts when it is run; a workflow step that does the same work counts under its agent.

| Request | A: light-developer | A: light-orchestrator | A: light-reviewer | A: light-tech-lead | S: light-commit | S: light-model-routing | S: light-request-branch | S: light-review-cycle | S: light-tech-debt | S: light-triage |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 032-token-usage-rewrite | 2 | 3 | 1 | 1 | 2 | 1 | 1 | 2 | 1 | 1 |
| **Total** | 2 | 3 | 1 | 1 | 2 | 1 | 1 | 2 | 1 | 1 |
