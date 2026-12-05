# Brainstorm — Reuse brainstorm work in requests, and auto-brainstorm when a request needs it

Date: 2026-12-05
Status: exploring

## Original idea
when using light-brainstorm, i think somehow the 10-understanding and 20-discovery are using, or may be there are similar works. Then user switch to light-request, these kind of work (if already done), don't need to redo.
I feel like there is a duplicate between light-brainstorm, understanding, discovery.
And also when using light-request without light-brainstorm, for some request, it's may be interesting to make a auto brainstorm before going deeper into the task

## Round 1 — 2026-12-05
### Framing
- Job: when a request follows a brainstorm, spend tokens and time only on what the brainstorm did not already settle; when a request arrives without one, widen it automatically when it needs widening, at a cost that fits the request.
- Affected people: the user (waits, pays tokens, reads three documents saying similar things); the orchestrator, tech lead and architect (their steps consume the map); reviewers of the trail (must still see where each fact came from).
- Success: after a brainstorm, `10-understanding.md` and `20-discovery.md` cite map sections instead of restating them, and discovery only verifies and fills gaps; no fact is reused without a freshness check; a request without a brainstorm gets one automatically when triage-level signals say so, sized to the request.
- Constraints: brainstorm stays usable on its own (no request needed); the map is not copied into `specs/` (light-brainstorm §4); every artifact keeps its header and its step; R-012 (same wording in every carrier); small context per call (059).
- Assumptions: overlap is real (verified, see Q1–Q4); reuse today is ad hoc, not specified (verified, Q5); auto-brainstorm already exists but is judgment-only and all-or-nothing (verified, Q8–Q9).

### Questions and answers
Count: 14 (setting 10-20 from profile)

| # | Question | Current behavior | Expected change | Security |
|---|---|---|---|---|
| 1 | Which brainstorm sections overlap `10-understanding.md`? | Framing (job, success, constraints, assumptions) ≈ Restatement + Assumptions; Open questions ≈ Open questions (with defaults); Cases not mentioned ≈ edge cases the analyst adds (`kit/templates/brainstorm.md`, `kit/templates/10-understanding.md`). | Understanding cites the map for these and only adds what changed (decisions taken, defaults adopted). | ok |
| 2 | Which overlap `20-discovery.md`? | Q&A "Current behavior" is read from the code with file refs (light-brainstorm §1) ≈ Relevant code; Precedent direction ≈ Prior requests (light-discovery step 1). | Discovery takes the map's file refs and precedent as leads, verifies them, and writes only gaps: conventions, reuse candidates, files the map did not touch. | ok |
| 3 | Does anything in the brainstorm have no downstream twin? | Directions, Options with trade-offs, Assumptions-with-test are unique to the map. | No change: these stay only in the map. | ok |
| 4 | Does "Prior requests" get searched twice? | Yes: Precedent direction (brainstorm), understanding (orchestrator step 2, `kit/agents/light-orchestrator.md:14`) and discovery step 1 all search `specs/`. | One search: brainstorm's Precedent when a map exists, else understanding; discovery reuses it and only opens folders not yet read. | ok |
| 5 | How is reuse handled today? | Ad hoc. 056 and 060 wrote "Brainstorm: done before the request; not re-run"; 060 skipped discovery as "merged into Facts from the code" (`specs/060-tdd-implementation/10-understanding.md`). No skill or agent says to do so. | Make it a written rule in the orchestrator and light-discovery, with one canonical sentence (R-012). | ok |
| 6 | How does light-request find a brainstorm done earlier in another session? | Only if the user's turns mention it (light-conversation-capture) or a request was active during the brainstorm. Nothing searches `brainstorms/`. Triage checks only "00-request.md references no brainstorm map" (`kit/skills/light-triage/SKILL.md`). | Orchestrator lists `brainstorms/`, matches by slug/title as light-brainstorm already does, and references a match in `00-request.md`; an uncertain match is named in the understanding, not used silently. | ok |
| 7 | How do we know a reused map is still true? | Map has only `Date:`; no code version. Discovery already treats earlier artifacts as stale leads (light-discovery step 2). | Map round records `Code at: <commit>`; discovery runs `git diff <commit> -- <files the map cites>` and re-reads only changed files. | ok |
| 8 | When is a brainstorm run automatically today? | Orchestrator judgment "vague, novel or high-impact" before understanding (`light-orchestrator.md:13`, `light-request`), plus triage when Ambiguity, Novelty or Impact is 2 and no map is referenced. `--questions` forces it. | Keep, but base the first call on the triage scores so it is predictable, and say in `10-understanding.md` why it ran or not (already partly required). | ok |
| 9 | Is the auto brainstorm sized to the request? | No: always the full method — 10–20 questions, 8 directions, convergence (maps here are 208–253 lines). | Add a quick depth for scores of 1: framing, 5 questions, the directions the scores point to (e.g. Failure for risk, Precedent for novelty), cases not mentioned; full depth for a 2 or `--questions`. | ok |
| 10 | Does an auto brainstorm stop the request to ask the user? | Brainstormer may ask up to three questions; orchestrator carries open questions into understanding; `direct` asks nothing. | Auto brainstorm never blocks: open questions take their proposed defaults (rule 10), listed in understanding; only `full` stops at its decision point. | ok |
| 11 | Who writes the reused part — does attribution still hold? | Rule 12: `runs:` names the agent that did the step's work. | A step built mostly from the map lists `part: reused from brainstorms/<file> §<section>` so readers see the source. | ok |
| 12 | Could a reused map carry a rejected or unsafe option into the plan? | Map records rejected options and security verdicts. | Understanding takes only the option the user chose plus security verdicts; rejected options are referenced, never copied as requirements. | ok |
| 13 | What if the user brainstormed but chose a different scope in the request? | 060: "option 2 of round 1 with option B of round 2" — the request names the subset. | Reuse only the sections of the chosen options; others are out of scope by default. | ok |
| 14 | Should the brainstormer write `10-understanding.md`/`20-discovery.md` directly inside a request? | No: it writes only the map (`kit/agents/light-brainstormer.md` Rules). | No change recommended (see Option C): keeps one owner per artifact. | ok |

