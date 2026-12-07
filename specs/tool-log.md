# Tool call log

Appended by the light-kit `tool-log` hook after each tool call: one row per call, newest last.
Calls made before a request folder exists stay in `specs/tool-log.md` and move into the request
folder when it is created. Targets are the edited files, or the shell command. Tool output is not
stored. Safe to delete.

| Time | Client | Tool | Kind | Target |
|---|---|---|---|---|
| 2026-12-06T08:47:39Z | claude | Bash | shell | git status --short; git log --oneline -3 |
| 2026-12-07T07:39:03Z | claude | Bash | shell | rg -n "models\.json" --glob '!specs/**' -g '!*.log' . \| head -60 |
| 2026-12-07T07:39:03Z | claude | Bash | shell | git diff .light-kit/models.json \| head -40; ls ~/.light-kit 2>/dev/null |
| 2026-12-07T07:39:06Z | claude | Bash | shell | sed -n 1,80p docs/model-routing.md |
| 2026-12-07T07:39:06Z | claude | Bash | shell | rg -n "models\.json\|userModels\|homedir\|nearest" scripts bin lib src 2>/dev/null \| grep -i model \| head -30 |
