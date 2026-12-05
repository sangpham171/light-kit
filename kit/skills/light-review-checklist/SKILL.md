---
name: light-review-checklist
description: Checklist for reviewing an implementation against its spec and plan.
purpose: compensation
---

# Review checklist

1. **Spec fit** — every requirement and acceptance criterion in `10-understanding.md` / `40-plan.md` is met; nothing extra was added.
2. **Correctness** — edge cases, error paths, concurrency and data handling.
3. **Tests** — new behaviour is covered; tests fail without the change; the suite passes. With `TDD` on: every goal of a task not marked `tdd: n/a` has a red line, every goal has a passing goal check, no code exists that no goal requires, and no test changed after its red run without a logged goal change.
4. **Conventions** — matches the project profile and surrounding code.
5. **Security** — input validation, authn/authz, secrets, dependency risk.
6. **Maintainability** — naming, duplication, unnecessary complexity, docs updated.
7. **Plan fidelity** — deviations are recorded in `50-implementation.md`.
8. **Technical debt** — the developer's Technical debt section is complete and honest: nothing introduced by the change is left open without a reason.
9. **Project rules** — every applicable `confirmed` rule in `.light-kit/rules.md` was followed, and a rule promoted in this request has a check file in `.light-kit/rule-checks/` that detects the general failure mode (or a credible `manual` reason); report each violation so the orchestrator can record it. A review is one trigger, not the only one: a user-reported bug or regression, a failed test, build, lint or manual check, a tester or security finding, and a user correction all record a rule too; say so in the finding when one applies.
10. **Verification evidence** — every acceptance criterion has a latest evidence line (not marked `superseded by`) that starts with `pass`, or a `not captured — <reason>` line you accept (the user accepts it for a required evidence kind), and the re-capture check after the last fix round is logged. An evidence failure is a result that starts with `fail`, a required evidence kind with neither a capture nor a `not captured — <reason>` line, or evidence whose commit is older than the last change to the files its criterion covers. Each one is a `blocker` finding until it is fixed. Staleness comes from the logged re-capture check; never `approve` while an evidence failure is open.

Report findings as `blocker`, `should-fix` or `nit`, each with file and line and a suggested fix. End with a verdict: approve or changes requested.
