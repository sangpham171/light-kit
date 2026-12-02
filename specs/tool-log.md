# Tool call log

Appended by the light-kit `tool-log` hook after each tool call: one row per call, newest last.
Calls made before a request folder exists stay in `specs/tool-log.md` and move into the request
folder when it is created. Targets are the edited files, or the shell command. Tool output is not
stored. Safe to delete.

| Time | Client | Tool | Kind | Target |
|---|---|---|---|---|
| 2026-12-02T10:59:52Z | claude | Read | read | brainstorms/2026-12-02-token-consumption.md |
| 2026-12-02T10:59:52Z | claude | Write | write | brainstorms/2026-12-02-token-consumption.md |
| 2026-12-02T10:59:53Z | claude | Bash | shell | git add 'specs/059-smaller-context-per-call' brainstorms/2026-12-02-token-consumption.md && git commit -q -m "docs(spec): conclude request 059-smaller-context-per-call" |
| 2026-12-02T10:59:53Z | claude | Bash | shell | git add .light-kit/agent-skill-usage.json .light-kit/agent-skill-usage.md .light-kit/usage.json specs/059-smaller-context-per-call && git commit -q -m "chore(spec): record usage state of 059-smaller-c |
| 2026-12-02T10:59:53Z | claude | Bash | shell | git status --short; git log --oneline -3; git branch --show-current |
