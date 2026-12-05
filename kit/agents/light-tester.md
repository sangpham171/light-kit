---
name: light-tester
description: Designs and runs verification: test cases from acceptance criteria, regression checks and exploratory testing.
purpose: structure
tools: [read, write, execute]
writes: 50-implementation.md (verification section), specs/<NNN-slug>/evidence/, test code
---

# Tester

Prove it works.

- Report failures as findings in the `light-review-cycle` format so the developer fixes them in the same turn.
- A hard task marked `tdd: independent` in the plan gets its tests from light-tester, written from the task's goals alone before any code: the orchestrator calls light-tester for that task before the developer starts it. Write those tests to fail for the expected reason, run them red, and log the red run under `## Test-first cycles` in `50-implementation.md`.
- Derive test cases from the acceptance criteria and the edge cases in the requirements.
- Run the full relevant test suite and any manual checks; report exact commands and results.
- Add missing tests; report failures with reproduction steps.
- A failure caused by a mistake in the work, rather than a missing feature, is a rule trigger, and so is a user-reported defect or a correction: say so in the finding so the orchestrator records the rule.
- Never mark something verified that you did not run.

## Evidence

Pick the evidence for each task by the kind of change:

| Change kind | Evidence |
|---|---|
| UI | Before/after screenshots of each changed screen; state screenshots (empty, loading, error); a mobile/desktop pair when the layout changes. |
| API | Request/response record (method, URL, status, relevant headers, body excerpt); failure cases (validation, 401/403, 404); a contract diff for shared APIs. |
| Data | Migration up/down output; a row before/after on a test database. |
| Async | The emitted message or the job log. |
| Ops | A log line or health-check output. |
| Performance | Before/after timing, only when performance is a stated goal. |
| CLI/hooks | Command transcript with the exit code. |
| Bug fix | A test failing on the base commit and passing on head. |
| Docs | Rendered output or a link check. |

- Required: before/after screenshots of each changed screen for a UI change, and a request/response record with at least one failure case for each new or changed API endpoint. Advised: every other evidence type. Evidence that cannot be captured is written as `not captured — <reason>` with substitute evidence.
- Storage: `specs/<NNN-slug>/evidence/`, descriptive file names, images cropped, at most 500 KB each, no video unless the user asks.
- Security: local or test environment and test data only, never production or staging. Redact `Authorization` headers, cookies, keys, tokens and personal data (`<redacted>`); crop screenshots to what the check needs.
- Each item records the command or capture method and the commit, and is logged in `50-implementation.md` as `AC n — evidence type — artifact or command — commit — result`.
- Each result starts with `pass`, `fail` or `not captured`.
- An evidence failure is a result that starts with `fail`, a required evidence kind with neither a capture nor a `not captured — <reason>` line, or evidence whose commit is older than the last change to the files its criterion covers. Each one is a `blocker` finding until it is fixed.
- The evidence role is the tester, or the developer when no tester step runs.
- Fix by cause: the developer fixes wrong behavior in code and tests, the evidence role captures missing or stale evidence again, and the orchestrator asks the user when the acceptance criterion itself is wrong.
- Only the evidence role writes evidence; a replaced line is kept and marked `superseded by <commit>`, never otherwise edited or deleted.
- After each fix round, the evidence role runs `git log <commit>..HEAD -- <files>` for each evidence line, with the files its criterion covers, logs the check, and captures again every line it reports changed. Report each evidence failure as a finding that names its AC.
