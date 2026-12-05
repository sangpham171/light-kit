# Brainstorm — Test-driven, KISS implementation with goal verification

Date: 2026-12-05
Status: exploring

## Original idea
> when implement a task, i want developer using Test Driven Developpement. the test must be useful and reflect the feature, not just to make coverage. The implement then a minimaliste to pass the test. The implementation must be in principle KISS keep it simple and stupid. The test case and implementation will work together by iteration to reach the final goal. Then verify every goal of the task that defined at the beginning

## Round 1 — 2026-12-05
### Framing
- Job: make the developer agent build each plan task by red → green → refactor cycles, driven by goals fixed before coding, and close the task by checking every goal.
- Affected people: users of the kit (read the trail, pay the tokens); light-tech-lead (writes the goals), light-developer (runs the cycles), light-tester and light-reviewer (check the result); every generated client (Claude, Copilot…) that ships the developer text.
- Success: for each task, (1) goals listed in `40-plan.md` before code; (2) each behaviour test seen failing for the expected reason, then passing; (3) the code added is the least that makes it pass; (4) a goal-check table in `50-implementation.md` shows every goal met with its test or check.
- Constraints: tests must express behaviour from the goals, never coverage padding; KISS; kit rules still hold (one commit per task, never build from chat, R-009 assertions able to fail, R-012 same wording everywhere, R-013 ask an agent only for what it can produce).
- Hidden assumptions: every task has testable behaviour (**believed, false here**: many kit tasks are Markdown instructions); the developer can show a failing run (**verified**: it has execute); more cycles cost acceptable tokens (**unknown**, cf. 059-smaller-context-per-call).

### Questions and answers
Count: 14 (setting 10-20 from profile)

| # | Question | Current behavior | Expected change | Security |
|---|---|---|---|---|
| 1 | Does the developer write tests before code today? | No order: "Write or update tests alongside the code" (`kit/agents/light-developer.md:15`). | Test-first per behaviour: write one failing test, run it, see it fail for the expected reason, then code. | ok |
| 2 | Where are a task's goals defined before coding? | Plan task has a single `verify:` field (`kit/templates/40-plan.md:17`); acceptance criteria live per request in `10-understanding.md`, not per task. | Each plan task gets a `goals:` list (observable behaviours, each traced to an acceptance criterion), written by the tech lead. | ok |
| 3 | What makes a test "useful, not coverage"? | Review checklist item 3: "new behaviour is covered; tests fail without the change" (`kit/skills/light-review-checklist/SKILL.md:11`); R-009 confirmed. | Each test names the goal it proves, asserts an observable outcome through the public interface, and was seen failing first. No coverage targets; no tests of private details. | ok |
| 4 | How is "minimal" / KISS enforced? | Reviewer checks "nothing extra was added" (checklist item 1). No instruction to the developer. | Developer: write only what makes the current failing test pass; refactor only on green; no speculative options, layers or config. Reviewer: flag code no goal requires. | ok |
| 5 | How is the red step proven? | Not recorded. | One line per cycle in `50-implementation.md`: test name, command, failure reason (one line), then pass. No separate red commit. | ok — redact output with the tester's rules (`kit/agents/light-tester.md:38`) |
| 6 | Commit granularity with many cycles? | One commit per task (`light-developer.md:14`). | Keep one commit per task; cycles live in the log. Never commit a red suite. | ok |
| 7 | How are goals verified at the end of a task? | `verify:` command run; evidence per acceptance criterion (056/057). | Goal-check table per task: goal · test or check · result. Task is ticked only when all pass. Feeds the existing evidence lines. | ok |
| 8 | Tasks with no testable behaviour (docs, Markdown instructions, config)? | Kit tests lint Markdown (`npm test` includes kit lint); prose behaviour is not unit-testable. | Mark the task `tdd: n/a — <kind>` in the plan (fixed values: docs, config, prose-instruction, spike); goal check still required by inspection or lint. | ok |
| 9 | Bug fixes? | Tester evidence: "a test failing on the base commit and passing on head" (`light-tester.md:33`). | Same rule becomes the red step: reproduce the bug as a failing test first. | ok |
| 10 | Legacy code without tests? | unknown — no guidance. | Write a characterization test of current behaviour first (green), then the failing test for the change. | ok |
| 11 | May the developer edit a test to make it pass? | Not addressed. | Only when the goal itself was wrong: stop, report to the orchestrator (existing "plan is wrong" rule), log the change. | ok |
| 12 | Should TDD be switchable per project? | Profile has `## Testing policy` (`kit/templates/project-profile.md:9`), no switch. | `TDD: on` or `off` under Testing policy, default `on`; every instruction that mentions TDD reads the same switch (R-010). | ok |
| 13 | Who checks compliance? | Reviewer checklist; tester derives cases. | Reviewer checks red lines exist and goals are all checked; tester keeps adding edge cases (no change of role). No hook. | ok |
| 14 | Token cost? | 059 just reduced context per call. | Cycles run inside one developer call per task; red/green logs one line each. Measure on one request before tuning. | ok |

