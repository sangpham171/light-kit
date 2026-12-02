---
step: 60-conclusion
runs:
  - agent: light-tech-writer
    model: claude-opus-5-5
    thinking: medium
    level: easy
usage:
  - step: 00-request
    tokens: 22 input · 719,345 cache read · 78,805 cache write · 20,328 output · 818,500 total
    time: 18m 48s
  - step: 10-understanding
    tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
    time: 0s
  - step: 20-discovery
    tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
    time: 0s
  - step: 40-plan
    tokens: 2 input · 90,328 cache read · 7,550 cache write · 964 output · 98,844 total
    time: 2m 9s
  - step: 50-implementation
    tokens: 14 input · 746,992 cache read · 19,872 cache write · 6,913 output · 773,791 total
    time: 7m 16s
  - step: 60-conclusion
    tokens: 12 input · 729,362 cache read · 11,563 cache write · 3,034 output · 743,971 total
    time: 2m 50s
  - step: total
    tokens: 50 input · 2,286,027 cache read · 117,790 cache write · 31,239 output · 2,435,106 total
    time: 31m 5s
---

# Conclusion

## Summary
- A request whose verification evidence shows a problem is no longer finished. A failing result, a missing required capture, or a capture older than the last change it covers is now a `blocker` review finding, and the reviewer cannot approve while one is open.
- The cause decides who fixes it: the developer fixes wrong behavior, the evidence role (the tester, or the developer when no tester step runs) captures missing or stale evidence again, and the user is asked when the acceptance criterion itself is wrong.
- Evidence stays honest: only the evidence role writes it; a replaced line is kept and marked `superseded by <commit>`, never otherwise edited or deleted.
- Every evidence result now starts with `pass`, `fail` or `not captured`, so failures are visible at a glance. The conclusion uses the latest line per criterion that is not superseded, and copies a `fail` row as is.
- After each fix round the orchestrator calls the evidence role to capture again what the fixes changed.
- A request with an open evidence failure is never marked done: it waits for the user, with the failures listed as blockers in `status.md` and as open findings in the conclusion. The user can close one by accepting it.
- Text-only change to agents, skills, templates and `docs/usage.md`, with tests; no hook or workflow change.

## Decisions
| Decision | Why | Rejected |
|---|---|---|
| Evidence failures are review findings (Option 1, chosen by the user) | Reuses the review-and-fix loop and its turns; no new mechanism | Separate workflow step (Option 2), stop hook (Option 3, deferred), reviewer re-running commands (Option 4) |
| Fix by cause: developer, evidence role, or user | Each role fixes only what it can produce (R-013) | One role fixes everything |
| An evidence role, the developer when no tester runs (review F-1.1) | The direct workflow and folded testers had nobody allowed to write evidence | Tester as the only writer |
| The evidence role records staleness; the reviewer checks the logged re-capture (F-1.2) | The reviewer has no shell to judge staleness | Reviewer judges staleness |
| Reuse the `waiting-for-user` state for open failures | Already in the status template; hooks treat any non-`done` state as active, so no hook change | New `blocked` state |
| Result column starts with `pass`, `fail` or `not captured` | Failures detectable by reading; a mutation check that "failed as expected" is a `pass` | Free text |
| Canonical sentences written word for word in every file, one cross-file test | R-012 | Paraphrase per file |
| Re-capture only rows whose criterion's files changed since their commit | Stale evidence after a fix; bounded cost | Re-capture every row each turn |
| Security: the developer never edits evidence; no capture on production or staging to clear a failure | Prevents falsified verification | — |

## What changed
Range: `765a68c..HEAD` on `feat/057-evidence-failure-loop`

