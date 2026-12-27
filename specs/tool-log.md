# Tool call log

Appended by the light-kit `tool-log` hook after each tool call: one row per call, newest last.
Calls made before a request folder exists stay in `specs/tool-log.md` and move into the request
folder when it is created. Targets are the edited files, or the shell command. Tool output is not
stored. Safe to delete.

| Time | Client | Tool | Kind | Target |
|---|---|---|---|---|
| 2026-12-27T13:27:51Z | claude | Bash | shell | git add 'specs/070-tool-log-result/60-conclusion.md' 'specs/070-tool-log-result/status.md' 'specs/070-tool-log-result/40-plan.md' 'specs/070-tool-log-result/50-implementation.md' |
| 2026-12-27T13:27:51Z | claude | Bash | shell | git commit -q -m 'docs(spec): conclude request 070-tool-log-result' -m 'Results, failed calls and blocked calls are in the tool log.' && git log --oneline -1 |
| 2026-12-27T13:27:51Z | claude | Bash | shell | git add '.light-kit/agent-skill-usage.json' '.light-kit/agent-skill-usage.md' '.light-kit/usage.json' 'specs/070-tool-log-result/agent-skill-usage.json' 'specs/070-tool-log-result/agent-skill-usage.md |
| 2026-12-27T13:27:52Z | claude | Bash | shell | git commit -q -m 'chore(kit): record agent and skill usage of request 070' -m 'State the hooks wrote during the request.' && git log --oneline -1 |
| 2026-12-27T13:27:52Z | claude | Bash | shell | node kit/hooks/rules-index.mjs \| grep -E "R-0(06\|09\|12\|30\|31)" \| cut -c1-60 |
| 2026-12-27T13:27:52Z | claude | Bash | shell | git status --short; git log --oneline 'fce55849b2ee9b879a863a0d95d2389b181179aa'..HEAD |
| 2026-12-27T13:27:52Z | claude | Bash | shell | head -50 'specs/070-tool-log-result/50-implementation.md'; head -30 'specs/070-tool-log-result/60-conclusion.md' |
| 2026-12-27T13:27:52Z | claude | Bash | shell | git show --stat 'c87fd8d' \| tail -5 |
