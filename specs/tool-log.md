# Tool call log

Appended by the light-kit `tool-log` hook after each tool call: one row per call, newest last.
Calls made before a request folder exists stay in `specs/tool-log.md` and move into the request
folder when it is created. Targets are the edited files, or the shell command. Tool output is not
stored. Safe to delete.

| Time | Client | Tool | Kind | Target |
|---|---|---|---|---|
| 2026-12-02T07:56:07Z | claude | Bash | shell | git add .light-kit/rules.md 'specs/054-confirmed-rule-lint' |
| 2026-12-02T07:56:07Z | claude | Bash | shell | git commit -q -m 'docs(spec): conclude request 054-confirmed-rule-lint' |
| 2026-12-02T07:56:07Z | claude | Bash | shell | git status --short \| grep -v "agent-skill-usage" ; git log --oneline d2f0c1b..HEAD |
| 2026-12-02T07:56:11Z | claude | Bash | shell | git status --short -- specs/054-confirmed-rule-lint .light-kit/usage.json specs/tool-log.md; git diff --stat -- specs/tool-log.md |
| 2026-12-02T07:56:14Z | claude | Bash | shell | git add .light-kit/usage.json specs/tool-log.md && git commit -q -m 'chore(spec): record usage state for request 054-confirmed-rule-lint' |
| 2026-12-02T07:56:15Z | claude | Bash | shell | git log --oneline -1; git status --short \| grep -v agent-skill-usage \| head |
