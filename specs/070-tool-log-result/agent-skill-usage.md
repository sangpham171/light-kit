# Agent and skill usage

How often each agent and skill ran for 070-tool-log-result. Written by the light-kit
`agent-skill-usage` hook from `.light-kit/agent-skill-usage.json`, which is the source of truth.
Safe to delete.
`A:` ran as a subagent · `R:` role the main session did itself · `?:` credited by an artifact, not confirmed by a call · `S:` skill.
A command skill counts when it is run; a workflow step that does the same work counts under its agent.

| Request | A: light-security-reviewer | R: light-developer | R: light-orchestrator | R: light-tech-lead | R: light-tech-writer | R: light-tester | ?: light-reviewer | S: light-review-cycle | S: light-rules |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 070-tool-log-result | 1 | 1 | 2 | 2 | 1 | 1 | 1 | 1 | 1 |
| **Total** | 1 | 1 | 2 | 2 | 1 | 1 | 1 | 1 | 1 |
