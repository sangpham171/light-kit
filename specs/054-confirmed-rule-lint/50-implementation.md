---
step: 50-implementation
runs:
  - agent: light-developer
    part: tasks 1–4, tech debt
    model: claude-opus-5-5
    thinking: unknown
    level: medium
  - agent: light-reviewer
    part: review round 1 findings F-1.1–F-1.14
    model: claude-opus-5-5
    thinking: unknown
    level: medium
  - agent: light-developer
    part: review fixes
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 36 input · 2,222,871 cache read · 61,355 cache write · 39,010 output · 2,323,272 total
  time: 11m 7s
---

# Implementation

| # | Task | Result | Commit |
|---|---|---|---|
| 4 | Skill, rules template and this repo's `rules.md` process text, core instruction, review checklist, hooks-config skill, hooks README, `docs/safety-hooks.md`, kit test assertions | `npm test` 269/269 | see below |
| fix | Review round 1: F-1.1–F-1.14 | `node --test tests/rule-checks.test.mjs` 18/18; `npm test` see conclusion | see below |
| 1–3 | Rules lib, `check-rules.mjs` runner, `rule-checks` hook, config defaults, tests | `node --test tests/rule-checks.test.mjs` 10/10; `npm test` 269/269 | see below |

## Decisions
- Hook runs the runner in a child process (`process.execPath`, timeout `ruleChecks.timeoutSec`), so a hanging or crashing project check cannot stall or break the hook; exit codes other than 0/1 are reported as "could not run" and block like a failure (the loop cap still releases).
- Loop cap counter lives in `os.tmpdir()/light-kit-rule-checks/<hash(root, session)>.json`, not in the project: nothing to commit (R-004) and nothing left behind in the repo. A stop without `stop_hook_active` starts a new chain.
- The checks dir and the installed hooks are never checked: a check file quotes the pattern it looks for.
- Post-edit reports use `--skip-missing` so ordinary edits are not nagged about missing check files; the reminder fires when `rules.md` itself is written and the stop enforces it.
- The runner has no exports, so it needs no entry-point guard (R-007 not applicable).

## Technical debt
| Item | Status |
|---|---|
| Counter files in `os.tmpdir()/light-kit-rule-checks/` (a few bytes per project and session) are never deleted | Deferred: the OS clears its temp folder; deleting needs a session-end event not every client sends. |
| Outside a git repository the stop enforces only missing check files; changed files cannot be known | Resolved as documented behaviour: the CLI says so and accepts files or `--all` (tested). |
| `base_commit` that is not a commit falls back to uncommitted changes | Resolved: the report says so (tested). |
| A branch that merged its base branch after `base_commit` sees the merged changes as its own | Deferred: rare; `--all`-style noise only, never a missed violation. |
| Copilot has no stop hook, so only the post-edit report applies there | Deferred: client limitation, documented in the hooks README (client support). |
| The hook's 40 s budget can be shared with `verify-on-stop` (300 s default, pre-existing) inside the client's 60 s limit | Pre-existing for verify-on-stop; rule checks keep their own budget below the limit. |

## Review round 1 (light-reviewer)
| Finding | Fix |
|---|---|
| F-1.1 runner crash read as a pass | Hook reports exit 1 only with a report on stdout; anything else is "could not run" with stderr; CLI catches errors and unhandled rejections (exit 2) and uses `process.exitCode`. Test: crashing check. |
| F-1.2 timeout equals client hook limit | Default `timeoutSec` 20 and a 40 s budget per hook run across projects. Test: hanging check. |
| F-1.3 Cursor follow-up on aborted runs | Stop ignored when `status` is set and not `completed`. Tests: Cursor aborted/completed, Codex block. |
| F-1.4 CLI read only the project layer (R-010) | CLI uses `locate(installRootOf(…), root).layers`, as the hook. Tests: workspace root off, user-level home off. |
| F-1.5 quoted git paths | `-z` on every git listing. Test: `src/café x.js`. |
| F-1.6 untouched workspace projects blocked | Only the session's project and projects with changes. Test: workspace. |
| F-1.7 assertion could not fail (R-009) | Asserts the exact list `R-004 need`. |
| F-1.8 missing coverage | Tests added for workspace, Cursor/Codex, timeout, crash, no repo, bad base, user level; `loop_count` maps to the same `stopActive` as `stop_hook_active` (normalize, already covered by verify-on-stop tests). |
| F-1.9 no debt section | Added above. |
| F-1.10 warn mode counted and said "block" | Warn reports only. Test added. |
| F-1.11 silent base fallback | Note in the report (tested); merge-base not used: it equals the base when the base is an ancestor. |
| F-1.12 dropped file arguments | Reported; exit 2 when none remains (tested). |
| F-1.13 `process.exit` truncation | `process.exitCode`. |
| F-1.14 project code runs automatically | Documented in the hooks README and `docs/safety-hooks.md`; same trust model as `quality.lint`/`verify.command`. Security reviewer not added: no new trust boundary beyond those. |
