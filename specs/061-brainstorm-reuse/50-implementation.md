---
step: 50-implementation
runs:
  - agent: light-orchestrator
    part: tasks 1–4, in this session (Agent plan: wording settled here)
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 46 input · 3,034,363 cache read · 45,891 cache write · 24,634 output · 3,104,934 total
  time: 9m 42s
---

# Implementation

## Decisions
- Branch `feat/061-brainstorm-reuse` created from `feat/060-tdd-implementation` (not kept on it): 060 is done but not merged, and this request edits the same carriers; a separate branch keeps one request per branch.
- Brainstorm template carries S7 as a comment under `Code at: <commit>`: templates hold guidance as comments (as the 40-plan template does).
- Brainstormer asks questions only when the user invoked it; when the orchestrator invoked it, it returns them with defaults (S4).

## Test-first cycles
| Task | Test | Goal | Failure reason |
|---|---|---|---|
| 1 | brainstorm reuse and depth sentences… | S6 in skill and brainstormer | missing in both files |
| 1 | same | S7 in skill and template; `Code at:` under round header | missing in both files |
| 1 | same | S4 in brainstormer | missing |
| 2 | brainstorm reuse and depth sentences… | S3 in orchestrator, request, triage; S4 in orchestrator; S5 in orchestrator, request | missing in each carrier |
| 2 | the orchestrator runs the brainstormer agent… | old judgment trigger gone from orchestrator, request, triage | doesNotMatch: "vague, novel or high-impact" still in orchestrator |
| 3 | brainstorm reuse and depth sentences… | S1 in orchestrator, discovery, discovery template; S2 in discovery and template | missing in each of the 5 carriers |
| 4 | same | S1–S7 in docs/usage.md; README without old wording, with the new trigger | 7 sentences missing in docs/usage.md |

| Task | Goal | Test or check | Result |
|---|---|---|---|
| 1 | S6 in skill and brainstormer | carrier test | pass |
| 1 | S7 in skill and template, `Code at:` line | carrier test + template assertion | pass |
| 1 | S4 in brainstormer | carrier test | pass |
| 2 | S3, S4, S5 in their carriers | carrier test | pass |
| 2 | old trigger wording gone; triage re-scores after the map | updated test + reading `kit/skills/light-triage/SKILL.md` | pass |
| 3 | S1, S2 in their carriers | carrier test | pass |
| 4 | docs carry S1–S7; README updated | carrier test + README assertions | pass |
| 3 | S2 command works on each state (R-016) | changed file: lists it; missing commit: exits non-zero ("bad revision") → full verification as S2 says; unchanged/missing file: empty output | pass |

## Technical debt
- Round 0 claimed none; the review showed F-1.1–F-1.3 and F-1.6 were debt (instructions their agents could not carry out, depth not recorded). All four fixed in review round 1.
- Old maps without `Code at:` are verified in full (S2); no migration needed.
- Not done, by choice: a "Brainstorm:" line in the `10-understanding.md` template — the orchestrator instruction already requires it; a template line would duplicate it.

## Verification (commands run and results)
- T1: `node --test tests/kit.test.mjs` 37/37 pass; `npm test` 302/302 pass.
- T2: `node --test tests/kit.test.mjs` 37/37 pass; `npm test` 302/302 pass.
- T3: same, 37/37 and 302/302. S2 command: valid commit exit 0 ( 1 file changed, 1 insertion(+), 1 deletion(-)); unknown commit exit 128; absent file exit 0, empty output.
- T4: `node --test tests/kit.test.mjs` 37/37 pass; `npm test` 302/302 pass.

### Tester evidence (light-tester, commit 4ce72f1)
- AC1 — CLI transcript — `node tools/install.mjs <scratch> --level project --clients claude,copilot,cursor,codex` then `grep -rlF` of each sentence S1–S7 over the install, `kit/` and `docs/usage.md` — 4ce72f1 — pass: every sentence found verbatim in each planned carrier for all four clients (S1 13 files, S2 8, S3 16, S4 11, S5 11, S6 11, S7 8; e.g. S1 in .claude/.github/.codex/.cursor orchestrator and discovery, .light-kit/templates/20-discovery.md). — superseded by 0fca83d
- AC1 — CLI transcript — `grep -rnE "vague, novel or high-impact|precise, familiar request|Ambiguity, Novelty or Impact is 2"` over install, kit/, docs/, README.md — 4ce72f1 — pass: no match (exit 1). — superseded by 0fca83d
- AC2 — test run — `node --test tests/kit.test.mjs` (carrier test: S6 in skill and brainstormer, S7 + `## Round 1 — <YYYY-MM-DD>\nCode at: <commit>` in template) — 4ce72f1 — pass: 37/37. — superseded by 0fca83d
- AC3 — test run — `npm test` — 4ce72f1 — pass: 302/302, exit 0. — superseded by 0fca83d
- AC1–AC3 (R-009) — mutation transcript — each edit applied alone, `node --test --test-name-pattern=brainstorm tests/kit.test.mjs`, then `git checkout -- <file>` — 4ce72f1 — pass: every mutation fails a test (exit 1): S2 removed from kit/templates/20-discovery.md → carrier test names that file; S3 removed from kit/skills/light-triage/SKILL.md → carrier test names triage; `Code at:` → `Code:` in kit/templates/brainstorm.md → carrier test fails; old "vague, novel or high-impact" re-added to kit/agents/light-orchestrator.md → "the orchestrator runs the brainstormer agent…" fails; "3–5" → "3-5" in docs/usage.md S6 → carrier test names docs/usage.md. After restore: `git status -- kit docs README.md tests` clean, 37/37 pass. — superseded by 0fca83d
- TDD trail — artifact check — 50-implementation.md `## Test-first cycles` — 4ce72f1 — pass: one red row per goal for tasks 1–4 with failure reasons. — superseded by 0fca83d

