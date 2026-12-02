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
