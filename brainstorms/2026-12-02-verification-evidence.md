# Brainstorm — Verification evidence by change type (UI screenshots, backend API and more)

Date: 2026-12-02
Status: exploring

## Original idea
in 60-conclusion.md "## Verification evidence", I expect to see screenshot evidence if there is any changes in UI. For backend api, i want some evidence but i don't have any ideas. Propose me some more type of evidence

## Round 1 — 2026-12-02
### Framing
- Job: let a reader of `60-conclusion.md` see *proof* that each change works, in a form that fits the change (UI, API, data, CLI, config…), not only "tests pass".
- Affected people: the user reviewing a request; a reviewer or teammate reading the conclusion later; the tester and tech-writer agents who must collect and write it; projects of any stack that install the kit.
- Success: every acceptance criterion in a conclusion points to at least one piece of evidence a reader can inspect or re-run; a UI change has before/after screenshots; an API change has request/response proof; no evidence file leaks secrets or personal data.
- Constraints: kit stays dependency-free (`.light-kit/project-profile.md`); works across clients and stacks; evidence must be real ("Never mark something verified that you did not run", `kit/agents/light-tester.md`).
- Hidden assumptions: the agent can capture screenshots (believed — depends on client: browser tools, Playwright in the target project; none in the kit); the target app can be run locally (unknown per project); binary files committed to `specs/` are acceptable (unknown).

### Questions and answers
Count: 14 (setting 10-20 from profile)