| Commit | Subject |
|---|---|
| b21ce1d | docs(spec): record request 057-evidence-failure-loop |
| ace7bc2 | docs(plan): plan request 057-evidence-failure-loop (5 tasks) |
| c6e1fb9 | feat(agents): make the tester flag and re-capture failing evidence |
| 3780826 | feat(skills): treat evidence failures as blocking review findings |
| 31585d5 | feat(agents): route evidence failures by cause and keep failing requests open |
| 5dbce91 | docs(usage): describe how evidence failures are fixed |
| 6b43b24 | docs(spec): record review round 1 of 057-evidence-failure-loop |
| b36eee1 | fix(agents): name the evidence role and let the user close an evidence failure |
| 053930a | fix(skills): let the reviewer check the logged re-capture instead of judging staleness |
| d5b9be0 | fix(agents): re-capture evidence after each fix round |
| 4967da3 | fix(agents): fill the conclusion from the latest evidence line only |
| 0fb5171 | fix(agents): split the orchestrator's re-capture sentence |
| 4aabac2 | fix(spec): re-capture evidence at head and list technical debt for 057-evidence-failure-loop |
| c904db7 | docs(spec): log review round 1 fixes for 057-evidence-failure-loop |
| e552b09 | chore(rules): confirm R-012 and record review findings of 057-evidence-failure-loop |

Files: `kit/agents/light-tester.md`, `light-developer.md`, `light-orchestrator.md`, `light-tech-writer.md`; `kit/skills/light-review-checklist/SKILL.md`, `kit/skills/light-review-cycle/SKILL.md`; `kit/templates/50-implementation.md`, `kit/templates/60-conclusion.md`; `docs/usage.md`; `tests/kit.test.mjs`; `.light-kit/rules.md`.

## Verification evidence
<!-- One row per acceptance criterion, filled from the evidence recorded in `50-implementation.md`.
Required: before/after screenshots of each changed screen for a UI change, and a request/response record with at least one failure case for each new or changed API endpoint. Advised: every other evidence type. Evidence that cannot be captured is written as `not captured — <reason>` with substitute evidence.
Each result starts with `pass`, `fail` or `not captured`.
Files live in `specs/<NNN-slug>/evidence/`; link them from the table. -->
Latest line per AC not marked superseded (captured again at 0fb5171 after review round 1; the evidence role was the developer, tester folded).

| AC | Evidence type | Artifact or command | Commit | Result |
|---|---|---|---|---|
| 1 | CLI transcript | `node --test tests/kit.test.mjs` (test "evidence failures: the tester flags, re-captures and owns evidence") | 0fb5171 | pass (34/34) |
| 2 | CLI transcript | `node --test tests/kit.test.mjs` (test "evidence failures: an open one blocks approval and done") | 0fb5171 | pass (34/34) |
| 3 | CLI transcript | `node --test tests/kit.test.mjs tests/hooks.test.mjs` (test "evidence failures: developer, orchestrator, tech-writer and templates agree") | 0fb5171 | pass (110/110) |
| 4 | CLI transcript | same run as AC 3 | 0fb5171 | pass (110/110) |
| 5 | CLI transcript | `node --test tests/kit.test.mjs` with one word removed from one copy of each changed or new sentence (each run failed), then restored | 0fb5171 | pass (34/34 restored) |
| 6 | CLI transcript | `npm test` exit 0 | 0fb5171 | pass (286/286) |

## Review
- 1 round (review turns = 1): 9 findings — 3 blocker, 5 should-fix, 1 nit — all fixed (details in `50-implementation.md`, Review rounds).
- No reviewer confirmation round: the configured turns were used up; the fixes are verified by the re-captured evidence above.

## Rules
- R-012 (same scope everywhere a decided rule appears) promoted to `confirmed`, count 3 (F-1.3: checklist item 10 added "on the head commit" to the decided failure definition). Its check is manual: `.light-kit/rule-checks/R-012.mjs`; reviewers verify it by hand.
- R-013 (ask an agent only for what its inputs and tools let it produce) count 2, still pending (F-1.1: only the tester could write evidence; F-1.2: the reviewer had to judge staleness without a shell).

## Deferred technical debt and open findings
- TD-3 `.light-kit/hooks` — no hook enforces open evidence failures; the rules are instructions only — deferred: Option 3 of the request, add a hook once 3 requests have used the evidence format.
- Open review findings: none.

## Follow-ups
- Option 3: a stop hook that blocks finishing while an evidence failure is open (TD-3).
- `40-plan.md` quotes the original canonical sentences; review round 1 fixes superseded them. The current wording lives in the kit files and the constants in `tests/kit.test.mjs`.
- Merge order: 055 → 056 → 057. This branch is based on `feat/056-verification-evidence`, not `main`.
