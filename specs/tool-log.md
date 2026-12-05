# Tool call log

Appended by the light-kit `tool-log` hook after each tool call: one row per call, newest last.
Calls made before a request folder exists stay in `specs/tool-log.md` and move into the request
folder when it is created. Targets are the edited files, or the shell command. Tool output is not
stored. Safe to delete.

| Time | Client | Tool | Kind | Target |
|---|---|---|---|---|
| 2026-12-05T19:28:47Z | claude | Bash | shell | git add 'specs/063-tester-model-test'/50-implementation.md 'specs/063-tester-model-test'/60-conclusion.md && git commit -m "docs(spec): conclude request 063-tester-model-test" -q |
| 2026-12-05T19:28:47Z | claude | Bash | shell | git log --oneline -4 |
| 2026-12-05T19:30:55Z | claude | Bash | shell | git branch --show-current; git status --short; git diff --stat |
