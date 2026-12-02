---
step: 60-conclusion
runs:
  - agent: light-orchestrator
    part: conclusion, written by the orchestrator in this session
    model: claude-opus-5-5
    thinking: unknown
    level: easy
usage:
  - step: 00-request
    tokens: 8 input · 907,278 cache read · 7,141 cache write · 5,670 output · 920,097 total
    time: 57s
  - step: 10-understanding
    tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
    time: 0s
  - step: 40-plan
    tokens: 34 input · 4,266,006 cache read · 34,830 cache write · 20,136 output · 4,321,006 total
    time: 4m 32s
  - step: 50-implementation
    tokens: 8 input · 1,081,971 cache read · 10,242 cache write · 6,559 output · 1,098,780 total
    time: 3m 58s
  - step: 60-conclusion
    tokens: 2 input · 276,292 cache read · 2,828 cache write · 1,764 output · 280,886 total
    time: 17s
  - step: total
    tokens: 52 input · 6,531,547 cache read · 55,041 cache write · 34,129 output · 6,620,769 total
    time: 9m 46s
---

# Conclusion — 059 smaller context per model call

## What changed
- Rules: new `node .light-kit/hooks/rules-index.mjs` prints ID, State, Count, Rule and Check before (ai-it-team: 35 % of the file). `light-rules`, the core instructions and the rules template read it; the full file is read only to record a change.
- Fresh session: `token-usage` adds one note at a request's first artifact when the session already carries ≥ 100,000 tokens of context (`tokenUsage.freshSessionContext`, 0 = off).
- Instructions: keep the session small (core); the orchestrator runs discover, verify-and-review and conclude as subagents with short reports, findings in full.
- Model routing: new installs route easy steps to `sonnet` on Claude Code; medium and hard keep the session model; existing tables untouched.
- Docs: `docs/usage.md` "Keeping token use down", `kit/hooks/README.md`.

Commits (`git log ed46514..HEAD`):
- da39013 chore(rules): confirm R-013 and record findings of 059-smaller-context-per-call
- b5d2d33 docs(spec): log review round 1 fixes for 059-smaller-context-per-call
- 47e6f97 fix(skills): name --root for a workspace and update this project's rules reading step
- af9c9d5 fix(hooks): count rule rows with extra cells or outside the table as not shown
- 4607c3c fix(agents): keep review findings out of the subagent report cap and give core the full rules sentence
- 81d5c36 docs(spec): log implementation of 059-smaller-context-per-call
- e32b44e docs(usage): describe how the kit keeps token use down
- 9d3a5cd feat(agents): read the compact rules view, keep sessions small and run read-heavy steps as subagents
- f4da121 feat(templates): route easy steps to sonnet on Claude Code by default
- 635fdba feat(hooks): suggest a fresh session when a request starts in a large context
- 15fabdd feat(hooks): add a compact rules index command
- 8d263d4 docs(plan): plan request 059-smaller-context-per-call (6 tasks)

## Verification evidence
| AC | Evidence type | Artifact or command | Commit | Result |
|---|---|---|---|---|
| AC1 rules index | test + command | `tests/rules-index.test.mjs`; ai-it-team 13,254 / 37,874 bytes | af9c9d5 | pass |
| AC2 fresh-session note | test | token-usage tests (above, below threshold, once, config 0) | 635fdba | pass |
| AC3 sentences verbatim | test | kit test "token-saving sentences…" | 4607c3c | pass |
| AC4 models default | test | `tests/models.test.mjs` | f4da121 | pass |
| AC5 suite | command | `npm test` → 299 pass, 0 fail | 47e6f97 | pass |

## Deferred technical debt and open findings
- TD-1: the saving is not measured yet. Measure on the next requests: `node .light-kit/hooks/usage-report.mjs` against `specs/058-usage-calls-and-report/baseline.md` (median context per call 144k ai-it-team, 73k light-kit).
- TD-2: projects installed earlier keep an empty `models.json` and "Read this file." in their `rules.md` until changed by hand.

## Rules
- R-013 confirmed (count 3) with a manual check; R-012 count 5; R-002 count 2.
