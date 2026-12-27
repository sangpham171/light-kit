# Tool call log

Appended by the light-kit `tool-log` hook after each tool call: one row per call, newest last.
Calls made before a request folder exists stay in `specs/tool-log.md` and move into the request
folder when it is created. Targets are the edited files, or the shell command. Tool output is not
stored. Safe to delete.

| Time | Client | Tool | Kind | Target |
|---|---|---|---|---|
| 2026-11-09T12:49:20Z | claude | Read | read | specs/017-usage-in-header/60-conclusion.md |
| 2026-12-27T12:50:53Z | claude | Read | read | specs/017-usage-in-header/status.md |
