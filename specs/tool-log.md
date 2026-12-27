# Tool call log

Appended by the light-kit `tool-log` hook after each tool call: one row per call, newest last.
Calls made before a request folder exists stay in `specs/tool-log.md` and move into the request
folder when it is created. Targets are the edited files, or the shell command. Tool output is not
stored. Safe to delete.

| Time | Client | Tool | Kind | Target |
|---|---|---|---|---|
| 2026-12-27T10:59:21Z | claude | Bash | shell | node --test tests/rule-checks.test.mjs 2>&1 \| grep -E "^# (pass\|fail)"; node ~/.light-kit/hooks/check-rules.mjs 2>&1 \| tail -5 |
| 2026-12-27T10:59:22Z | claude | Bash | shell | git add .light-kit/rules.md && git commit -qm 'chore(rules): record findings of 068-session-or-subagent' && git log --oneline -1 |
