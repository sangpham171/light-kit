---
step: 40-plan
runs:
  - agent: light-orchestrator
    part: plan, written in this session (Agent plan: wording settled here)
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 6 input · 312,071 cache read · 15,720 cache write · 5,271 output · 333,068 total
  time: 46s
---

# Plan

Canonical sentences S1–S5 are in `10-understanding.md` (Decisions); S6 and S7 are added here:
- **S6 quick depth:** "A quick brainstorm keeps the framing, 3–5 self-questions, only the directions the scores point to (ambiguity → Actors, Journey and lifecycle; novelty → Alternatives, Precedent; impact → Second-order effects, Scale and cost), the cases the user did not mention, and options only when more than one is plausible; a full brainstorm runs the whole method."
- **S7 code stamp:** "Each round records `Code at: <commit>`: the full hash of `HEAD` when the round is written, or `none` outside a git repository."

Each task is built test-first: extend the carrier test in `tests/kit.test.mjs`, run it red, then write the text (medium cycle).

- [x] 1. Brainstorm depth and code stamp — level: medium — files: kit/skills/light-brainstorm/SKILL.md, kit/agents/light-brainstormer.md, kit/templates/brainstorm.md, tests/kit.test.mjs — goals: S6 in skill and brainstormer (AC2); S7 in skill and template, template has a `Code at:` line under the round header (AC2); S4 in brainstormer (AC1) — verify: `node --test tests/kit.test.mjs` — commit: feat(brainstorm): add quick depth and a code stamp per round
- [x] 2. Score-based trigger and map lookup — level: medium — files: kit/agents/light-orchestrator.md, kit/skills/light-request/SKILL.md, kit/skills/light-triage/SKILL.md, kit/skills/light-model-routing/SKILL.md, tests/kit.test.mjs — goals: S3 in orchestrator, request, triage; S4 in orchestrator; S5 in orchestrator and request; old judgment trigger gone from those files; triage re-scores after the map (AC1, AC3) — verify: `node --test tests/kit.test.mjs` — commit: feat(brainstorm): choose the brainstorm depth from the triage scores
- [ ] 3. Reuse a map in understanding and discovery — level: medium — files: kit/agents/light-orchestrator.md, kit/skills/light-discovery/SKILL.md, kit/templates/20-discovery.md, tests/kit.test.mjs — goals: S1 in orchestrator, discovery, discovery template; S2 in discovery and discovery template (AC1) — verify: `node --test tests/kit.test.mjs` — commit: feat(discovery): reuse and verify a brainstorm map instead of redoing it
- [ ] 4. Docs — level: easy — files: docs/usage.md, README.md, tests/kit.test.mjs — goals: usage carries S1–S7; README points to the score-based trigger without the old wording (AC1, AC3) — verify: `npm test` — commit: docs(brainstorm): document map reuse and the automatic brainstorm depth

Each task = one verified, coherent commit.

## Risks
- Wording drift between carriers (R-012) — carrier test per sentence.
- Old wording left in one file — negative assertions on each former carrier (R-009: they fail today).

## Test strategy
- One carrier test for S1–S7, grown task by task; each row seen red before its text.
- Updated assertions of "the orchestrator runs the brainstormer agent for uncertain requests".
- `npm test` before each commit (R-015).

## Parallelisable tasks
- None: all tasks extend `tests/kit.test.mjs`.
