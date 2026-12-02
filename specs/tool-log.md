# Tool call log

Appended by the light-kit `tool-log` hook after each tool call: one row per call, newest last.
Calls made before a request folder exists stay in `specs/tool-log.md` and move into the request
folder when it is created. Targets are the edited files, or the shell command. Tool output is not
stored. Safe to delete.

| Time | Client | Tool | Kind | Target |
|---|---|---|---|---|
| 2026-12-02T09:09:55Z | claude | Bash | shell | node -e "const fs=require('fs');const p='specs/056-verification-evidence/status.md';fs.writeFileSync(p,fs.readFileSync(p,'utf8').replace('step: conclude','step: done').replace('state: in-progress','st |
| 2026-12-02T09:09:55Z | claude | Bash | shell | git add specs/056-verification-evidence/60-conclusion.md specs/056-verification-evidence/status.md |
| 2026-12-02T09:09:55Z | claude | Bash | shell | git commit -m 'docs(spec): conclude request 056-verification-evidence' |
| 2026-12-02T09:09:56Z | claude | Bash | shell | git status --short |