### Directions
| Direction | What it surfaced | Options |
|---|---|---|
| Actors | User pays twice; tech lead re-reads code the brainstorm read; reviewer needs traceability. | Cite, don't copy. |
| Journey and lifecycle | Brainstorm today, request next week: code moved. Several rounds; user picks a subset. | Commit stamp per round; reuse chosen options only. |
| Alternatives | Do nothing (orchestrator already skips ad hoc); merge artifacts; narrow brainstorm. | A / B / C below. |
| Solution shape | Pull (discovery reads map) vs push (brainstormer writes specs); auto vs manual trigger. | Pull; score-based trigger. |
| Scale and cost | A 250-line map read in full by every later agent costs more than it saves. | Pass section references, not the file (059). |
| Failure and misuse | Stale facts; wrong map matched; auto brainstorm on a typo fix; blocking a `direct` request with questions. | Freshness diff; uncertain match named; quick depth; no blocking. |
| Second-order effects | Discovery may become a rubber stamp; triage may drift if map biases it. | Discovery must still verify each reused fact; triage scores stay its own. |
| Precedent | 036 chose a peer agent writing only the map; 059 cut context per call; 056/060 did reuse by hand. | Formalize the 056/060 behavior. |

### Cases the user did not mention
| Case | Impact × uncertainty | Proposed default |
|---|---|---|
| Map stale against current code | high × medium | Commit stamp + diff on cited files. |
| Several maps match the request | medium × medium | Use the one the user named; else name candidates in understanding, use none. |
| Request picks a subset of options | high × low | Reuse only that subset. |
| Map was written for another project (workspace) | medium × low | Match only within the project's `brainstorms/`. |
| Old maps without a commit stamp | medium × low | Treat as fully stale leads: discovery re-verifies all cited files. |
| Auto brainstorm on a `direct` request | low × low | Never: quick depth needs a score of 1+ in ambiguity, novelty or impact. |
| Token cost of the auto brainstorm itself | medium × medium | Quick depth; record `brainstorm: <level>` in Routing (exists). |

### Options
Two decisions: how to reuse (A–C) and how to auto-brainstorm (D–E). They combine.

#### Option A — Reuse handoff (cite and verify)
- Makes easy: no re-derivation; understanding and discovery shrink to deltas; traceable via `part:`.
- Makes hard: discovery must still diff and verify; needs a canonical sentence in orchestrator, light-request, light-discovery, triage.
- Cost and risk: small, instructions + template line (`Code at:`) + kit test. Risk: rubber-stamp discovery — mitigated by "verify each reused fact".
- Reversible: yes.
- Evidence needed: token totals of a request with and without reuse (compare 056/060 against a fresh one).
- Recommendation: **yes**.

#### Option B — Brainstorm writes the request artifacts
- Makes easy: one pass produces understanding + discovery.
- Makes hard: brainstorm without a request has nowhere to write; breaks "one owner per artifact" and "map not copied into specs"; mixes divergent and convergent work.
- Cost and risk: medium; reverses 035/036 decisions.
- Reversible: costly.
- Recommendation: no.

#### Option C — Narrow the brainstorm (no code reading)
- Makes easy: no overlap with discovery by construction.
- Makes hard: standalone brainstorm loses grounding ("current behavior" from code was added on purpose in 055); more `unknown` answers.
- Recommendation: no.

#### Option D — Score-based auto brainstorm with two depths
- Makes easy: predictable trigger; small requests pay little; no new agent.
- Makes hard: triage runs before the brainstorm now partly depends on it — needs a preliminary score, then re-score after the map (triage already says "triage then uses them").
- Cost and risk: small–medium; a `depth: quick|full` input to the brainstormer and one section in light-brainstorm.
- Reversible: yes.
- Recommendation: **yes**.

#### Option E — Keep today's judgment trigger, full depth only
- Makes easy: no change.
- Makes hard: unpredictable; heavy when it runs, so it is skipped when it would help.
- Recommendation: fallback if D proves noisy.

### Assumptions
| Assumption | Verify by |
|---|---|
| Reuse saves tokens overall | Compare usage of 056/060 (reused by hand) with a similar request without reuse. |
| A commit stamp is enough to detect staleness | Spike: brainstorm, change one cited file, check discovery flags it. |
| Quick depth still finds the cases that matter | Re-run 2 past maps at quick depth; count cases found vs full. |
| Users run `light-request` in a new session after brainstorming | Check how many `00-request.md` reference a map not mentioned in the user's turns. |

### Open questions
| Question | Proposed default |
|---|---|
| Auto brainstorm threshold for quick depth | Any of ambiguity, novelty, impact = 1 in standard; none in direct. |
| May the orchestrator skip `20-discovery.md` entirely when the map covers it? | No: keep a short file (verification + gaps), so the step and its header remain. |
| Search `brainstorms/` automatically or only when the user names a map? | Automatically, by slug/title; uncertain matches only named, not used. |

### Next step
Open a request with `light-request` for Options A + D (standard workflow: instructions, one template line, kit tests). Smallest reversible slice first: A alone, then D.
