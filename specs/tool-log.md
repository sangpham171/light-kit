# Tool call log

Appended by the light-kit `tool-log` hook after each tool call: one row per call, newest last.
Calls made before a request folder exists stay in `specs/tool-log.md` and move into the request
folder when it is created. Targets are the edited files, or the shell command. Tool output is not
stored. Safe to delete.

| Time | Client | Tool | Kind | Target |
|---|---|---|---|---|
| 2026-12-07T07:55:26Z | claude | Read | read | docs/model-routing.md |
| 2026-12-07T07:55:40Z | claude | Read | read | brainstorms/2026-12-02-token-consumption.md |
| 2026-12-07T07:55:41Z | claude | Read | read | docs/usage.md |
| 2026-12-07T07:55:41Z | claude | Read | read | brainstorms/2026-12-05-agent-model-frontmatter.md |
| 2026-12-07T07:55:47Z | claude | Read | read | kit/workflows/standard.md |
| 2026-12-07T07:56:19Z | claude | Read | read | docs/usage.md |
| 2026-12-07T07:57:13Z | claude | Read | read | .git/HEAD |
| 2026-12-07T07:57:14Z | claude | Read | read | brainstorms/2026-12-06-brainstorm-header.md |
| 2026-12-07T07:57:17Z | claude | Read | read | .git/refs/heads/feat/067-brainstorm-header |
| 2026-12-07T07:58:15Z | claude | Write | write | brainstorms/2026-12-07-cheap-reader-model.md |
| 2026-12-07T07:58:25Z | claude | Skill | other | - |
