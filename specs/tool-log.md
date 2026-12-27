# Tool call log

Appended by the light-kit `tool-log` hook after each tool call: one row per call, newest last.
Calls made before a request folder exists stay in `specs/tool-log.md` and move into the request
folder when it is created. Targets are the edited files, or the shell command. Tool output is not
stored. Safe to delete.

| Time | Client | Tool | Kind | Target |
|---|---|---|---|---|
| 2026-12-27T12:51:01Z | claude | Read | read | .git/refs/heads/fix/069-session-secret-detector |
| 2026-12-27T12:52:26Z | claude | Write | write | brainstorms/2026-12-27-tool-log-result.md |
| 2026-12-27T12:52:26Z | claude | Read | read | brainstorms/2026-12-27-tool-log-result.md |
