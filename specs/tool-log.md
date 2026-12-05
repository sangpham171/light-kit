# Tool call log

Appended by the light-kit `tool-log` hook after each tool call: one row per call, newest last.
Calls made before a request folder exists stay in `specs/tool-log.md` and move into the request
folder when it is created. Targets are the edited files, or the shell command. Tool output is not
stored. Safe to delete.

| Time | Client | Tool | Kind | Target |
|---|---|---|---|---|
| 2026-12-05T20:30:26Z | claude | Bash | shell | git status --short |
| 2026-12-05T20:30:26Z | claude | Bash | shell | git add '.light-kit/agent-skill-usage.json' '.light-kit/agent-skill-usage.md' '.light-kit/usage.json' 'specs/064-agent-model-effort/agent-skill-usage.json' 'specs/064-agent-model-effort/agent-skill-us |
| 2026-12-05T20:30:26Z | claude | Bash | shell | git status --short; git log --oneline -3 |
| 2026-12-05T20:36:49Z | claude | Bash | shell | ls specs \| tail -5; ls .light-kit/models.json |
| 2026-12-05T20:36:49Z | claude | Bash | shell | ls -a .light-kit; cat kit.config.json 2>/dev/null; ls ~/.light-kit/init/ |
| 2026-12-05T20:36:50Z | claude | Bash | shell | node ~/.light-kit/init/merge.mjs |
| 2026-12-05T20:36:53Z | claude | Read | read | .light-kit/project-profile.md |
| 2026-12-05T20:36:53Z | claude | Bash | shell | git diff --stat .light-kit/hooks.config.json |
| 2026-12-05T20:36:55Z | claude | Bash | shell | git diff .light-kit/hooks.config.json |
| 2026-12-05T20:38:27Z | claude | Bash | shell | git status --short |
| 2026-12-05T20:38:27Z | claude | Bash | shell | git diff --stat |
| 2026-12-05T20:38:27Z | claude | Bash | shell | git add .light-kit/hooks.config.json && git commit -m 'chore(kit): add ruleChecks and tokenUsage hook settings light-init update merged the keys the current kit adds.' |
| 2026-12-05T20:38:28Z | claude | Bash | shell | git add .light-kit/agent-skill-usage.json .light-kit/agent-skill-usage.md && git commit -m 'chore(kit): record agent and skill usage' |
| 2026-12-05T20:38:28Z | claude | Bash | shell | git status --short; git log --oneline -3 |
| 2026-12-05T20:38:51Z | claude | Bash | shell | git status --short |
| 2026-12-05T20:38:51Z | claude | Bash | shell | git add brainstorms/2026-12-05-agent-model-frontmatter.md && git commit -m 'docs(brainstorm): explore agent model frontmatter' |
| 2026-12-05T20:38:51Z | claude | Bash | shell | git status --short; git log --oneline -3 |
| 2026-12-05T20:38:54Z | claude | Bash | shell | git add .light-kit/agent-skill-usage.json .light-kit/agent-skill-usage.md specs/tool-log.md && git commit -m 'chore(kit): record agent, skill and tool-call usage' |
| 2026-12-05T20:38:54Z | claude | Bash | shell | git status --short; git log --oneline -4 |
