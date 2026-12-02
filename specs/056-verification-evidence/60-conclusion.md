---
step: 60-conclusion
runs:
  - agent: light-tech-writer
    model: claude-opus-5-5
    thinking: unknown
    level: easy
usage:
  - step: 00-request
    tokens: 22 input · 488,223 cache read · 67,973 cache write · 14,318 output · 570,536 total
    time: 16m 54s
  - step: 10-understanding
    tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
    time: 0s
  - step: 20-discovery
    tokens: 2 input · 81,777 cache read · 3,866 cache write · 940 output · 86,585 total
    time: 40s
  - step: 40-plan
    tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
    time: 1m 44s
  - step: 50-implementation
    tokens: 14 input · 641,668 cache read · 15,017 cache write · 2,973 output · 659,672 total
    time: 5m 52s
  - step: 60-conclusion
    tokens: 12 input · 630,739 cache read · 11,813 cache write · 3,117 output · 645,681 total
    time: 1m 39s
  - step: total
    tokens: 50 input · 1,842,407 cache read · 98,669 cache write · 21,348 output · 1,962,474 total
    time: 26m 52s
---

# Conclusion — 056 typed verification evidence in the conclusion

## Summary
- The conclusion's **Verification evidence** section is now a table: one row per acceptance criterion, with evidence type, artifact or command, commit and result.
- The tester picks evidence from a menu by change kind (UI, API, data, async, ops, performance, CLI/hooks, bug fix, docs) and logs each item in `50-implementation.md` as `AC n — evidence type — artifact or command — commit — result`.
- Required: before/after screenshots of each changed screen for a UI change, and a request/response record with at least one failure case for each new or changed API endpoint. Every other type is advised.
- Evidence files go in `specs/<NNN-slug>/evidence/` (cropped images, size limit, no video unless the user asks). Evidence comes from local or test environments with test data; secrets and personal data are redacted.
- Evidence that cannot be captured is written as `not captured — <reason>` with substitute evidence. The tech-writer fills the table only from recorded evidence; a criterion with nothing recorded gets `not captured — no evidence recorded` and is listed as open.

Decisions (from `10-understanding.md`, `50-implementation.md`):
- The evidence menu lives in the tester (who collects it); the tech-writer only copies and links.
- The required/advised rule is written word for word in the template, tester, tech-writer and docs; one test fails if any copy drifts (R-012).
- No profile setting and no enforcing hook (that is Option 3).

## What changed
Range: `13509ec..7144058` on `feat/056-verification-evidence`
- `kit/templates/60-conclusion.md` — evidence table and guidance comment.
- `kit/agents/light-tester.md` — evidence menu, required kinds, storage, security, `not captured`; `writes:` lists `evidence/`.
- `kit/agents/light-tech-writer.md` — fill the table from recorded evidence only.
- `kit/templates/50-implementation.md` — evidence line format in the verification section.
- `docs/usage.md` — verification evidence paragraph. README unchanged.
- `tests/kit.test.mjs` — tests per criterion and a cross-file wording test.

Commits (`git log 13509ec..7144058`):
| Commit | Subject |
|---|---|
| 964963b | docs(spec): record request 056-verification-evidence |
| d797bcc | docs(plan): plan request 056-verification-evidence (5 tasks) |
| bfe8f1c | feat(templates): add evidence table to the conclusion |
| f772aa9 | feat(agents): give the tester a typed evidence menu |
| b84a1d4 | feat(agents): fill the conclusion evidence table from collected evidence |
| 867668e | docs(usage): describe verification evidence |
| fdf944b | docs(spec): log implementation of 056-verification-evidence |
| 8167240 | fix(evidence): record the commit in the evidence log line and conclusion table |
| cfe7d1b | fix(agents): mark criteria with no recorded evidence as open instead of asking the tech-writer for a reason |
| 65c169e | fix(docs): state evidence storage and security exactly as the tester does |
| 06f21f9 | fix(agents): list the evidence folder in the tester's writes |
| b962036 | docs(spec): log review round 1 fixes for 056-verification-evidence |
| 7144058 | chore(rules): record review findings of 056-verification-evidence |

## Verification evidence
| AC | Evidence type | Artifact or command | Commit | Result |
|---|---|---|---|---|
| 1 | CLI/hooks transcript | `node --test tests/kit.test.mjs` (test "verification evidence: the conclusion template maps each acceptance criterion to evidence") | bfe8f1c (task 1) | pass, 27/27 |
| 2 | CLI/hooks transcript | `node --test tests/kit.test.mjs` (test "verification evidence: the tester picks typed evidence by change kind, safely") | f772aa9 (task 2) | pass, 28/28 |
| 3 | CLI/hooks transcript | `node --test tests/kit.test.mjs tests/hooks.test.mjs` (test "verification evidence: the tech-writer fills the table only from collected evidence"; hooks test on the raw 50-implementation template) | b84a1d4 (task 3) | pass, 105/105 |
| 4 | CLI/hooks transcript | `node --test tests/kit.test.mjs` (test "verification evidence: the required/advised rule reads the same everywhere") | 867668e (task 4) | pass, 30/30 |
| 4 | CLI/hooks transcript (mutation check) | removed "with at least one failure case" from `docs/usage.md`, ran `node --test tests/kit.test.mjs`, restored | 867668e (task 4) | failed as expected (test 30, `docs/usage.md`); 30/30 after restore |
| 1, 3, 4 | CLI/hooks transcript (review mutation checks) | removed the commit field, the Commit column, "and is listed under", "no video unless the user asks" and "crop screenshots…" one at a time, ran the tests, restored | 8167240–06f21f9 | each removal made tests 27, 28, 29 or 30 fail as expected |
| 5 | CLI/hooks transcript | `npm test` | 867668e | exit 0, 282/282 pass |
| 5 | CLI/hooks transcript | `npm test` after review round 1 fixes | 06f21f9 | exit 0, 282/282 pass |

The task commit for AC 1-4 comes from the task-to-commit list in `50-implementation.md`; the evidence lines say "at task n".

Review: 1 round, 5 findings (2 should-fix, 3 nits), all fixed.

## Rules
Recorded in commit 7144058.
- R-012 (same scope for a decided definition in every file it is written to): count 2, from F-1.3 (docs stated the size limit with a different scope than the tester).
- R-013 added as pending, from F-1.2 (an agent was asked for a reason or substitute it cannot have).

## Deferred technical debt and open findings
None. No technical debt was recorded, and all 5 review findings are fixed.

## Follow-ups
- Option 3: a project profile setting and a check that the required evidence kinds exist, once 3 requests have used the format.
- The review checklist does not check verification evidence yet.
- This branch was created from `feat/055-brainstorm-self-questions`, which is not merged into `main`. Merge 055 first.
