# Tool call log

Appended by the light-kit `tool-log` hook after each tool call: one row per call, newest last.
Calls made before a request folder exists stay in `specs/tool-log.md` and move into the request
folder when it is created. Targets are the edited files, or the shell command. Tool output is not
stored. Safe to delete.

| Time | Client | Tool | Kind | Target |
|---|---|---|---|---|
| 2026-12-02T08:32:22Z | claude | Bash | shell | git add -A specs .light-kit && git commit -q -m "docs(spec): conclude request 055-brainstorm-self-questions" |
| 2026-12-02T08:32:23Z | claude | Bash | shell | git status --short; git log --oneline -3 |
| 2026-12-02T08:32:26Z | claude | Bash | shell | git add specs/tool-log.md && git commit -q -m "chore(spec): record tool-call logs" |
| 2026-12-02T08:32:26Z | claude | Bash | shell | git status --short; git log --oneline -1 |