| # | Question | Current behavior | Expected change | Security |
|---|---|---|---|---|
| 1 | What does the conclusion template ask for under Verification evidence? | Empty heading, no guidance (`kit/templates/60-conclusion.md`). | Template gives an evidence table: acceptance criterion → evidence type → artifact/command → result. | ok |
| 2 | Who collects evidence, who writes it? | Tester reports "exact commands and results" into `50-implementation.md` (`kit/agents/light-tester.md`); tech-writer copies "verification evidence" into the conclusion (`kit/agents/light-tech-writer.md`). No type guidance. | Tester collects typed evidence per change kind; tech-writer only links/summarises it. | ok |
| 3 | Is the section name used consistently? | No: request 055 wrote `## Verification` instead (`specs/055-brainstorm-self-questions/60-conclusion.md:40`). | Keep the template heading; a check can flag a missing or renamed section. | ok |
| 4 | How is the change kind (UI / API / data / CLI / docs) known? | Not recorded anywhere; unknown per request. | Plan (`40-plan.md`) tags each task's surface; evidence menu is chosen from it. | ok |
| 5 | What evidence fits a UI change? | none — new capability (no screenshot tooling in `kit/`). | Before/after screenshots per changed screen; key states (empty, error, loading); mobile + desktop width when layout changes; short recording for multi-step flows; optional accessibility scan output. | ok |
| 6 | What evidence fits a backend API change? | none — only test counts today. | See **Evidence menu** below: request/response transcripts, contract diff, error/auth cases, AC→test mapping, data before/after. | ok |
| 7 | Where are screenshots and outputs stored? | none — new capability. | `specs/<NNN-slug>/evidence/` with descriptive names, linked from the conclusion. | ok |
| 8 | Can evidence leak secrets or personal data? | Text writes are scanned by `block-secrets-in-writes`; images are, I believe, not inspectable by it (unverified). | rejected: raw screenshots/response dumps of real environments — may show tokens, cookies, emails, customer data. Safe alternative: capture only local/test data with seeded fake users, redact `Authorization`, cookies and keys in transcripts, keep only relevant headers, crop screenshots; tester states "test data only" per item. | rejected → safe alternative used |
| 9 | Can evidence be captured from production or staging? | none. | rejected: calling production/staging with real credentials to gather evidence — widens access and may expose user data. Safe alternative: local or dedicated test environment only. | rejected → safe alternative used |
| 10 | What if the agent cannot capture a screenshot (no browser tool, app won't start)? | none. | Record `not captured — <reason>` plus the substitute (component test, DOM snapshot, manual steps for the user). Never fake or describe an image that was not taken. | ok |
| 11 | Should evidence be re-runnable? | Commands are listed only when the tester remembers (`kit/templates/50-implementation.md` "commands run and results"). | Each text evidence item records the exact command; optionally a `evidence/verify.sh` that reproduces the API checks. | ok |
| 12 | How large may evidence get (repo bloat)? | unknown. | Cap per request (e.g. images ≤ 500 KB each, prefer PNG/WebP, crop); recordings only on request. | ok |
| 13 | Is evidence required or advisory? | Advisory by wording only. | Profile setting decides: per change kind `required | advisory | off`; default UI screenshot = required, API transcript = required. | ok |
| 14 | Does a bug fix need different evidence? | none. | Before/after proof: the reproducing test fails on the base commit and passes on head (both outputs shown). | ok |

### Evidence menu (proposed types)
| Change kind | Evidence | When it adds value |
|---|---|---|
| UI | Before/after screenshots, per changed screen | Any visible change |
| UI | State screenshots: empty, loading, error, long text | New or changed component |
| UI | Responsive pair (mobile / desktop) | Layout or CSS change |
| UI | GIF/short recording of the flow | Multi-step interaction |
| UI | Accessibility scan (axe/Lighthouse) summary | New screens, forms |
| UI | Visual-regression diff image | Project already has snapshot tests |
| API | Request/response transcript (curl/HTTPie): method, URL, status, relevant headers, body excerpt — redacted | Every new or changed endpoint |
| API | Negative cases: 400 validation, 401/403 auth, 404, 409 conflict | Every endpoint with input or auth |
| API | Permission matrix: role × endpoint → expected/actual status | Auth or role changes |
| API | Contract diff: OpenAPI/GraphQL schema before → after, breaking-change verdict | Public or shared API |
| API | AC → test name → result table (+ changed-line coverage) | Always; replaces bare "N tests pass" |
| API | Idempotency / concurrency: same request twice, parallel calls | Writes, payments, queues |
| Data | Migration up + down output; schema diff; row before/after query on test DB | Schema or data changes |
| Async | Emitted event/message payload, job log line, captured email in a sandbox inbox | Side effects |
| Ops | Structured log line / trace id for the call; metric or health-check output | New logging, monitoring, config |
| Perf | Latency p50/p95 or query plan before/after | Only when performance is a stated goal |
| CLI / hooks (this kit) | Terminal transcript of the command or hook output, exit code | CLI, hook, generator changes |
| Bug fix | Failing test on base commit + passing on head | Every fix |
| Docs | Rendered output or link check result | Docs-only changes |

### Directions
| Direction | What it surfaced | Options |
|---|---|---|
| Actors | User reviews; tester collects; tech-writer summarises; reviewer checks AC coverage; future reader audits; an attacker benefits from leaked tokens in transcripts. | Tester owns capture; reviewer checks coverage. |
| Journey and lifecycle | Before-state must be captured *before* implementation (base commit), or reproduced later from `base_commit` in `status.md`. Evidence outlives branches; images rot when UI changes again. | Capture "before" at plan time or from base commit. |
| Alternatives | Do nothing (test counts); link to CI artifacts; PR description only; manual user check. | Guidance-only vs. stored files. |
| Solution shape | Manual (agent follows menu) vs. assisted (verify script) vs. enforced (hook checks the table). | Start manual, add check later. |
| Scale and cost | 10x requests → repo bloat from images; 0.1x → overhead not worth it for docs changes. | Per-kind `off`, size cap. |
| Failure and misuse | Fabricated evidence; screenshots of the wrong build; stale "before"; secrets in transcripts; evidence of happy path only. | Record command + commit hash per item; require one negative case for API. |
| Second-order effects | Longer conclusions, more tokens; projects without a runnable app can't comply; may push teams to add Playwright. | Allow `not captured — reason`. |
| Precedent | PR templates with "Screenshots" section (GitHub); API contract tests (Pact); this kit's own `50-implementation.md` verification section. | Reuse the AC-mapping idea. |

### Cases the user did not mention
| Case | Impact × uncertainty | Proposed default |
|---|---|---|
| Secrets / PII in screenshots or response bodies | high × medium | Test data only, redact headers, crop; tester confirms per item. |
| No way to capture (headless client, app needs services) | high × high | `not captured — reason` + substitute evidence. |
| Fabricated or stale evidence | high × medium | Each item records command or capture method + commit hash. |
| Repo bloat from images | medium × medium | Size cap, crop, no video by default. |
| "Before" state no longer available | medium × medium | Rebuild from `base_commit`, or capture at plan time for UI tasks. |
| Mixed requests (UI + API) | medium × low | Menu applied per task surface, not per request. |
| Docs-only / refactor requests | low × low | Test result + "no behavior change" statement suffices. |
| Accessibility regressions | medium × medium | Scan only for new screens/forms. |
| Localization / dark mode variants | low × medium | Only when the change touches them. |

### Options
#### Option 1 — Guidance only (template + agent instructions)
- Makes easy: zero code; immediate; works in every client.
- Makes hard: nothing enforces it; quality depends on the agent.
- Cost and risk: low; risk of uneven evidence.
- Reversible: yes.
- Evidence needed: whether agents follow it across 3–5 requests.
- Recommendation: minimum baseline.

#### Option 2 — Evidence folder + AC-mapped table (Option 1 plus structure)
- Makes easy: each AC traceable to a file or command; screenshots have a home (`specs/<NNN>/evidence/`).
- Makes hard: binary files in git; redaction discipline.
- Cost and risk: low–medium; leak risk mitigated by test-data rule.
- Reversible: yes (folder can be dropped).
- Evidence needed: typical image sizes; whether users want images in git.
- Recommendation: **recommended start.**

#### Option 3 — Profile-driven requirements + check hook
- Makes easy: per-project policy (`## Evidence` in project profile: UI screenshot required, API transcript required…); hook flags a conclusion whose table misses a required kind or links a missing file.
- Makes hard: hook must infer change kind; false positives; more kit code and tests.
- Cost and risk: medium.
- Reversible: yes via `hooks.<name>: off`.
- Evidence needed: Option 2 used on a few requests first.
- Recommendation: second step, after Option 2 proves the format.

#### Option 4 — Executable evidence (verify script re-run by reviewer/CI)
- Makes easy: evidence is reproducible, not just a claim.
- Makes hard: needs a runnable environment; stack-specific.
- Cost and risk: medium–high.
- Reversible: yes.
- Evidence needed: how many target projects can run locally.
- Recommendation: optional per project, not default.

### Assumptions
| Assumption | Verify by |
|---|---|
| Agents in target clients can take screenshots | Check one Claude Code and one Copilot session with a browser tool or project Playwright. |
| Users accept images committed under `specs/` | Ask (open question 1). |
| `block-secrets-in-writes` does not scan images | Read `kit/hooks/checks/block-secrets-in-writes.mjs`. |
| AC are numbered consistently enough to map | Sample `10-understanding.md`/`40-plan.md` of recent requests. |

### Open questions
| Question | Proposed default |
|---|---|
| Store screenshots in git under `specs/<NNN>/evidence/`, or only link to an external location? | In git, cropped, ≤ 500 KB each. |
| Required or advisory by default? | Required for UI screenshot and API transcript; advisory for the rest; `not captured — reason` allowed. |
| Enforce with a hook now (Option 3) or later? | Later, after 3 requests use Option 2. |

### Next step
Open a request (`light-request`) for Option 2: evidence table in `kit/templates/60-conclusion.md`, evidence menu + redaction rule in `light-tester` and `light-tech-writer`, `evidence/` folder convention, optional `## Evidence` profile setting. It is cheap, reversible, and tests the assumption that agents can capture the evidence before any hook enforces it.

## Round 2 — 2026-12-02
Idea: when the **Verification evidence** of a conclusion shows a bug, or proves an acceptance criterion or the goal is not met, the developer must fix it before the request is done.

### Framing
- Job: no request reaches `state: done` while its own evidence says it does not work.
- Affected people: the user, who reads the conclusion and trusts `done`; the developer, who fixes; the tester, who captures and re-captures; the reviewer, who approves; the tech-writer, who would otherwise copy a failure into a finished report.
- Success: every evidence row is `pass` or an accepted `not captured — <reason>` on the final commit; a failing row either loops back to a fix or is escalated to the user, never silently concluded.
- Constraints: no push; never edit `.light-kit/hooks/`; bounded loop (review turns); no evidence from production or staging; evidence is never edited to pass.
- Hidden assumptions:
  - "the developer fixes every evidence failure": believed. A missing capture is the tester's job, and a criterion that was wrong is a spec question (R-013).
  - "the evidence is right when it shows a failure": unknown. A capture can be wrong (environment down, stale build).
  - "the failure is visible only in the conclusion": false. The tester logs it in `50-implementation.md` during verify, before the conclusion is written.

### Questions and answers
Count: 16 (setting 10-20 from `.light-kit/project-profile.md`)

| # | Question | Current behavior | Expected change | Security |
|---|---|---|---|---|
| 1 | What counts as an evidence failure? | Not defined. The tech-writer copies the result text (`kit/agents/light-tech-writer.md:15`). | Any of: a result that is `fail` or contradicts the criterion; `not captured — no evidence recorded` for a required kind; evidence whose commit is older than the last change to what it covers (stale). | ok |
| 2 | Where is it detected first? | The tester reports failures as review-cycle findings (`kit/agents/light-tester.md:13`), but nothing ties an evidence row to a finding. | Each failing evidence line in `50-implementation.md` becomes a finding `F-n.m [blocker]` that names its AC. The existing loop then handles it. | ok |
| 3 | When in the workflow? | Order in standard: verify-and-review → fix → rules → conclude (`kit/workflows/standard.md`). The conclusion comes after the last fix, so nothing follows it. | Check before conclude: no open evidence finding and no failing row on the final commit. Otherwise do not start the conclusion. | ok |
| 4 | Does the developer handle it with a new mechanism? | The developer fixes review-cycle findings only (`kit/agents/light-developer.md`). | No new mechanism: an evidence failure is a review-cycle finding. Fix, commit, `status: fixed (<hash>)`. | ok |
| 5 | Who fixes which kind of failure? | No split. | By cause: wrong behavior → developer; missing or stale capture → tester re-captures; criterion wrong or incomplete → orchestrator asks the user (the developer never widens scope). | ok |
| 6 | Does the evidence get re-captured after a fix? | Turn 2+ reviews the fixes; "the tester's verification still has to pass" (`kit/skills/light-review-cycle/SKILL.md`). No re-capture rule. | The tester re-captures every row whose criterion's files changed since its commit, and logs the new line with the new commit. The old line stays, marked superseded. | ok |
| 7 | How many loops? | Review turns, default 1; escalation when turns run out (`light-review-cycle`). | Evidence failures use the same turns. When the turns run out, the existing escalation applies: open evidence findings are listed and the user decides. | ok |
| 8 | Can a review still "approve" while evidence fails? | Stop early on `Verdict: approve`. The checklist does not read evidence (`kit/skills/light-review-checklist/SKILL.md`). | New checklist item: every AC has passing evidence on the head commit. An open evidence blocker forbids `approve`. | ok |
| 9 | What does status say when a failure stays open? | `state: done` is set at conclusion regardless (056 `status.md`). | `state: blocked` with the open findings in `Blockers`, until the user accepts, adds a turn, or opens a follow-up. | ok |
| 10 | Direct workflow (no tester, orchestrator concludes)? | `kit/workflows/direct.md` has review → fix → conclude by the orchestrator. | The orchestrator applies the same check before its short conclusion. | ok |
| 11 | What if the evidence itself is wrong (environment down, wrong build)? | unknown. Not covered. | The developer may mark the finding `declined (evidence wrong: <reason>)`. The tester re-captures, and the reviewer agrees in the next round (the existing decline rule). | ok |
| 12 | Can "fixing" mean changing the evidence? | Nothing forbids it. The tech-writer must not reword it (`light-tech-writer.md:15`). | rejected: developer edits or deletes evidence files or result text to make a row pass — falsifies verification and hides a defect from the user. Safe alternative: evidence files and lines are written only by the tester. The developer changes code and tests only. A superseded line is kept, never removed. | rejected: falsifying evidence hides a defect; tester-only evidence, append-only lines |
| 13 | Can the tester switch to production or staging to get a passing capture? | Forbidden (`light-tester.md:38`). | no change. A failure that only reproduces outside test environments becomes `not captured — <reason>` plus an open question. | rejected: capturing on production or staging to clear a failure — exposes real data; safe alternative: test environment, or escalate |
| 14 | Regression: a fix for AC 2 breaks AC 1? | The full suite reruns; rows are not re-checked. | Re-capture covers every row whose files changed (Q6), not only the fixed AC. The full suite reruns as today. | ok |
| 15 | Enforce by hook? | No hook reads the conclusion. `kit/hooks/checks/token-usage.mjs` only fills usage. Option 3 of Round 1 was deferred. | Later: a stop check that blocks finishing while the conclusion has a `fail` row or `state: done` with an open evidence finding. Not now. | ok |
| 16 | Who judges that a screenshot "proves the goal is not met"? | No one. The tech-writer only copies. | The tester states pass or fail per row against the AC wording. The reviewer re-reads the artifacts (Q8). The user can reopen the request from the conclusion. | ok |

### Directions
| Direction | What it surfaced | Options |
|---|---|---|
| Actors | Fixer depends on cause (developer, tester, user). The tech-writer must not be the one to discover failures: it runs last and cannot fix. | Split by cause (Q5) |
| Journey and lifecycle | Failure found at verify, fix, re-capture, re-review; turns run out, escalate; user reopens after done. | Re-capture rule; `blocked` state |
| Alternatives | Doing nothing: the user reads the table. Reusing review-cycle findings. A separate evidence gate step. A hook. | Options 1–3 |
| Solution shape | Instruction-driven loop, workflow step, or automatic check. | Options 1–3 |
| Scale and cost | Each loop costs a developer and tester run. With 10 ACs, re-capturing everything every turn is costly, so only re-capture changed rows. | Changed-rows re-capture |
| Failure and misuse | Endless loop; evidence falsified to pass; flaky capture; stale evidence from before the fix; prod capture to force a pass. | Bounded turns; append-only, tester-owned evidence; commit check |
| Second-order effects | More honest `done`; more escalations to the user; rows may get softer wording to avoid `fail`, so pass/fail must be explicit. | Explicit `pass`/`fail` result word |
| Precedent | review-cycle findings and escalation (`light-review-cycle`); `rule-checks` stop hook blocking finishing (`.light-kit/rules.md` Executable checks); CI "required checks" before merge. | Reuse findings; later a hook |

Stopped after the Precedent pass: no new cases.

### Cases the user did not mention
| Case | Impact × uncertainty | Proposed default |
|---|---|---|
| Missing capture is not a code bug | high × low | The tester re-captures; it is not a developer task. |
| Stale evidence from before the fix | high × medium | Re-capture rows whose files changed; the Commit column must be on or after the last change. |
| Criterion itself wrong | high × medium | Orchestrator asks the user; no silent scope change. |
| Evidence falsified to pass | high × low | Tester-only, append-only evidence. |
| Turns exhausted | medium × low | Existing escalation; `state: blocked`. |
| Flaky or environment-caused failure | medium × medium | Decline with reason plus re-capture; reviewer agrees. |
| Failure found by the user after `done` | medium × medium | Treated as a new defect request; rules trigger (existing). |
| Direct workflow | low × low | Orchestrator runs the same check. |

### Options
#### Option 1 — Evidence failures are review findings (instructions only)
- Makes easy: reuses the review-cycle loop, turns and escalation. Changes are limited to the tester, review-checklist, review-cycle, tech-writer and orchestrator text.
- Rule: tester turns each failing, missing-required or stale row into `F-n.m [blocker]`, re-captures after fixes, and owns evidence (append-only). Reviewer cannot approve with one open. Orchestrator does not start the conclusion while one is open; status `blocked` on escalation.
- Makes hard: nothing enforces it; relies on agents reading the instructions.
- Cost and risk: low; risk of agents skipping the check.
- Reversible: yes (text).
- Evidence needed: whether agents actually re-capture after fixes in 2–3 requests.
- Recommendation: **recommended first step.**

#### Option 2 — Explicit "evidence gate" workflow step
- Makes easy: a visible step in `standard`/`full`/`direct` workflows after `fix`: tester re-captures, orchestrator checks rows, loop back to `fix` or escalate.
- Makes hard: a new step in every workflow, and more steps to keep in sync. It partly duplicates the review loop.
- Cost and risk: medium; a second loop beside review turns can confuse turn counting.
- Reversible: yes.
- Evidence needed: whether Option 1 is skipped in practice.
- Recommendation: only if Option 1 is skipped.

#### Option 3 — Stop hook blocks `done` with a failing row
- Makes easy: hard guarantee: finishing is blocked while the conclusion or the evidence log has `fail`, or a required kind lacks evidence (Round 1 Option 3 extended).
- Makes hard: parsing free-text results, so it needs a fixed `pass`/`fail` result word; false blocks on legitimate `not captured`.
- Cost and risk: medium–high; hook work and tests; needs a stable table format first.
- Reversible: yes (config switch, R-010: every entry point reads it).
- Evidence needed: 3 requests with the table format; a fixed result vocabulary.
- Recommendation: later, after Option 1.

#### Option 4 — Reviewer re-runs evidence commands (executable evidence)
- Makes easy: catches stale or false evidence by re-running CLI/API commands on head.
- Makes hard: UI screenshots cannot be re-run, and the reviewer has no shell (seen in 056).
- Cost and risk: high; tool changes.
- Reversible: yes.
- Evidence needed: which clients give the reviewer a shell.
- Recommendation: no, for now.

### Assumptions
| Assumption | Verify by |
|---|---|
| Tester runs again after the developer's fixes | Read the fix step of the workflows and recent `50-implementation.md` (e.g. 056) for a re-verification line. |
| A fixed result word (`pass`/`fail`) is acceptable in the table | Check 056's table: results are free text today ("pass, 27/27", "failed as expected"). A mutation row "failed as expected" is a pass, so the word must be about the AC, not the command. |
| Agents respect "tester-only evidence" | Watch 2–3 requests; Option 3 later. |

### Open questions
| Question | Proposed default |
|---|---|
| You said the developer fixes every evidence failure. Should a missing or stale capture go to the tester instead, and a wrong criterion to you? | Yes: split by cause. The developer fixes behavior, the tester re-captures, and the user decides on criteria. |
| Do evidence fixes share the review turns or get their own limit? | Share the review turns; escalate when they run out. |
| When a failure stays open after the turns, what does `status.md` say? | `state: blocked` with the findings listed, not `done`. |

### Next step
Open a request (`light-request`) for Option 1:
- tester: failing, missing-required and stale rows become blocker findings, re-captured after each fix, with append-only, tester-owned evidence and an explicit pass/fail result per AC;
- review checklist: a new evidence item;
- review cycle: an evidence blocker forbids `approve`;
- orchestrator: no conclusion while one is open, `state: blocked` on escalation;
- tech-writer: stop and report instead of concluding a `fail` row.

It is text-only and reversible, and reuses the existing loop. Option 3 follows once results use a fixed vocabulary.
