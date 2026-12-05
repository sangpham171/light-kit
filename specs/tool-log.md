# Tool call log

Appended by the light-kit `tool-log` hook after each tool call: one row per call, newest last.
Calls made before a request folder exists stay in `specs/tool-log.md` and move into the request
folder when it is created. Targets are the edited files, or the shell command. Tool output is not
stored. Safe to delete.

| Time | Client | Tool | Kind | Target |
|---|---|---|---|---|
| 2026-12-05T20:30:26Z | claude | Bash | shell | git status --short |
| 2026-12-05T20:30:26Z | claude | Bash | shell | git add '.light-kit/agent-skill-usage.json' '.light-kit/agent-skill-usage.md' '.light-kit/usage.json' 'specs/064-agent-model-effort/agent-skill-usage.json' 'specs/064-agent-model-effort/agent-skill-us |
| 2026-12-05T20:30:26Z | claude | Bash | shell | git status --short; git log --oneline -3 |
