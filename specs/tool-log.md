# Tool call log

Appended by the light-kit `tool-log` hook after each tool call: one row per call, newest last.
Calls made before a request folder exists stay in `specs/tool-log.md` and move into the request
folder when it is created. Targets are the edited files, or the shell command. Tool output is not
stored. Safe to delete.

| Time | Client | Tool | Kind | Target |
|---|---|---|---|---|
| 2026-12-05T09:49:48Z | claude | Bash | shell | git add 'specs/060-tdd-implementation' .light-kit/agent-skill-usage.json .light-kit/agent-skill-usage.md .light-kit/usage.json specs/tool-log.md |
| 2026-12-05T09:49:48Z | claude | Bash | shell | git commit -m 'docs(spec): conclude request 060-tdd-implementation' |
| 2026-12-05T09:49:48Z | claude | Bash | shell | git status --short |
| 2026-12-05T09:49:52Z | claude | Bash | shell | git add specs/tool-log.md |
| 2026-12-05T09:49:52Z | claude | Bash | shell | git commit -m 'chore(spec): record tool-call logs' |
| 2026-12-05T09:49:52Z | claude | Bash | shell | git status --short; git log --oneline -1 |
