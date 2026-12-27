# Agent and skill usage

How often each agent and skill ran for 070-tool-log-result. Written by the light-kit
`agent-skill-usage` hook from `.light-kit/agent-skill-usage.json`, which is the source of truth.
Safe to delete.
`A:` ran as a subagent · `R:` role the main session did itself · `?:` credited by an artifact, not confirmed by a call · `S:` skill.
A command skill counts when it is run; a workflow step that does the same work counts under its agent.

| Request | R: light-orchestrator | R: light-tech-lead |
|---|---:|---:|
| 070-tool-log-result | 2 | 2 |
| **Total** | 2 | 2 |
