# Tool call log

Appended by the light-kit `tool-log` hook after each tool call: one row per call, newest last.
Calls made before a request folder exists stay in `specs/tool-log.md` and move into the request
folder when it is created. Targets are the edited files, or the shell command. Tool output is not
stored. Safe to delete.

| Time | Client | Tool | Kind | Target |
|---|---|---|---|---|
| 2026-12-05T10:52:04Z | claude | Bash | shell | sed -i '' 's/^step: conclude$/step: done/; s/^state: in-progress$/state: done/' 'specs/062-skill-usage-channels'/status.md |
| 2026-12-05T10:52:05Z | claude | Bash | shell | git add -A 'specs/062-skill-usage-channels' .light-kit specs/tool-log.md 2>/dev/null; git add -A 'specs/062-skill-usage-channels' .light-kit; git commit -q -m "docs(spec): conclude request 062-skill-u |
