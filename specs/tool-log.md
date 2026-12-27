# Tool call log

Appended by the light-kit `tool-log` hook after each tool call: one row per call, newest last.
Calls made before a request folder exists stay in `specs/tool-log.md` and move into the request
folder when it is created. Targets are the edited files, or the shell command. Tool output is not
stored. Safe to delete.

| Time | Client | Tool | Kind | Target |
|---|---|---|---|---|
| 2026-12-27T11:51:47Z | claude | Bash | shell | git status --short |
| 2026-12-27T11:51:47Z | claude | Bash | shell | git add 'specs/069-session-secret-detector/60-conclusion.md' 'specs/069-session-secret-detector/50-implementation.md' 'specs/069-session-secret-detector/status.md' |
| 2026-12-27T11:51:47Z | claude | Bash | shell | git commit -m 'docs(spec): conclude request 069-session-secret-detector' |
| 2026-12-27T11:51:47Z | claude | Bash | shell | git rev-parse --short HEAD |
