# Tool call log

Appended by the light-kit `tool-log` hook after each tool call: one row per call, newest last.
Calls made before a request folder exists stay in `specs/tool-log.md` and move into the request
folder when it is created. Targets are the edited files, or the shell command. Tool output is not
stored. Safe to delete.

| Time | Client | Tool | Kind | Target |
|---|---|---|---|---|
| 2026-12-02T10:10:31Z | claude | Bash | shell | git add 'specs/057-evidence-failure-loop'/60-conclusion.md 'specs/057-evidence-failure-loop'/status.md && git commit -q -m "docs(spec): conclude request 057-evidence-failure-loop" |
| 2026-12-02T10:10:31Z | claude | Bash | shell | git add .light-kit/agent-skill-usage.json .light-kit/agent-skill-usage.md .light-kit/usage.json 'specs/057-evidence-failure-loop' && git commit -q -m "chore(spec): record usage state of 057-evidence-f |
| 2026-12-02T10:10:32Z | claude | Bash | shell | git status --short; git log --oneline -3 |
