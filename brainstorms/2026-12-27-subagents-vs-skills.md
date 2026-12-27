---
step: brainstorm
runs:
  - agent: light-brainstormer
    part: round 1
    model: claude-opus-5-6
    thinking: medium
    level: unknown
usage:
  - step: round-1
    tokens: 16 input · 594,600 cache read · 124,917 cache write · 13,544 output · 733,077 total
    time: 5m 15s
  - step: total
    tokens: 16 input · 594,600 cache read · 124,917 cache write · 13,544 output · 733,077 total
    time: 5m 15s
---

# Brainstorm — Convert subagents to skills?

Date: 2026-12-27
Status: exploring

## Original idea
"it seems sub agents is not a good ideas. For exemple in project /Users/light/Documents/code/ai-it-team. Sub agent are generally not invoke and it usually stay with light-orchestrator agent. Is it better to convert subagent to skills ?"

## Round 1 — 2026-12-27
Code at: bf4b4f0a3f535d731ae199e633bc590f0c639199
Depth: full
Request: none

Note: the installed kit (`~/.claude`, `~/.light-kit`) is newer than this checkout. The `context: fork` header of `light-brainstorm` and the `light-tdd` skill exist only in the installed copy; branches `feat/060` to `feat/067` exist beside `main`. File references below are to `main` unless marked installed.

### Framing
- Job: get each role's expertise applied to the work, at a sensible cost, with records that say what really happened. "Subagent or skill" is a means.
- Affected people: users running requests in Claude Code; users of the other clients (no parallel subagents in Copilot and Cursor, `docs/installation.md:102`); readers of `specs/` who trust the `runs:` header; the kit maintainer.
- Success: (1) the written workflow matches what runs; (2) reviews stay independent of the author; (3) cost per request does not rise; (4) usage records tell a real subagent from a role played in the main session.
- Constraints: dependency-free; safety hooks unchanged; four clients supported; existing installs upgrade cleanly.
- Hidden assumptions:
  - "Subagents are generally not invoked": **true for the working roles, false for the reviewers and the brainstormer** (table below).
  - "Staying in the main session is a failure": **not shown**. The recorded reason is that the session already holds the context.
  - "Skills would be invoked more reliably": **unverified, and the counts do not support it** (Q5).

Evidence, from the subagent records Claude Code keeps for ai-it-team (278 runs since 2026-10-31):

| Agent | Runs, all time | Runs since 2026-11-30 | Last run |
|---|---:|---:|---|
| light-reviewer | 98 | 21 | 2026-12-27 |
| light-security-reviewer | 21 | 6 | 2026-12-06 |
| light-brainstormer | 26 | 21 | 2026-12-27 |
| light-developer | 29 | **0** | 2026-11-29 |
| light-tester | 23 | **0** | 2026-11-29 |
| light-tech-lead | 17 | **0** | 2026-11-29 |
| light-tech-writer | 10 | **0** | 2026-11-29 |
| light-architect | 3 | **0** | 2026-11-27 |
| light-product-owner, light-business-analyst | 1 each | **0** | 2026-11-13 |
| light-ux-designer | 0 | **0** | never |

The other 49 runs are built-in or other agents (Explore 35, Plan 9, web-fetch 4, general-purpose 1).

### Questions and answers
Count: 13 used (setting 10-20 from profile)

