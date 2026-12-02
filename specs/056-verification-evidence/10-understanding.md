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

Brainstorm: done before the request (brainstorms/2026-12-02-verification-evidence.md); not re-run.

## Restatement
The conclusion's **Verification evidence** section becomes a table: each acceptance criterion → evidence type → artifact or command → result. The tester collects typed evidence chosen from a menu by change kind (UI, API, data, async, ops, performance, CLI/hooks, bug fix, docs). Screenshots and long outputs live in `specs/<NNN-slug>/evidence/`. UI screenshots and API request/response records are required for those change kinds; anything not captured is written as `not captured — <reason>` with a substitute. Evidence comes from local or test environments with test data, with secrets and personal data redacted.

## Prior requests
- 055-brainstorm-self-questions: `60-conclusion.md` uses `## Verification`, not the template heading — the template heading is not enforced; kept as is (no check in this request, per Option 2).
- 040 / 046 (conclusion sections: deferred debt, state files): reused the pattern "template section + tech-writer instruction + kit test".
- No earlier request on evidence types.

## Decisions (decide, don't ask)
| Decision | Why | Rejected |
|---|---|---|
| Evidence table columns: `AC | Evidence type | Artifact or command | Result` | Traceability per acceptance criterion; compact. | Free text. |
| Evidence menu lives in the tester agent (who collects); tech-writer links/copies, never invents | Tester runs checks; tech-writer only summarises. | A new skill (more surface than needed). |
| Required: UI → before/after screenshots; API → request/response record + at least one failure case. Others advised | Brainstorm Q13 default; matches the user's ask. | All required (too heavy for docs-only changes). |
| Storage `specs/<NNN-slug>/evidence/`, descriptive names, images cropped, ≤ 500 KB each, no video unless asked | Brainstorm Q7, Q12 defaults. | External links (rot, access). |
| Security: test data and local/test environments only; redact `Authorization`, cookies, keys, personal data; crop screenshots | Brainstorm Q8, Q9 rejections. | Raw captures, production/staging. |
| `not captured — <reason>` + substitute evidence | Never fake evidence (tester rule). | Silently skipping. |
| No profile setting and no hook | Those are Option 3. | — |

## Assumptions
- Templates and agents under `kit/` are the source; `tools/build.mjs` generates client files.

## Rules applied
- R-005 (general wording), R-009 (assertions that can fail), R-012 (same scope for the required/advised rule in every file it is written to). No confirmed rule.

## Requirements
1. `kit/templates/60-conclusion.md`: evidence table under `## Verification evidence` with a short comment on required kinds, the `evidence/` folder and `not captured`.
2. `kit/agents/light-tester.md`: evidence menu by change kind, required vs advised, storage, redaction and test-data rule, `not captured — reason`.
3. `kit/agents/light-tech-writer.md`: fill the evidence table from the tester's evidence; link files; never add evidence that was not collected.
4. `kit/templates/50-implementation.md`: verification section points to evidence items (AC, type, artifact).
5. Docs: `docs/usage.md` (and README if it lists conclusion content).
6. Tests in `tests/kit.test.mjs`.

## Acceptance criteria
1. The generated `60-conclusion.md` template has the evidence table header and names `evidence/`.
2. The generated tester agent lists evidence types for UI and API at least, states the two required kinds, the size and storage rule, the redaction/test-data rule and `not captured — <reason>`.
3. The generated tech-writer agent fills the table from collected evidence only.
4. The required/advised rule reads the same in the template, tester, tech-writer and docs (R-012).
5. `npm test` passes.

## In scope / Out of scope
- In: templates, tester and tech-writer agents, docs, tests.
- Out: profile setting, enforcing hook, screenshot tooling, re-runnable verify script (Options 3–4).

## Triage
Scores: scope 1, ambiguity 0, risk 1, novelty 1, impact 1 (total 4)
Workflow: standard
Why: one component (verification/conclusion) across templates, two agents and docs, following the pattern of earlier conclusion sections; changes what every installed project writes.

## Routing
- brainstorm: medium — done before the request
- understand: medium
- discover: easy — files already read
- plan: easy
- implement: medium — wording must be precise and testable
- verify-and-review: medium
- fix: medium
- rules: easy
- conclude: easy

## Agent plan
- understand: light-orchestrator
- discover: light-tech-lead
- plan: light-tech-lead
- implement: light-developer
- verify-and-review: light-reviewer; light-tester folded — the change is instruction text verified by `npm test`
- fix: light-developer
- rules: light-orchestrator
- conclude: light-tech-writer
