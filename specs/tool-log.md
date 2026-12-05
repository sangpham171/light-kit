# Tool call log

Appended by the light-kit `tool-log` hook after each tool call: one row per call, newest last.
Calls made before a request folder exists stay in `specs/tool-log.md` and move into the request
folder when it is created. Targets are the edited files, or the shell command. Tool output is not
stored. Safe to delete.

| Time | Client | Tool | Kind | Target |
|---|---|---|---|---|
| 2026-12-05T21:38:04Z | claude | Write | write | brainstorms/2026-12-05-runs-model-thinking.md |
| 2026-12-05T21:45:41Z | claude | Bash | shell | mkdir -p '/private/tmp/claude-501/s/861679938850/scratchpad/hooktest'/work |
| 2026-12-05T21:45:41Z | claude | Write | write | /private/tmp/claude-501/s/861679938850/scratchpad/hooktest/probe.mjs |
| 2026-12-05T21:45:41Z | claude | Write | write | /private/tmp/claude-501/s/861679938850/scratchpad/hooktest/settings.json |
| 2026-12-05T21:45:55Z | claude | Bash | shell | cd '/private/tmp/claude-501/s/861679938850/scratchpad/hooktest/work' && claude -p --settings '/private/tmp/claude-501/s/861679938850/scratchpad/hooktest'/settings.json --model haiku --allowedTools "Wr |
| 2026-12-05T21:45:55Z | claude | Bash | shell | cat '/private/tmp/claude-501/s/861679938850/scratchpad/hooktest'/log.jsonl |
| 2026-12-05T21:46:02Z | claude | Bash | shell | ls -R '/Users/light/.claude/projects/-private-tmp-claude-501-s-861679938850-scratchpad-hooktest-work/816d80d5-c5e9-4087-9c08-88be294a0d88'; cat '/Users/light/.claude/projects/-private-tmp-claude-501-s |
| 2026-12-05T21:46:13Z | claude | Read | read | brainstorms/2026-12-05-runs-model-thinking.md |
| 2026-12-05T21:46:13Z | claude | Write | write | brainstorms/2026-12-05-runs-model-thinking.md |
| 2026-12-05T21:46:13Z | claude | Bash | shell | git -C /Users/light/Documents/code/light-kit status --short |