| # | Question | Current behavior | Expected change | Security |
|---|---|---|---|---|
| 1 | Which agents really run as subagents? | See the table: reviewers and brainstormer only, since 2026-11-30. | Treat the two groups differently instead of converting all. | ok |
| 2 | Why do the working roles stay in the main session? | Recorded reasons: "spawning cold agents would re-derive it" (ai-it-team `specs/121-css-motion-backgrounds/10-understanding.md:83`), "a cold subagent would re-read it" (`138-…:81`), "would re-learn context and risk drift" (`116-…:96`). Why it became total after 2026-11-29 is unknown. | Accept it: make the main session the documented default for these roles. | ok |
| 3 | What does the kit tell it to do? | Workflows give an `agent:` to every step (`kit/workflows/standard.md`); orchestrator step 3 asks for subagents only for discover, verify-and-review and conclude. So plan and implement inline is allowed; discover, tester and conclude inline departs from the text. | Each workflow step states how it runs: in the session or as a subagent. | ok |
| 4 | Are the records truthful? | No. `agent-skill-usage.mjs` counts an agent when a `runs:` header names it, even without a call. Requests 143, 144, 146, 148 and 152 credit light-tech-lead and light-developer although neither has run as a subagent since 2026-11-29. Some headers do say "performed inline" (136, 137). | Record the mode of each run (session or subagent) and count them separately. | ok |
| 5 | Would skills be invoked more? | Not evident. Over 86 tracked ai-it-team requests: light-discovery 3, light-plan 1, light-tech-debt 9, light-commit 14, light-review-checklist 29, light-review-cycle 34. Counts may miss some uses. | Do not rely on description-based selection; the workflow step names the file to load. | ok |
| 6 | What would a conversion lose for reviewers? | A subagent starts without the author's reasoning, and `light-reviewer` has only read and search tools (`kit/agents/light-reviewer.md`). An inline skill shares the author's context and tools. | Keep reviewers as subagents. | rejected: turning the security reviewer into a step the author performs — it weakens a safety control (independent, read-only review); safe alternative: keep both reviewers as read-only subagents |
| 7 | Is independent review better in practice? | Suggestive only. Subagent reviews found a sign-out blocker (137 F-1.1), 15 numbered findings (138) and 20 (121). The inline review of 136 approved with no blocker or should-fix. Different changes, so not a fair comparison. | Run the comparison in Next step before weakening anything. | ok |
| 8 | What would the working roles lose? | Per-agent model and effort (installed: developer sonnet/high, tech-lead opus). Since they never spawn, those settings have had no effect in ai-it-team since 2026-11-29. | Say that steps run in the session use the session's model. Keep a subagent route for tasks that need another model or isolation. | ok |
| 9 | Is inline cheaper? | Unknown. Inline avoids re-reading but grows a context that every later call pays for (`kit/instructions/core.md:32`; the 2026-12-02 map puts cache read as the main cost). | Measure; spawn when context is not yet loaded or the read is broad. | ok |
| 10 | Is a skill the opposite of a subagent? | No. A skill can run inside one: installed `light-brainstorm` has `context: fork` and `agent: light-brainstormer`, and it is among the agents that do run. | Hold know-how in skills; choose the execution mode separately. | ok |
| 11 | How much of the roles is already in skills? | Discovery, plan, implement, tech-debt, review-checklist and review-cycle skills exist. Agent files are short role texts pointing to them. | Move remaining role text into the step skills; do not create eight new role skills. | ok |
| 12 | What breaks if agent files are removed? | Names appear in all five workflows, `artifact-header.mjs`, `core.md`, docs and eight test files (165 matching lines in all). Users may call roles by name. | Keep names as role labels first; remove files only in a later major version. | ok |
| 13 | Is a tester still needed as a subagent? | `tdd: independent` tasks want tests written from the goals alone, before code (installed orchestrator step 3). | Subagent for those tasks; running suites stays in the session. | ok |

### Directions
| Direction | What it surfaced | Options |
|---|---|---|
| Actors | The main session does the work; auditors of `specs/` are misled; other clients already run one after another. | Honest records; session-first default |
| Journey and lifecycle | A request that follows a brainstorm starts with context loaded; a fresh or resumed session does not, so a subagent's fresh start costs less there. | Choose by whether context is loaded |
| Alternatives | Do nothing; force subagents; convert all; split by purpose; forked skills. | Options 1 to 4 |
| Solution shape | Know-how (skill) and execution (session, subagent) are separate choices that the kit currently joins in `agent:`. | A mode per step |
| Scale and cost | Small changes: a handoff costs more than it saves. Very large ones: the main context fills and isolation pays. | Subagent as an exception with triggers |
| Failure and misuse | Pre-mortem: everything becomes a skill, the author approves its own work, a security defect ships. Or skills are listed and never loaded. | Keep reviewers; name the skill in the step |
| Second-order effects | Fewer agent files to maintain; per-agent model settings lose meaning; old usage totals stay inflated. | Note the change date in the usage docs |
| Precedent | 041 made the roster dynamic; 053 added counting from headers (origin of Q4); 059 asked for subagents on read-heavy steps; the 2026-12-07 map proposes isolating reads. In other fields, an auditor is separate from the bookkeeper. | Extend these |

