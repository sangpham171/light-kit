---
step: 50-implementation
runs:
  - agent: light-developer
    part: tasks 1–4, tech debt
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 12 input · 628,990 cache read · 26,726 cache write · 17,967 output · 673,695 total
  time: 3m 8s
---

# Implementation

| # | Task | Result | Commit |
|---|---|---|---|
| 1–3 | Rules lib, `check-rules.mjs` runner, `rule-checks` hook, config defaults, tests | `node --test tests/rule-checks.test.mjs` 10/10; `npm test` 269/269 | see below |

## Decisions
- Hook runs the runner in a child process (`process.execPath`, timeout `ruleChecks.timeoutSec`), so a hanging or crashing project check cannot stall or break the hook; exit codes other than 0/1 are reported as "could not run" and block like a failure (the loop cap still releases).
- Loop cap counter lives in `os.tmpdir()/light-kit-rule-checks/<hash(root, session)>.json`, not in the project: nothing to commit (R-004) and nothing left behind in the repo. A stop without `stop_hook_active` starts a new chain.
- The checks dir and the installed hooks are never checked: a check file quotes the pattern it looks for.
- Post-edit reports use `--skip-missing` so ordinary edits are not nagged about missing check files; the reminder fires when `rules.md` itself is written and the stop enforces it.
- The runner has no exports, so it needs no entry-point guard (R-007 not applicable).