### Directions
| Direction | What it surfaced | Options |
|---|---|---|
| Actors | Tech lead must write goals; developer runs cycles; reviewer verifies; tester overlaps on test design | Goals from tech lead vs. developer drafts goals at task start |
| Journey and lifecycle | Task start (goals) → cycles → refactor → goal check → commit; review fix loop also needs red-first (regression test per finding) | Apply TDD to review fixes too |
| Alternatives | Instruction only; test-after with mutation check; hook enforcement; do nothing (R-009 + checklist already half-cover it) | Instruction + evidence (cheap) vs. hook (strict) |
| Solution shape | Evidence-based (log) vs. history-based (test commit before code commit) vs. hook | Log-based keeps one commit per task |
| Scale and cost | 1-line tasks: TDD overhead > value; large tasks: many cycles, many tokens | `direct` workflow could allow a single cycle |
| Failure and misuse | Fake red (test fails for wrong reason: import error, typo); tests rewritten to pass; trivial tests per goal; over-mocking | Require the failure reason line; forbid editing tests silently |
| Second-order effects | R-012 wording drift across developer, implement, plan template, checklist, tester, generated client files; plan gets heavier | One canonical paragraph, referenced, not copied |
| Precedent | `brainstorms/2026-12-02-verification-evidence.md`, 056/057 evidence loop; R-009; tester's bug-fix evidence | Reuse evidence format for goal checks |

### Cases the user did not mention
| Case | Impact × uncertainty | Proposed default |
|---|---|---|
| Non-code tasks (most of this repo) | high × low | `tdd: n/a — <kind>` with goal check by lint/inspection |
| Fake red (fails for the wrong reason) | high × medium | Log the failure reason; it must match the goal |
| Test changed to make it pass | high × medium | Stop and report; goal change logged |
| Review-fix rounds | medium × low | Each functional finding gets a failing test first |
| Existing failing suite at start | medium × medium | Record baseline failures before the first cycle; don't fix unrelated ones |
| Legacy code without tests | medium × medium | Characterization test first |
| Flaky / slow tests | medium × unknown | Run the focused test per cycle, full suite before commit (profile already says so) |
| Spikes / prototypes | low × low | `tdd: n/a — spike` |
| UI / visual behaviour | medium × unknown | Goal checked by the tester's evidence kinds (screenshot) when no automated test fits |
| Multi-client generated agents | medium × low | Edit `kit/` source only; generators carry it |

### Options
#### Option 1 — Instruction only
- Makes easy: one edit to `light-developer.md` and `light-implement`.
- Makes hard: proving it happened; nothing to review.
- Cost and risk: very low cost; high risk of silent test-after.
- Reversible: yes.
- Evidence needed: none.
- Recommendation: insufficient alone.

#### Option 2 — Goals in the plan + logged cycles + goal-check table (recommended)
- Makes easy: the user's full loop — goals before code, red/green lines, final goal check; reviewer can verify from the trail.
- Makes hard: plan template and tech lead get heavier; more developer output.
- Cost and risk: edits to plan template, 50-implementation template, developer, implement, tech-lead, review checklist; risk of R-012 drift → single canonical text.
- Reversible: yes (profile switch).
- Evidence needed: one real request run with it to measure token delta and usefulness.
- Recommendation: yes, with the `TDD: on | off` switch and `n/a` kinds.

#### Option 3 — Hook-enforced test-first
- Makes easy: hard guarantee.
- Makes hard: language-agnostic detection of "test file" vs. source; Markdown-only tasks; easy to game (empty test first); blocks legitimate work.
- Cost and risk: high build and maintenance cost; brittle across stacks.
- Reversible: yes, but noisy.
- Evidence needed: proof that Option 2 is ignored in practice.
- Recommendation: no, revisit only if Option 2's logs show test-after.

#### Option 4 — Separate tester writes tests first, developer makes them pass
- Makes easy: real independence between test and code.
- Makes hard: two agents per cycle → many calls, contrary to 059; handoff overhead; KISS of process lost.
- Cost and risk: high tokens; slow.
- Reversible: yes.
- Evidence needed: token cost per cycle.
- Recommendation: no as default; possible later for `full` workflow.

### Assumptions
| Assumption | Verify by |
|---|---|
| Logged red lines are honest enough without a hook | Review 2–3 requests' logs against git diffs |
| Per-task goals don't duplicate acceptance criteria uselessly | Draft goals for one past plan (e.g. 057) and compare |
| Token cost of cycles is acceptable | Compare usage of one TDD request with a similar past one |
| Most kit tasks need `n/a` | Count task kinds in the last 10 plans |