### Cases the user did not mention
| Case | Impact × uncertainty | Proposed default |
|---|---|---|
| The author reviews its own security-sensitive change | high × low | Reviewers always run as subagents where the client has them |
| Records claim agents that never ran | high × low | Fix first; it hides the very problem raised here |
| Subagent calls logged under the wrong request: 22 Agent calls after 2026-11-30 sit in the log of 098, two of them made during 137 | medium × low | Treat as a separate defect; finish or close 098, then check request selection |
| Very long request fills the main context | high × medium | Allow a developer subagent for an isolated, fully planned task |
| Parallel independent tasks | medium × medium | Same exception |
| Clients without subagents | medium × low | Review runs as a separate pass and is recorded as not independent |
| Upgrade of existing installs | medium × medium | Keep agent files for one version, marked optional |
| Concurrency, permissions | relevant | Subagents keep restricted tools; no two writers on the same files |
| Empty state, first run, offline, accessibility, localization, deletion of user data | not relevant | No end-user surface or stored user data changes |

### Options
#### Option 1 — Keep the design, fix the records only
- Makes easy: small change; reveals real behavior in every project.
- Makes hard: workflows still promise agents that do not run.
- Cost and risk: low.
- Reversible: yes.
- Evidence needed: none.
- Recommendation: do it as the first part of Option 3.

#### Option 2 — Convert every agent to a skill
- Makes easy: one mechanism, same on all clients.
- Makes hard: independent review, read-only tools, brainstorm isolation, parallel review.
- Cost and risk: high; removes the part that works.
- Reversible: with effort (breaking change to generated files).
- Evidence needed: proof that inline review finds as much.
- Recommendation: rejected; it weakens the security review (Q6).

#### Option 3 — Split by purpose
- Shape: **subagents** for independence or isolation (reviewer, security reviewer, brainstormer, tester for `tdd: independent`). **Skills in the main session** for tech-lead, developer, architect, tech-writer, product-owner, business-analyst, ux-designer and routine testing. A working step becomes a subagent only on a trigger: context not loaded and a broad read, parallel isolated tasks, or a different model needed.
- Makes easy: the documents match practice; expertise is loaded explicitly; fewer files later.
- Makes hard: two modes to explain; working steps run on the session's model.
- Cost and risk: medium; workflows, hook, core text, docs and tests change.
- Reversible: yes while agent files are kept.
- Evidence needed: cost of inline against subagent (Q9); whether step skills get loaded when named.
- Recommendation: **preferred**.

#### Option 4 — Force subagents for every step
- Makes easy: small main context, per-role models, real separation.
- Makes hard: each role re-reads the code and the artifacts must carry all context.
- Cost and risk: medium to high; the orchestrator already declines this with stated reasons.
- Reversible: yes.
- Evidence needed: a cost comparison showing isolation wins.
- Recommendation: not by default; only through Option 3's triggers.

Trade-off: Option 3 gives up per-role models on working steps in exchange for continuity, and keeps separation where it protects quality.

### Assumptions
| Assumption | Verify by |
|---|---|
| Inline working steps cost no more than subagents | Compare 2-3 similar requests before and after 2026-11-30, counting subagent records too |
| Independent review finds more than self-review | Review 3 past diffs both ways and compare confirmed findings |
| Naming a skill in the step makes it load | Two trial requests; check for the skill read in the tool log |
| The stop after 2026-11-29 was the model's choice, not a kit or client change | Compare the kit version, model and client version of sessions on either side |

### Open questions
Defaults are adopted until the user answers.

| Question | Proposed default |
|---|---|
| Keep reviewers and brainstormer as subagents and move the working roles to skills (Option 3)? | Yes |
| Remove the working agents' files now or later? | Later: keep them one version, then remove in a major version if unused |
| Accept that working steps run on the session's model? | Yes, with the subagent trigger for exceptions |

### Next step
Open a `standard` request for Option 3 in two parts: (1) record session or subagent for each run and stop counting header credits as agent calls; (2) give each workflow step its mode and named skill, keeping all agent files. Start by settling which branch holds the installed version, since `main` is behind it. Removing agent files is the only step that is expensive to reverse; decide it after the records have been honest for some requests.
