---
step: 10-understanding
runs:
  - agent: light-orchestrator
    part: restatement, triage and routing
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
  time: 0s
---

# Understanding

Brainstorm: skipped — precise request; the stop-blocking and per-file lint patterns already exist (`verify-on-stop`, `post-edit-quality`).

## Restatement
When a rule in `.light-kit/rules.md` reaches `confirmed`, the agent must turn it into an executable check. A hook runs those checks on the work of the task and, when one fails, refuses to let the agent finish until the violation is fixed.

## Prior requests
- 037-project-rules, 039-rules-promotion-threshold, 043/045 rule triggers, 047-generic-rules: rules are prose, enforced only by agents reading them. Reused: table format, threshold, "never rewrite a confirmed rule".
- verify-on-stop (hooks): blocks the stop event once; reused the stop-block response path in `run.mjs`/`emit.mjs`.
- No earlier request contradicts mechanical enforcement.

## Decisions (decide, don't ask)
| Decision | Why | Rejected |
|---|---|---|
| One check file per confirmed rule: `.light-kit/rule-checks/R-NNN.mjs` (Node ESM, `files` globs + `check({path, text})` → problems) | Hooks already need Node 18, so it works for any project stack; one file per rule is easy to trace back. | Plugging into each stack's linter (ESLint, Ruff…): needs per-stack generators and dependencies. |
| A rule that no file content can reveal gets a check file exporting `manual = '<reason>'` | Keeps "every confirmed rule has a check file" mechanically verifiable; the reason is visible to reviewers. | Silently skipping such rules. |
| Checks run on the request's changes (since `base_commit` of the active request, plus uncommitted and untracked files), not the whole repo | Blocks on what this task touched; old code is not forced into the task. `--all` exists for a full sweep. | Whole-repo scan on each stop. |
| New hook `rule-checks`, default `block`: on stop it blocks while a check fails or a confirmed rule has no check file; after an edit it reports problems in the edited file; after `rules.md` is written it reminds which confirmed rules lack a check | Matches "block and force the agent to fix it before finishing". | Warn-only. |
| Loop guard: at most `ruleChecks.maxStopBlocks` (default 3) consecutive blocked stops per session, then release and tell the agent to report the open violations to the user | Blocking forever would brick a session when a fix needs the user. | One retry like verify-on-stop (too weak for "force"). |
| Runner is a CLI, `.light-kit/hooks/check-rules.mjs`, also run by the hook in a child process with a timeout | Agents, CI and the hook share one entry point; a hanging check cannot stall the hook. | In-process dynamic import. |

## Assumptions
- Rules stay prose in `rules.md`; the check implements it, it never rewrites it.
- This repository has no confirmed rule today, so no check file is written here.

## Rules applied
- R-005 general wording; R-007 real paths for file comparisons; R-009 each test assertion has a violating fixture; R-010 the CLI honours the same `off` switch as the hook; R-002 malformed rules table or check file never crashes the hook.

## Requirements
1. `light-rules` skill, rules template and core instruction: on promotion, write and verify the rule's check file in the same task.
2. `check-rules.mjs` CLI: lists confirmed rules, loads checks, runs them on changed files (or given files, or `--all`), reports `R-NNN path:line message` and missing check files; exit 1 on any problem; honours `hooks.rule-checks: off`.
3. `rule-checks` hook as decided above; config keys `ruleChecks.timeoutSec` and `ruleChecks.maxStopBlocks`.
4. Docs: hooks README, docs/safety-hooks.md, hooks-config skill if it lists keys.
5. Tests for runner and hook.

## Acceptance criteria
1. A confirmed rule with no check file blocks the stop event, naming the missing file.
2. A check that flags a changed file blocks stop with `R-NNN path:line message`; fixing the file lets stop pass.
3. A violation only in an unchanged, committed-before-base file does not block; `--all` reports it.
4. A pending rule's check file is not run.
5. A `manual` check file satisfies the requirement and is not run.
6. Blocks stop at most `maxStopBlocks` times in a row, then releases.
7. `hooks.rule-checks: off` silences the hook and the CLI.
8. A check that throws is reported as a problem of that rule, not a hook crash.
9. `npm test` passes.

## In scope / Out of scope
- In: kit hook, CLI, skill/template/instruction/docs, tests.
- Out: generating checks automatically from rule prose; stack-specific linter plugins; Copilot (no stop hook — post-edit reports still apply).

## Triage
Scores: scope 2, ambiguity 1, risk 1, novelty 1, impact 1 (total 6)
Workflow: standard
Why: new hook plus runner, skill and docs across components, following existing hook patterns; backward compatible except that projects with confirmed rules are now asked for check files.

## Routing
- understand: medium — some ambiguity in what a "lint rule" is
- discover: easy — hook patterns already read
- plan: medium — several components
- implement: medium — follows verify-on-stop / post-edit-quality patterns
- verify-and-review: medium — hook behaviour, loop safety
- fix: medium
- rules: easy
- conclude: easy

## Agent plan
- understand: light-orchestrator
- discover: light-tech-lead — folded into this session; short `20-discovery.md`
- plan: light-tech-lead
- implement: light-developer
- verify-and-review: light-tester, light-reviewer
- fix: light-developer
- rules: light-orchestrator
- conclude: light-tech-writer