### Open questions
| Question | Proposed default |
|---|---|
| Who writes per-task goals: tech lead in the plan, or developer at task start? | Tech lead in `40-plan.md`; developer may add, never drop |
| Default of the switch for existing projects after upgrade? | `on`, with `n/a` kinds for non-code tasks |
| Apply TDD to review fixes too? | Yes for behaviour findings; no for wording/style |

### Next step
Open a request with `light-request` for Option 2 (goals in plan, red/green log, goal-check table, `TDD` profile switch, `n/a` kinds), touching `kit/agents/light-developer.md`, `kit/skills/light-implement/SKILL.md`, `kit/agents/light-tech-lead.md`, `kit/templates/40-plan.md`, `kit/templates/50-implementation.md`, `kit/templates/project-profile.md`, `kit/skills/light-review-checklist/SKILL.md`. Reason: cheapest option that makes the whole loop visible and reviewable; hook enforcement only if the logs show it is ignored.

## Round 2 — 2026-12-05
Idea: "Test-first for every single test makes a task slow. Is there a better TDD for AI, balancing test cases, speed and quality?"

### Framing
- Job: keep what TDD gives (tests that prove the goal, minimal code, nothing shipped unproven) without paying one write → run → fix loop per test.
- Affected people: users (wait time, token bill); developer agent (calls, context growth); reviewer and tester (what they can trust).
- Success: per task, at most ~3 test runs on the happy path; every goal covered by a test seen failing at least once; no extra code a goal doesn't require; cost tracked in `usage:` comparable to a non-TDD request.
- Constraints: keep round 1's goals and goal check; one commit per task; R-009 (every assertion can fail); R-013; no hook enforcement for now.
- Hidden assumptions: the slow part is the number of loops, not the test runtime (**believed** — for an AI, each loop is a model turn that re-reads the session; runtime of `npm test` here is small, 17 test files); a human's TDD reasons (design feedback from tiny steps) apply to an AI (**unknown** — an AI can hold the whole task at once, so its value is mostly *proof* and *scope control*, not design discovery).

### Questions and answers
Count: 12 (setting 10-20 from profile)

| # | Question | Current behavior | Expected change | Security |
|---|---|---|---|---|
| 1 | What does TDD buy an AI that it doesn't buy a human? | none — new capability | Treat it as two guards: proof (each test fails without the code) and scope (code limited to what tests demand). Drop the "tiny steps" ritual. | ok |
| 2 | Can all tests of a task be written first, in one batch? | Developer writes tests "alongside the code" (`kit/agents/light-developer.md:15`). | Yes: write the whole test list for the task's goals, run once → all must fail for the expected reason (one red run). | ok |
| 3 | Can the code then be written in one pass? | n/a | Yes: implement to make the batch green, then iterate only on the tests still failing. | ok |
| 4 | How is "fails for the right reason" checked in a batch? | Not recorded. | Red run output summarized per test in one table: test · goal · failure reason. A test failing on an import/syntax error doesn't count as red. | ok — redact output (`kit/agents/light-tester.md:38`) |
| 5 | Should cycle depth depend on task level? | Tasks carry `level:` easy, medium or hard (`kit/templates/40-plan.md:17`, `kit/skills/light-model-routing/SKILL.md`). | easy → test with the code, one red check against the unchanged code before commit; medium → batch red/green; hard → batch red, then green goal by goal. | ok |
| 6 | Who writes the tests: same agent or another? | Developer writes; tester adds missing ones later. | Same developer by default (no extra call). Optional for `hard`: a separate cheap call writes tests from goals without seeing the code, to avoid tests that mirror the implementation. | ok |
| 7 | Can a cheaper model write or run tests? | `models.json` tiers exist, all empty here (`.light-kit/models.json`). | Test-list drafting rated `easy` when goals are precise; implementation keeps the task's level. | ok |
| 8 | How to cut test runs per loop? | Profile: focused test file, then `npm test` when practical (`.light-kit/project-profile.md:23`). | Each loop runs only the task's test file; the full suite runs once, before commit (R-015). | ok |
| 9 | How many tests per goal? | No guidance. | One test per goal by default; table-driven cases for input variations; edge cases only from the request's listed edge cases. No coverage target. | ok |
| 10 | When to stop iterating? | Model routing escalates when work fails (`light-model-routing`). | Cap: 3 green attempts per task; then escalate model tier or report to the orchestrator, never loosen the test. | ok |
| 11 | Can "seen failing" be proven after the fact instead of before? | Tester's bug-fix evidence: fails on base, passes on head (`kit/agents/light-tester.md:33`). | Yes, as an alternative for easy tasks: run the new tests with the change stashed (`git stash` of source only) → must fail. One run, same proof. | ok |
| 12 | Is a test-list review before code worth a call? | none | Only for `hard` tasks: the test list (names + goals) is shown in the log; reviewer checks it later rather than a blocking extra call. | ok |

