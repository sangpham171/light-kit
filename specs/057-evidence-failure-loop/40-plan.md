---
step: 40-plan
runs:
  - agent: light-orchestrator
    part: task list, risks and test strategy
    model: claude-opus-5-5
    thinking: medium
    level: easy
usage:
  tokens: 2 input · 90,328 cache read · 7,550 cache write · 964 output · 98,844 total
  time: 1m 48s
---

# Plan

Canonical sentences (R-012), pasted word for word and held once each as a constant in `tests/kit.test.mjs` (`EVIDENCE_FAILURE`, `EVIDENCE_FIX_BY_CAUSE`, `EVIDENCE_RESULT_WORD`, `EVIDENCE_INTEGRITY`, `EVIDENCE_DONE`):
- F (failure): An evidence failure is a result that starts with `fail`, a required evidence kind with neither a capture nor a `not captured — <reason>` line, or evidence whose commit is older than the last change to what it covers. Each one is a `blocker` finding until it is fixed.
- C (fix by cause): Fix by cause: the developer fixes wrong behavior in code and tests, the tester captures missing or stale evidence again, and the orchestrator asks the user when the acceptance criterion itself is wrong.
- W (result word): Each result starts with `pass`, `fail` or `not captured`.
- I (integrity): Only the tester writes evidence; a replaced line is kept and marked `superseded by <commit>`, never edited or deleted.
- D (done): A request is never set to `state: done` while an evidence failure is open: set `state: waiting-for-user` and list the failures under **Blockers** in `status.md` and under **Deferred technical debt and open findings** in `60-conclusion.md`.

- [x] 1. Tester: in `## Evidence`, add bullets W, F, C, I and "After each fix, capture again every row whose criterion's files changed since its commit, and report each evidence failure as a finding that names its AC." Test `evidence failures: the tester flags, re-captures and owns evidence` on `.claude/agents/light-tester.md`. (AC 1, Req 1) — level: easy — files: `kit/agents/light-tester.md`, `tests/kit.test.mjs` — verify: `node --test tests/kit.test.mjs` — commit: `feat(agents): make the tester flag and re-capture failing evidence`
- [x] 2. Review: checklist item `10. **Verification evidence** — every acceptance criterion has a \`pass\` result, or an accepted \`not captured — <reason>\`, on the head commit.` followed by F, and "Never `approve` while one is open."; review cycle: F under Findings plus "A review with an open evidence failure ends `Verdict: changes requested`.", C and "The developer never edits or deletes evidence." under Fixes, D under Escalate. Test `evidence failures: an open one blocks approval and done` on the generated checklist and cycle. (AC 2, Req 2-3) — level: medium — files: the two skills, `tests/kit.test.mjs` — verify: `node --test tests/kit.test.mjs` — commit: `feat(skills): treat evidence failures as blocking review findings`
- [x] 3. Developer, orchestrator, tech-writer and templates: developer bullet C + "Never edit or delete evidence files or evidence lines; change code and tests only."; orchestrator step 8 adds D; tech-writer adds W and "A row whose result starts with `fail` is copied as is and also listed under **Deferred technical debt and open findings**; never reword it to pass."; 60 template comment adds W; 50 template verification comment adds W and I (comment only). Test `evidence failures: developer, orchestrator, tech-writer and templates agree`. (AC 3-4, Req 4-7) — level: easy — files: three agents, two templates, `tests/kit.test.mjs` — verify: `node --test tests/kit.test.mjs tests/hooks.test.mjs` — commit: `feat(agents): route evidence failures by cause and keep failing requests open`
- [ ] 4. Docs and cross-file test: `docs/usage.md` paragraph after the evidence paragraph with F, C, W, I, D. Test `evidence failures: each canonical sentence reads the same everywhere`: map each constant to its files (F: tester, checklist, cycle, docs; C: tester, cycle, developer, docs; W: tester, tech-writer, both templates, docs; I: tester, 50 template, docs; D: cycle, orchestrator, docs), `assert.ok(text.includes(S), path)`. R-009: remove one word from one copy of each sentence, see the test fail, restore. (AC 5, Req 8-9) — level: easy — files: `docs/usage.md`, `tests/kit.test.mjs` — verify: `node --test tests/kit.test.mjs` and the mutation checks — commit: `docs(usage): describe how evidence failures are fixed`
- [ ] 5. Full run: `npm test`; fix in the owning files as `fix(<scope>): …`; log evidence lines with result words. (AC 6) — level: easy — verify: `npm test` exit 0 — commit: none unless a fix is needed

## Risks
- R-012 drift: paraphrase in any file — cross-file test.
- R-009: each new assertion seen failing once.
- `tests/hooks.test.mjs:842` reads the raw 50 template: comment-only edits.
- `block-secrets-in-writes` hook: no sample secrets.

## Test strategy
Assertions on generated files after `install(dir, ['claude'])`, as in 056; focused runs per task; `npm test` at the end.