## Review round 1
Reviewer verdict: changes requested (3 blockers, 5 should-fix, 4 nits). Fixed test-first: new carrier rows and assertions seen red (13 missing carriers), then the text.

| Finding | Severity | Fix |
|---|---|---|
| F-1.1 brainstormer cannot read `HEAD` | blocker | S8: the orchestrator passes the `Code at:` commit; the brainstormer writes it, or `unknown` |
| F-1.2 discovery agents cannot run `git diff` | blocker | S2 reworded: the orchestrator runs `git diff --name-only` and passes the changed files; `none`/`unknown` stamps verified in full |
| F-1.3 brainstormer never gets the scores | blocker | S8 passes depth and ambiguity, novelty, impact scores |
| F-1.4 reuse vs `--questions` | should-fix | S5: a referenced map is reused; `--questions` appends a new round to it |
| F-1.5 lookup/reuse/score order | should-fix | S5 now "Before deciding on a brainstorm"; orchestrator, request, docs give the order: lookup, reuse, else score |
| F-1.6 depth not recorded | should-fix | `Depth: <quick\|full>` under each round; count source `quick 3-5`; skill sentence |
| F-1.7 "score twice" untested | should-fix | assertion added; mutation (text reverted) fails it, exit 1 |
| F-1.8 routing sentence untested | should-fix | assertion added; mutation (sentence removed) fails it, exit 1 |
| F-1.9 full brainstorm on `direct` | nit | accepted: a 2 in ambiguity, novelty or impact is a real signal even on a small change |
| F-1.10 quick count vs profile | nit | S6: "never more than the `Questions` maximum" |
| F-1.11 understanding without freshness check | nit | resolved by F-1.2: the orchestrator runs the diff in step 2, before understanding |
| F-1.12 wording slips | nit | triage: "the orchestrator applies this rule."; docs: "The orchestrator applies these rules, in order." |

Verification: `node --test tests/kit.test.mjs` 37/37; `npm test` 302/302; mutations of F-1.7/F-1.8 sentences exit 1, files restored.

### Tester evidence — after fix round 1 (light-tester, commit 0fca83d)
- Staleness check — `git log 4ce72f1..HEAD -- kit docs/usage.md README.md tests/kit.test.mjs` (files of AC1–AC3, run for each of the 6 lines above) — 0fca83d — pass: reports 86718df for every line, so all 6 lines were captured again below; `git log 86718df..HEAD` over the same files is empty (0fca83d touches only .light-kit/rules.md).
- AC1 — CLI transcript — `node tools/install.mjs <scratch> --level project --clients claude,copilot,cursor,codex` then `grep -rlF` of each canonical sentence (BS_* constants in tests/kit.test.mjs) over the install, `kit/` and `docs/usage.md` — 0fca83d — pass: every sentence in every planned source carrier and in each of the 4 clients (files: S1 13, S2 13, S3 16, S4 11, S5 11, S6 11, S7 8, S8 11; per client S1/S2/S4/S5/S6/S8 2, S3 3, S7 1, plus the shared .light-kit templates). S2 now also in the orchestrator (2 → per client), S8 in orchestrator, brainstormer, docs.
- AC1 — CLI transcript — `grep -rnE "vague, novel or high-impact|precise, familiar request|Ambiguity, Novelty or Impact is 2|A reused map is checked with|Before running the brainstormer, look in|3–5 self-questions, only the directions"` over install, kit/, docs/, README.md — 0fca83d — pass: no match (exit 1); old S2, S5, S6 wordings gone.
- AC2 — test run — `node --test tests/kit.test.mjs` (carrier test with S8 row, `Depth: <quick|full>` and `| quick 3-5 |` assertions) — 0fca83d — pass: 37/37, exit 0.
- AC3 — test run — `npm test` — 0fca83d — pass: 302/302, exit 0.
- AC1–AC3 (R-009) — mutation transcript — each edit applied alone, `node --test --test-name-pattern=brainstorm tests/kit.test.mjs`, file restored from its saved content — 0fca83d — pass: every mutation fails the carrier test (exit 1): `Depth: <quick|full>` line removed from kit/templates/brainstorm.md; `| quick 3-5 |` → `| quick 3–5 |` in kit/templates/brainstorm.md; S8 ending "or `unknown` when none was given" → "or the current HEAD" in kit/agents/light-brainstormer.md (failure names .claude/agents/light-brainstormer.md). After restore: `git status --short -- kit docs README.md tests` empty, focused run 3/3 pass.
- TDD trail — artifact check — 50-implementation.md `## Test-first cycles` and `## Review round 1` — 0fca83d — pass: tasks 1–4 red rows unchanged; fix round 1 red run recorded as "13 missing carriers" (recorded by the developer, not rerun here).