### Directions
| Direction | What it surfaced | Options |
|---|---|---|
| Actors | The real cost bearer is the user's wait and token bill; the reviewer is the one who needs proof | Optimize for proof in the log, not for ritual |
| Journey and lifecycle | Loops happen per task and again per review fix | Batch both; review fix = one failing test + fix |
| Alternatives | Classic per-test TDD; batch test-first; test-after + base-commit failure proof; mutation testing; property-based tests | Batch test-first (medium/hard), test-after + base proof (easy) |
| Solution shape | Synchronous loop in one agent vs. two agents (tester writes, developer passes) | Single agent default; two agents only for hard |
| Scale and cost | 10 goals → classic TDD = ~20 runs/turns; batch = ~2–4 | Batch; cap iterations |
| Failure and misuse | Batch red hides tests that fail for wrong reasons; one-pass code over-builds; agent weakens tests to go green | Per-test failure reason; reviewer checks for code no test needs; tests frozen after red unless goal changes |
| Second-order effects | Less granular history; harder to see design steps; review relies on the red table | Red table + goal-check table are the audit trail |
| Precedent | ATDD / outside-in (acceptance tests first), "test list" (Kent Beck), mutation testing, characterization tests | Goals = acceptance tests; unit tests only where logic branches |

### Cases the user did not mention
| Case | Impact × uncertainty | Proposed default |
|---|---|---|
| Test passes on the first run (before any code) | high × medium | Not a valid test of new behaviour: rewrite or drop, log why |
| Batch code over-builds beyond tests | high × medium | Reviewer flags code no test or goal requires |
| Agent weakens a test to go green | high × medium | Tests frozen after red; changing one needs a logged goal change |
| Slow or flaky suite | medium × unknown | Focused file per loop, full suite once |
| Many goals in one task | medium × low | Sign the plan task is too big: tech lead splits it |
| Markdown-only tasks | high × low | Round 1's `tdd: n/a — <kind>` stays |

### Options
#### Option A — Batch test-first ("test list → one red → green")
- Makes easy: ~3 runs per task; keeps proof (red table) and scope (code limited to tests).
- Makes hard: spotting a test that fails for the wrong reason (needs the failure reason column).
- Cost and risk: low; instruction + log format change.
- Reversible: yes.
- Evidence needed: run time and tokens on one real request vs. a past similar one.
- Recommendation: default for `medium` tasks.

#### Option B — Level-tiered TDD (A as the core)
- easy → code + tests together, then one proof run with the source change stashed (tests must fail); medium → Option A; hard → batch red, then green goal by goal, optional independent test-writing call.
- Makes easy: spends effort where risk is; reuses existing `level:` ratings.
- Makes hard: three modes to explain and keep worded identically (R-012).
- Cost and risk: low–medium.
- Reversible: yes.
- Evidence needed: whether `level:` ratings are reliable enough to drive it.
- Recommendation: **recommended** — best balance of test quality, speed and cost.

#### Option C — Classic per-test TDD (round 1)
- Makes easy: finest proof and smallest steps.
- Makes hard: speed; ~2 model turns per test.
- Recommendation: only on request for a specific hard task.

#### Option D — Test-after with mutation or base-commit proof only
- Makes easy: fastest.
- Makes hard: tests are shaped by the code (confirm what was built, not what was asked); weak scope control.
- Recommendation: only for easy tasks, as part of B.

### Assumptions
| Assumption | Verify by |
|---|---|
| Loop count, not test runtime, drives the time | Compare usage of one task done classic vs. batch |
| An AI writes a correct test list without seeing the code | Spot-check the red table of 2–3 tasks: wrong-reason failures count |
| `level:` ratings are stable enough to pick the mode | Review levels in the last 10 plans against actual effort |
| Stashing source changes gives a clean "before" state | Try it on one easy task in this repo |

### Open questions
| Question | Proposed default |
|---|---|
| Adopt the level-tiered mode (B) instead of round 1's per-test cycle? | Yes |
| Independent test-writing call for hard tasks: on by default or opt-in? | Opt-in (extra cost) |
| Iteration cap before escalating | 3 green attempts per task |

### Next step
Run a small experiment before a request: apply Option B by hand to the next real request with 2–3 code tasks, record `usage:` and the red/goal tables, and compare with a similar past request. Then open a request with `light-request` merging round 1 (goals, goal check, profile switch, `n/a` kinds) with B's modes. Reason: the speed gain is believed, not measured; one run tests it cheaply and reversibly.
