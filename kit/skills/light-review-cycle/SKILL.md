---
name: light-review-cycle
description: The review and fix loop between reviewer and developer: finding format, what the developer must fix, how many turns to run, when to stop, and what to escalate.
purpose: structure
---

# Review cycle

## Turns
A **turn** is one review followed by the developer's fixes. The number of turns is **Review turns** in `.light-kit/project-profile.md` (default **1**; an integer of 1 or more), unless the user gave `--review-turns N` for this request. Record it as `review_turns` in `status.md` and the current round as `review_round`.

- Turn 1: reviewer (with tester and security-reviewer when the workflow has them) reviews; the developer fixes.
- Turn 2 and later: the reviewer reviews **the fixes** (verifying earlier findings and catching regressions); the developer fixes again.
- **Stop early** when a review has no blocker and no should-fix finding (verdict `approve`).
- After each fix round, the evidence role runs `git log <commit>..HEAD -- <files>` for each evidence line, with the files its criterion covers, logs the check, and captures again every line it reports changed.
- After the last turn, no further review is requested. The tester's verification still has to pass.

## Scope
Every reviewing agent works on what this request changed: `git diff <base_commit>..HEAD` on `work_branch` (see `light-request-branch`; with a `repos` map in `status.md`, each repository's range). Say so if the current branch is not `work_branch`.

## Findings (reviewer, security-reviewer, tester)
Write each round under `## Review rounds` in `50-implementation.md`, as `### Round n of N`, one line per finding:
```
- F-<round>.<n> [blocker|should-fix|nit] <path:line> — <problem> — suggested fix: <…> — status: open
```
A reviewing agent without write tools returns its round in this format, and the main session writes it there unchanged. End the round with `Verdict: approve` or `Verdict: changes requested`. In rounds after the first, first mark each earlier finding `confirmed fixed` or `still open`, and only then add new ones. Never edit code.

An evidence failure is a result that starts with `fail`, a required evidence kind with neither a capture nor a `not captured — <reason>` line, or evidence whose commit is older than the last change to the files its criterion covers. Each one is a `blocker` finding until it is fixed. A review with an open evidence failure ends `Verdict: changes requested`.

## Fixes (developer)
- Every **blocker** and **should-fix** must be fixed. **Nits**: fix them when trivial; otherwise decline with a reason.
- With `TDD` on, a finding about behaviour is fixed test-first: first a test that fails because of the finding, then the fix.
- One commit per finding or per coherent group (see the `light-commit` skill), then set `status: fixed (<short hash>)`. Rerun the affected verification.
- A finding may be `declined (<reason>)` only when it is wrong or contradicts the spec, and `deferred (<reason>)` only when fixing it exceeds this request. Both need the reviewer's agreement in the next round, or the user's if there is no next round.
- Run the `light-tech-debt` check again if fixes added code.
- The evidence role is the tester, or the developer when no tester step runs.
- Fix by cause: the developer fixes wrong behavior in code and tests, the evidence role captures missing or stale evidence again, and the orchestrator asks the user when the acceptance criterion itself is wrong.
- Only the evidence role writes evidence; a replaced line is kept and marked `superseded by <commit>`, never otherwise edited or deleted.

## Escalate
If turns are used up and a blocker or should-fix is still `open`, `declined` or `deferred`, do not call the work done. List those findings in `60-conclusion.md`, tell the user plainly, and let them decide: another turn, accept, or follow-up request.

A request is never set to `state: done` while an evidence failure is open: set `state: waiting-for-user` and list the failures under `Blockers / pending questions` in `status.md` and under **Deferred technical debt and open findings** in `60-conclusion.md`. A failure the user accepts is marked `accepted by the user <date>` and is no longer open.
