# Tool call log

Appended by the light-kit `tool-log` hook after each tool call: one row per call, newest last.
Calls made before a request folder exists stay in `specs/tool-log.md` and move into the request
folder when it is created. Targets are the edited files, or the shell command. Tool output is not
stored. Safe to delete.

| Time | Client | Tool | Kind | Target |
|---|---|---|---|---|
| 2026-12-05T10:18:25Z | claude | Bash | shell | sed -i '' -e 's/^step: conclude$/step: done/' -e 's/^state: in-progress$/state: done/' specs/061-brainstorm-reuse/status.md |
| 2026-12-05T10:18:25Z | claude | Bash | shell | git add specs/061-brainstorm-reuse/60-conclusion.md specs/061-brainstorm-reuse/status.md && git commit -q -m "docs(spec): conclude request 061-brainstorm-reuse" |
| 2026-12-05T10:18:26Z | claude | Bash | shell | git status --short |
| 2026-12-05T10:18:29Z | claude | Bash | shell | git add .light-kit/agent-skill-usage.json .light-kit/agent-skill-usage.md .light-kit/usage.json specs/060-tdd-implementation/tool-log.md specs/061-brainstorm-reuse/agent-skill-usage.json specs/061-bra |
| 2026-12-05T10:18:29Z | claude | Bash | shell | git log --oneline 01e682a..HEAD |
