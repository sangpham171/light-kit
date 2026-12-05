---
step: 10-understanding
runs:
  - agent: light-orchestrator
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 6 input · 277,289 cache read · 4,848 cache write · 3,110 output · 285,253 total
  time: 1m
---

# Understanding

Brainstorm: reused brainstorms/2026-12-05-brainstorm-request-reuse.md (round 1, written this session against the current code); not re-run.

## Restatement
When a request has a brainstorm map, later steps cite it and verify it instead of redoing it. When it has none, the orchestrator scores it first and runs the brainstormer automatically at a depth fitting the scores: none, quick or full.

## Prior requests
- 034/035/036 — brainstorm skill, map file, brainstormer agent: kept (map written only to `brainstorms/`, one owner per artifact).
- 055 — self-questions with current behavior from code: kept; it is what makes map facts reusable.
- 056, 060 — reused maps by hand ("done before; not re-run", 060 skipped discovery): the behavior this request writes down.
- 059 — small context per call: map sections are cited, not pasted into subagent briefs.

## Facts from the code (map Q&A, verified)
- Orchestrator decides "vague, novel or high-impact" by judgment before understanding (`kit/agents/light-orchestrator.md:13`); same wording in `kit/skills/light-request/SKILL.md`; triage invokes it when Ambiguity, Novelty or Impact is 2 and no map is referenced (`kit/skills/light-triage/SKILL.md`).
- Nothing searches `brainstorms/` from a request; light-brainstorm §4 already matches files by slug or title.
- Map rounds carry only a date (`kit/templates/brainstorm.md`).
- Light-discovery step 1–2 searches `specs/` and treats earlier artifacts as stale leads; nothing about maps.
- Tests pin current wording: `tests/kit.test.mjs` "the orchestrator runs the brainstormer agent for uncertain requests" (e.g. `brainstorm: <level> — <reason>`, "Skip it for a precise, familiar request", triage "Ambiguity, Novelty or Impact is 2").

## Decisions (rule 10)
- Canonical sentences (R-012), each verbatim in every carrier:
  - **S1 reuse:** "When `00-request.md` references a brainstorm map, cite its sections instead of restating them, take only the options the user chose, verify each reused fact against the current code, and write only what is new or changed."
  - **S2 freshness:** "A reused map is checked with `git diff <Code at>..HEAD -- <files the map cites>`, and only the changed files are read again; a map without `Code at:`, or whose commit is no longer in the history, is verified in full."
  - **S3 depth:** "Score the request with the `light-triage` criteria first: a 2 in ambiguity, novelty or impact, or a `--questions` value, runs a full brainstorm; a 1 in any of them, when the scores do not point to `direct`, runs a quick one; otherwise none."
  - **S4 no block:** "An automatic brainstorm never stops the request: the orchestrator adopts the proposed default of each open question and lists it in `10-understanding.md`."
  - **S5 lookup:** "Before running the brainstormer, look in `brainstorms/` for a map whose slug or title matches the request and reference it; when the match is uncertain, name the candidates in `10-understanding.md` and use none."
- Quick depth (light-brainstorm): framing, 3–5 self-questions, only the directions the scores point to (ambiguity → Actors, Journey and lifecycle; novelty → Alternatives, Precedent; impact → Second-order effects, Scale and cost), cases not mentioned, options only when more than one is plausible. Full depth = today's method.
- Map round gets `Code at: <commit>` (full `HEAD` hash, `none` outside git).
- `20-discovery.md` stays, short: verification of reused facts and gaps.
- Routing line keeps `brainstorm: <level> — <reason>`; the reason names the depth and scores, or `reused <path>`.
- Dropped from the map: `part: reused from …` in `runs:` (Q11) — the brainstormer did not run in the request; citations in the body suffice.

## Requirements
1. light-brainstorm: depth section (quick/full); §4 map round records `Code at:`.
2. Brainstorm template: `Code at:` line per round.
3. Orchestrator step 1–2: S5, S3, S4, S1.
4. light-request and light-triage: S3 (replace the judgment and "is 2" triggers).
5. light-discovery and 20-discovery template: S1, S2; Prior requests reused from the map.
6. light-brainstormer agent: accepts a depth; quick when asked.
7. docs/usage.md: carry S1–S5.

## Acceptance criteria
- AC1: S1–S5 present verbatim in every carrier, generated install and docs (kit test).
- AC2: brainstorm skill defines quick and full depth; template has `Code at:` (kit test).
- AC3: existing tests updated to the new trigger wording; `npm test` passes.

## In scope / Out of scope
- In: kit instructions, templates, docs, tests.
- Out: hook enforcement of reuse; measuring token savings (map assumption 1, a later request); migrating old maps.

## Triage
Scores: scope 1, ambiguity 0, risk 1, novelty 1, impact 1 (total 4)
Workflow: standard
Why: instructions and templates across one component (the kit), defaults settled by the map; changes how every request starts for every project.

## Routing
- brainstorm: medium — reused brainstorms/2026-12-05-brainstorm-request-reuse.md
- understand: medium — novelty 1
- discover: easy — map already holds the code facts; verify and fill gaps
- plan: medium — several carriers, R-012
- implement: medium — prose and tests across carriers
- verify-and-review: medium — risk 1, scope 1
- fix: medium
- rules: easy
- conclude: easy

## Agent plan
- Baseline: standard roster.
- discover: light-tech-lead as subagent, short file per S1/S2 (dogfoods the change).
- plan, implement, fix, rules: light-orchestrator in this session — the wording was settled here; handing it over re-reads it (059/060 precedent).
- verify-and-review: light-tester and light-reviewer as parallel subagents.
- conclude: light-tech-writer as subagent.
