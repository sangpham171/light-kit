---
step: 20-discovery
runs:
  - agent: light-tech-lead
    model: unknown
    thinking: unknown
    level: easy
usage:
  tokens: 2 input · 90,398 cache read · 3,029 cache write · 858 output · 94,287 total
  time: 31s
---

# Discovery

Reused: brainstorms/2026-12-05-brainstorm-request-reuse.md round 1, Q&A rows 4–9 and 14, and 10-understanding "Facts from the code". Each was checked against the current code (no `Code at:` in the map, so verified in full): all hold. Only gaps are listed below.

## Prior requests
Taken from the map's Precedent row and 10-understanding (034–036, 055, 056, 059, 060). No other folders opened.

## Relevant code — files to touch
| File | Today | Change |
|---|---|---|
| kit/agents/light-orchestrator.md | :13 judgment trigger "vague, novel or high-impact", `--questions`, `brainstorm: <level> — <reason>`, "Skip it for a precise, familiar request"; :14 searches `specs/` for prior requests (map Q4) | S5, S3, S4 in step 1 (replace judgment); S1 in step 2; prior requests taken from the map when one exists |
| kit/agents/light-brainstormer.md | :3 description "vague, novel or high-impact"; :14 "Apply the `light-brainstorm` skill in full"; :20 asks up to 3 questions | description on scores; accept depth quick/full; quick asks nothing (S4) |
| kit/skills/light-request/SKILL.md | :13 `--questions` forces brainstormer; :15 judgment trigger + "Skip it for a precise, familiar request" | :15 replaced by S3 (+S5, S4) |
| kit/skills/light-triage/SKILL.md | :25 "When Ambiguity, Novelty or Impact is 2 and `00-request.md` references no brainstorm map…" | S3 (preliminary score), re-score after the map |
| kit/skills/light-discovery/SKILL.md | :12–13 search `specs/`, earlier artifacts are stale leads; nothing on maps | S1, S2; reuse map Precedent as prior requests |
| kit/skills/light-brainstorm/SKILL.md | :3 "method the light-brainstormer agent applies"; §1 :18–29 questions count; §4 :67 slug/title match, round header `## Round N — <date>` | new depth section (quick/full); §4 round records `Code at: <commit>` |
| kit/skills/light-model-routing/SKILL.md | :38 "pre-triage `light-brainstormer` call is rated like the understand step" | reason names depth and scores, or `reused <path>` |
| kit/templates/brainstorm.md | :3 `Date:`, :10 `## Round 1 — <YYYY-MM-DD>`, no code version | `Code at: <commit>` line under each round header |
| kit/templates/20-discovery.md | :16–17 Prior requests comment, no reuse line | S1/S2 comment; "Reused:" line |
| kit/templates/10-understanding.md | :17–18 Prior requests comment; no brainstorm line | optional: "Brainstorm: <depth / reused path / none — reason>" line (orchestrator already writes it ad hoc) |
| docs/usage.md | :21 judgment trigger "vague, novel or high-impact", "A precise, familiar request skips it" | S1–S5 |
| README.md | :89 "for vague, novel or high-impact requests" | S3 short form |
| kit/instructions/core.md | :39, :43, :51 list brainstorm only; no trigger wording | none |

## Tests pinned to current wording (tests/kit.test.mjs)
- "the orchestrator runs the brainstormer agent for uncertain requests" (:237): breaks at :256 `orch /vague, novel or high-impact/`, :260 `/Skip it for a precise, familiar request/`, :263 `request /vague, novel or high-impact/`, :267 `triage /Ambiguity, Novelty or Impact is 2/`. Keep :253 doesNotMatch on the skill; :259 `brainstorm: <level> — <reason>`, :257 "before `10-understanding.md` and triage", :268 "invokes `light-brainstormer`", :269 "adds the map's cases and open questions…", :271 routing line, :274 usage "invokes the `light-brainstormer` agent", :275 README "the `light-brainstormer` agent" must survive or be updated.
- :220 `--questions` sentence in light-request; :223 template section list (add `Code at:` check there or in new test).
- tests/init.test.mjs:47 only covers the question count; unaffected.
- Carrier pattern: constants at top (:12–43, comment "Canonical … sentences (R-012), request NNN"), then a test that installs to a temp dir, `read` maps `docs/`/`kit/` to repo and others to the install, `carriers = [[CONST, [paths]]]`, collects `missing` and `assert.deepEqual(missing, [])` (:44–64 TDD; :66–77 tokens; :795–818 evidence). Add BRAINSTORM_REUSE/FRESHNESS/DEPTH/NO_BLOCK/LOOKUP the same way; installed paths `.claude/agents/…`, `.claude/skills/…/SKILL.md`, `.light-kit/templates/…`.

## Other mentions of the old trigger (outside specs/)
Only the rows above: orchestrator :13, brainstormer :3, light-request :15, light-triage :25, docs/usage.md :21, README.md :89, tests :253/:256/:263/:267, and the map itself (left as is).

## Unknowns / risks
- R-009: each new carrier assertion must fail when the sentence is removed; run once against the old text.
- R-012: S1–S5 contain backticks and `<…>`; README carries S3 only in a table cell — decide whether README is a verbatim carrier or a pointer (default: pointer, not in the carrier list).
- Triage circularity: S3 scores before the brainstorm; triage re-scores after the map; :25 must say so without a second trigger wording.
- `git diff <Code at>..HEAD` fails on a commit not in history (rebased, shallow clone): S2 should fall back to full verification — not covered by the sentence today.
