---
step: 10-understanding
runs:
  - agent: light-orchestrator
    part: restatement, triage and routing
    model: claude-opus-5-5
    thinking: medium
    level: medium
usage:
  tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
  time: 0s
---

# Understanding

Brainstorm: done before the request (brainstorms/2026-12-02-verification-evidence.md, Round 2); not re-run.

## Restatement
When verification evidence shows a bug, an unmet acceptance criterion, a missing required capture or a capture older than the change it covers, the request goes back into the review-and-fix loop as a `blocker` finding instead of being concluded. The cause decides the fixer. Evidence stays honest: only the tester writes it, and replaced lines are kept. A request with an open evidence failure is never `done`.

## Prior requests
- 056-verification-evidence: evidence table, log line `AC n — evidence type — artifact or command — commit — result`, canonical rule text and cross-file tests (`tests/kit.test.mjs:13-17, 606-663`). Reused; the result column was free text ("failed as expected" meant pass), hence the result word rule.

## Decisions (decide, don't ask)
| Decision | Why | Rejected |
|---|---|---|
| Use the existing `waiting-for-user` state, not a new `blocked` | `kit/templates/status.md` already lists `in-progress|waiting-for-user|done`; hooks treat any non-`done` as active (`kit/hooks/lib/specs.mjs:19`), so no hook change | New `blocked` state (new vocabulary for the same meaning) |
| Result column starts with `pass`, `fail` or `not captured` | Failures must be detectable by reading; a mutation check that "failed as expected" is a `pass` of the criterion | Free text |
| Five canonical sentences, written word for word wherever they appear, one test per sentence across files | R-012 | Paraphrases per file |
| Re-capture rows whose criterion's files changed since the row's commit | Stale evidence after a fix; cost stays bounded | Re-capture every row each turn |

Canonical sentences (R-012):
- F (failure): An evidence failure is a result that starts with `fail`, a required evidence kind with neither a capture nor a `not captured — <reason>` line, or evidence whose commit is older than the last change to what it covers. Each one is a `blocker` finding until it is fixed.
- C (fix by cause): Fix by cause: the developer fixes wrong behavior in code and tests, the tester captures missing or stale evidence again, and the orchestrator asks the user when the acceptance criterion itself is wrong.
- W (result word): Each result starts with `pass`, `fail` or `not captured`.
- I (integrity): Only the tester writes evidence; a replaced line is kept and marked `superseded by <commit>`, never edited or deleted.
- D (done): A request is never set to `state: done` while an evidence failure is open: set `state: waiting-for-user` and list the failures under **Blockers** in `status.md` and under **Deferred technical debt and open findings** in `60-conclusion.md`.

## Rules applied
- R-005 (general wording), R-009 (assertions that can fail; mutation checks), R-012 (canonical sentences), R-013 (each fallback names the role that can produce it: fix by cause). No confirmed rule.

## Requirements
1. `kit/agents/light-tester.md`: F, C, W, I; capture again after each fix every row whose criterion's files changed since its commit; report each failure as a finding naming its AC.
2. `kit/skills/light-review-checklist/SKILL.md`: new item "Verification evidence" with F; no `approve` while one is open.
3. `kit/skills/light-review-cycle/SKILL.md`: F in Findings; C and "the developer never edits evidence" in Fixes; D in Escalate.
4. `kit/agents/light-developer.md`: C; never edit or delete evidence files or lines.
5. `kit/agents/light-orchestrator.md`: D at the conclusion step (covers the direct workflow too).
6. `kit/agents/light-tech-writer.md`: W; a `fail` row is copied as is and listed under open findings, never reworded to pass.
7. Templates: `60-conclusion.md` comment with W; `50-implementation.md` verification comment with W and I.
8. `docs/usage.md`: F, C, W, I, D.
9. Tests in `tests/kit.test.mjs`.

## Acceptance criteria
1. Generated tester has F, C, W, I and the re-capture rule.
2. Generated review checklist and review cycle make an open evidence failure a blocker that forbids `approve`, and the cycle has C and D.
3. Generated developer has C and forbids editing evidence; generated orchestrator has D.
4. Generated tech-writer and both templates have W; the 50 template has I.
5. Each canonical sentence reads the same in every file that carries it (one cross-file test), and each assertion was seen failing once (R-009).
6. `npm test` passes.

## In scope / Out of scope
- In: agents, skills, templates, docs, tests.
- Out: workflow step changes, hooks, reviewer re-running commands (Options 2-4).

## Triage
Scores: scope 1, ambiguity 0, risk 1, novelty 0, impact 1 (total 3)
Workflow: standard
Why: one concern across several instruction files, following 056's pattern; changes how every installed project finishes requests.

## Routing
- brainstorm: medium — done before the request
- understand: medium
- discover: easy — files read during the brainstorm
- plan: easy
- implement: medium — many files, exact wording
- verify-and-review: medium
- fix: medium
- rules: easy
- conclude: easy

## Agent plan
- understand: light-orchestrator
- discover: light-orchestrator — changed from light-tech-lead: every target file was already read in the brainstorm
- plan: light-orchestrator — changed from light-tech-lead: same reason; the plan pastes the canonical text
- implement: light-developer
- verify-and-review: light-reviewer; light-tester folded — instruction text verified by `npm test`
- fix: light-developer
- rules: light-orchestrator
- conclude: light-tech-writer
