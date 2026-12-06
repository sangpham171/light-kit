# Tool call log

Appended by the light-kit `tool-log` hook after each tool call: one row per call, newest last.
Calls made before a request folder exists stay in `specs/tool-log.md` and move into the request
folder when it is created. Targets are the edited files, or the shell command. Tool output is not
stored. Safe to delete.

| Time | Client | Tool | Kind | Target |
|---|---|---|---|---|
| 2026-12-06T02:11:46Z | claude | Bash | shell | sed -i '' 's/^step: conclude$/step: done/; s/^state: in-progress$/state: done/' '/Users/light/Documents/code/light-kit/specs/066-runs-model-effort'/status.md |
