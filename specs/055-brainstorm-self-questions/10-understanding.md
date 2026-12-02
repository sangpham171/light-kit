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

Brainstorm: skipped — precise request about the brainstorm method itself; no use case left to widen.

## Restatement
While framing an idea, the brainstormer asks itself a configurable number of questions (default 10–20) and answers each one. Every question and answer is written to the brainstorm file. Each answer gives the application's **current behavior** (from the code) and the **expected change**. A change that would leak data or weaken security is never recommended: the answer records why it was rejected and gives a safe alternative instead. The same rule applies to the options and the recommendation of the map.

## Prior requests
- Brainstorm requests (skill, agent, template, `brainstorms/` file, rounds): reused the map layout and the "one file per idea, append a round" rule. Nothing contradicted.
- 039-rules-promotion-threshold: per-project integer setting in the profile with a fallback default, added to existing profiles by `init/merge.mjs`. Reused as the pattern for the question count.
- Review turns: profile setting plus a `--review-turns N` request override. Reused for `--questions`.

## Decisions (decide, don't ask)
| Decision | Why | Rejected |
|---|---|---|
| Setting `Questions: 10-20` under a new `## Brainstorm` section of `project-profile.md`; accepts `N` or `MIN-MAX`, integers ≥ 1, min ≤ max; anything else falls back to 10–20 | Same place and fallback style as `Promotion threshold` and `Review turns`; `merge.mjs` adds it to existing profiles. | A key in `hooks.config.json` (that file tunes hooks, not methods). |
| Override per run: `--questions N` or `--questions MIN-MAX` on `light-brainstorm` or `light-request` | Mirrors `--review-turns N`. | No override. |
| Self-questioning is part of step 1 (framing), after the restatement; the "at most three questions to the user" rule stays | The user asked for it in framing; questions the agent cannot answer from evidence become open questions with a default, not blockers. | A separate numbered step (breaks the method's four-step shape). |
| Each answer: current behavior with file references, or `none — new capability`, or `unknown` (never invented); expected change; security verdict | Keeps unknowns unknown (existing rule); makes the answer actionable. | Free-text answers. |
| Security leak = exposes secrets, credentials or personal data; widens access or bypasses auth/permissions; weakens or disables a safety control; sends data to a new external party. Such a change is marked `rejected` with the reason, and the expected change is a safe alternative | User's rule; a concrete list makes it checkable. | Recommending with a warning. |
| Questions are written as a table `### Questions and answers` in the round, between Framing and Directions | All answers in the file, compact (profile: concise). | Separate file. |
| Count: ask at least MIN; stop between MIN and MAX when new questions stop adding information; never more than MAX | Honours the range and the existing "stop when a pass stops producing new cases" rule. | Always MAX. |

## Assumptions
- Existing brainstorm files stay valid; new rounds add the Q&A section.

## Rules applied
- R-005 (general wording), R-009 (each new test assertion has content that can fail it). No rule-checks: no confirmed rule.

## Requirements
1. `light-brainstorm` skill: self-questioning in step 1 (count, sources, format, security rule); the security rule also governs options and the recommendation; map list includes the Q&A section.
2. `light-brainstormer` agent: reads the count (profile, override) and applies the security rule.
3. Brainstorm template: `### Questions and answers` table.
4. Profile template and this repo's profile: `## Brainstorm` / `Questions: 10-20`.
5. `light-request`: `--questions` override passed to the brainstormer; orchestrator passes it.
6. Docs: `docs/usage.md`, `README.md` brainstorm lines.
7. Tests in `tests/kit.test.mjs` and a merge test in `tests/init.test.mjs`.

## Acceptance criteria
1. Installed skill states the count source (profile setting, default 10–20, `--questions` override, fallback for invalid values).
2. Skill and template require current behavior, expected change and a security verdict per question, all written to the file.
3. Skill and agent forbid recommending a change that causes a security leak and require a safe alternative.
4. Profile template has `## Brainstorm` with `Questions: 10-20`; `merge.mjs` adds it to an existing profile without touching other values.
5. `npm test` passes.

## In scope / Out of scope
- In: skill, agent, template, profile template, request skill, orchestrator line, docs, tests.
- Out: a hook or parser that enforces the count (agent-read setting, like Review turns).

## Triage
Scores: scope 1, ambiguity 1, risk 0, novelty 1, impact 1 (total 4)
Workflow: standard
Why: one component (brainstorm) across skill, agent, templates and docs, following existing setting patterns.

## Routing
- understand: medium
- discover: easy — files already read
- plan: easy
- implement: medium — wording must be precise and testable
- verify-and-review: medium
- fix: easy
- rules: easy
- conclude: easy

## Agent plan
- understand: light-orchestrator
- discover: light-tech-lead — folded into this session; short `20-discovery.md`
- plan: light-tech-lead
- implement: light-developer
- verify-and-review: light-reviewer (tester folded: the change is instruction text verified by `npm test`)
- fix: light-developer
- rules: light-orchestrator
- conclude: light-tech-writer
