# Brainstorm — Reduce the kit's token consumption without losing output quality

Date: 2026-12-02
Status: exploring

## Original idea
"the actual kit consume many token. I want to reduce and optimize token consumption, while keeping the quality output"

## Round 1 — 2026-12-02
### Framing
- Job: finish a request (spec → plan → code → review → conclusion) for fewer tokens and less time, with the same quality: same artifacts' usefulness, same review findings caught, same safety.
- Affected people: kit users (pay per token / hit rate limits), users of all four clients (Claude, Copilot, Cursor, Codex), reviewers reading artifacts, maintainers of the kit's tests.
- Success: tokens per request (weighted by price) down by a measured share on comparable requests; no rise in review findings missed, rework rounds or user corrections; safety hooks unchanged.
- Constraints: dependency-free; keep safety hooks and generated-client behavior; keep project-profile overrides; CLAUDE.md rules 1–15 are user-set (spec first, commit at checkpoints, signed artifacts).
- Hidden assumptions:
  - "Most tokens come from the kit's instructions" — **unknown**; data below says turns × context size dominates, not instruction text alone.
  - "Fewer tokens lowers quality" — **believed**, not measured; no quality metric exists today.
  - "Token count = cost" — **false**: cache read is ~0.1× input price, cache write ~1.25×, output ~5× (Anthropic pricing; verify for Copilot).

#### Evidence (last four requests, from `specs/05x/60-conclusion.md` usage rows)
| Request | Total | Cache read | Cache write | Output | 00-request | 50-impl | 60-conclusion |
|---|---|---|---|---|---|---|---|
| 054 | 2.97M | 2.77M | 144k | 54k | 488k | 2.32M | 155k |
| 055 | 1.27M | 1.17M | 77k | 20k | 294k | 885k | 91k |
| 056 | 1.96M | 1.84M | 99k | 21k | 571k | 660k | 646k |
| 057 | 2.44M | 2.29M | 118k | 31k | 819k | 774k | 744k |

- Cache read is 93–95 % of the count; weighted by price, cache read, cache write and output each weigh about a third (057: 229k / 147k / 156k input-equivalents).
- Cache read ≈ turns × context size: every tool call re-reads the whole context. 057 had ~20 commits plus artifact writes, each a turn.
- 60-conclusion jumped from ~0.1M (054/055) to ~0.7M (056/057), when the evidence table was added (056).
- 00-request (brainstorm + capture + understanding) is 0.3–0.8M, often the largest step after implementation.
- `.light-kit/models.json` is empty: every step runs on the session model (Opus), including easy steps (tech-writer is `level: easy`).
- Fixed context: `kit/instructions/core.md` 11 KB (~2.8k tokens, every turn), `.light-kit/rules.md` 14 KB (~3.5k, read per task), 27 skills 79 KB (loaded on use; largest: brainstorm 8.7 KB, init 7.6 KB, rules 6.1 KB), orchestrator agent 5.8 KB.

### Questions and answers
Count: 14 (setting 10-20 from profile)

| # | Question | Current behavior | Expected change | Security |
|---|---|---|---|---|
| 1 | Is the kit measuring tokens per step today? | Yes: `token-usage` hook fills `usage:` per artifact; conclusion lists per step (`kit/hooks/checks/token-usage.mjs`) | Add a price-weighted total and turns count so savings are comparable | ok |
| 2 | Which component dominates real cost? | Not reported; only raw counts | Report input-equivalent cost (weights per client in config) | ok |
| 3 | What is re-read on every turn? | core instructions (~2.8k tok), hook messages, all prior turns in the session | Keep core.md short; move rarely-needed detail into skills loaded on demand | ok |
| 4 | Are steps run in subagents or the main context? | unknown per run; orchestrator can call agents; many runs appear inline (single session in usage) | Heavy readers (discovery, review, tester) run as subagents returning a short summary, so the main context stays small | ok |
| 5 | Does each step pick a model by difficulty? | `light-model-routing` exists, but `models.json` is empty in this repo | Ship defaults (easy → small model, medium → mid, hard → top) per client; init fills them | ok |
| 6 | How many turns does committing cost? | Commit per artifact, per task, per review fix, plus chore commits for usage/tool-log (`git log`: ~20 per request) | Batch: one commit per task and one per review round; usage/tool-log files committed with the conclusion | ok |
| 7 | Why did conclusion cost 7× more since 056? | Conclusion re-reads evidence log, 50-implementation and all artifacts to fill the evidence table | Tester writes evidence rows in final format; conclusion links them instead of rebuilding | ok |
| 8 | Is 10-understanding needed for direct/standard? | Always written (rule 1) | For `direct`: fold into 00-request as a short section | ok |
| 9 | How large are artifacts the next step must read? | 057: 50-implementation 11 KB, conclusion 8.6 KB, understanding 5.9 KB | Size budgets per artifact in templates; lint warns above budget | ok |
| 10 | Does brainstorm/capture cost scale with question count? | 10–20 self-questions per run (`## Brainstorm Questions`) | Default range scales with triage level (direct: skip; standard: 5–8; full: 10–20) | ok |
| 11 | Do hook messages repeat? | Session-start reminders once per session; post-edit lint/rules messages each edit (`rule-checks`, `post-edit-quality`) | Emit only when actionable; dedupe identical messages within a session | ok — reminders that guard safety stay |
| 12 | Can safety hooks be skipped to save tokens? | They run outside the model; only their messages cost tokens | no change to checks; shorten messages only | rejected: disabling or loosening safety hooks — weakens a safety control; safe alternative is shorter messages (row 11) |
| 13 | Can a third-party service count/compress prompts? | none | no change | rejected: sending prompts/transcripts to an external token optimizer — sends project data to a new party; safe alternative is local measurement from client session files (already done) |
| 14 | How is quality checked after a change? | No metric; review findings and rework rounds are recorded in 50-implementation / rules.md | Define a quality baseline: review findings per request, fix rounds, user corrections, rule violations | ok |

### Directions
| Direction | What it surfaced | Options |
|---|---|---|
| Actors | Pay-per-token users; Copilot users with premium-request quotas (counted per request, not per token); maintainers carrying 78 KB hook tests | Per-client weighting; don't optimize only for Claude |
| Journey and lifecycle | Cost peaks at 00-request and conclusion, not just implementation; resumed sessions re-pay cache write | Step-specific fixes; prefer subagents for isolated steps |
| Alternatives | Do nothing; use client features (compaction, `/clear` between steps); cheaper models; fewer artifacts | Model routing + step isolation first, artifact cuts second |
| Solution shape | Fixed context (instructions) vs. per-turn multiplier (turns) vs. output (artifact prose) | Attack the multiplier: fewer turns, smaller main context |
| Scale and cost | 10× rules.md (rules grow forever) → ~35k tokens per read; 0.1× request (typo) still pays full ceremony | Rules index + on-demand detail; lighter `direct` path |
| Failure and misuse | Pre-mortem: savings break quality (missed findings), agents skip steps "to save tokens", Copilot/Codex lose behavior, numbers not comparable | Quality baseline + benchmark request; never drop mandatory steps |
| Second-order effects | Fewer commits = coarser history; shorter artifacts = less audit trail; model routing = variance between runs | Keep commit per task; make budgets advisory first |
| Precedent | `light-audit` already removes guidance a newer model doesn't need; communication rules in core.md already target tokens; 055 added cost to brainstorm | Run light-audit as one lever; review recent additions (055–057) for cost |

### Cases the user did not mention
| Case | Impact × uncertainty | Proposed default |
|---|---|---|
| Quality regression invisible without a metric | high × high | Baseline 3–5 past requests' findings/rework before changing anything |
| Rules file grows without bound | high × low | Read a one-line-per-rule index; open a rule's body only when it applies |
| Copilot bills per premium request, not tokens | medium × medium | Count turns/agent calls as a second metric |
| Session resumes re-write the cache | medium × medium | Recommend one session per step group; record cache-write spikes |
| Subagent summaries lose detail the next step needs | medium × medium | Summaries name file paths and decisions; next step reads the artifact, not the transcript |
| Cheaper model writes a weaker artifact | medium × medium | Escalate on failed check (already in model-routing) |
| Tests asserting exact skill wording break on shortening | low × low | Expected; update tests with the change |
| Hook messages duplicated across clients | low × unknown | Check per client during the spike |

### Options
#### Option A — Measure first (cost ledger + quality baseline)
- Makes easy: knowing which lever pays; proving quality held.
- Makes hard: nothing; delays savings by one request.
- Cost and risk: small (extend `token-usage` with weighted cost and turn count; a table of findings/rework for 054–057).
- Reversible: yes.
- Evidence needed: price weights per client; turn counts from session files.
- Recommendation: do it, as part of whichever option goes first.

#### Option B — Cut the multiplier: fewer turns, smaller main context
- Makes easy: biggest saving (cache read ~1/3 of cost, grows with every turn).
- Makes hard: commit granularity changes (rule 13 is user-set); orchestration must hand off via artifacts.
- Cost and risk: medium; risk of lost context in subagent handoffs.
- Contents: run discovery/review/tester/tech-writer as subagents; batch review-fix commits per round; commit usage/tool-log with the conclusion; tester writes final evidence rows so the conclusion stops re-reading (target the 0.7M conclusion).
- Reversible: yes, per item.
- Evidence needed: per-step turn counts; compare 055 vs 057 conclusion.

#### Option C — Route models by difficulty
- Makes easy: large price drop on easy steps (conclusion, status, docs) with no instruction changes.
- Makes hard: setup per client; some clients don't let a subagent pick a model.
- Cost and risk: low; quality risk on steps misjudged as easy — escalation exists.
- Reversible: yes (empty models.json = today).
- Evidence needed: which clients honor per-agent models.

#### Option D — Slim the instructions (fixed context and artifacts)
- Makes easy: every turn and every request pays less; helps all clients equally.
- Makes hard: wording tests; risk of dropping a guard the model still needs.
- Cost and risk: medium; fixed context is only ~3–6k tokens per turn, so smaller payoff than B unless turns are many.
- Contents: run `light-audit`; rules index; artifact size budgets; brainstorm question count by triage level; lighter `direct` workflow.
- Reversible: yes via git, but quality loss may show late.

Trade-off: B and C give the most per effort; D is the safest-looking but likely the smallest saving; A makes all three provable. Not obvious which of B/C is larger until A runs.

### Assumptions
| Assumption | Verify by |
|---|---|
| Turns × context dominates cost | Count turns per step in 057 session file vs. context size per turn |
| Conclusion cost rise comes from evidence rebuild | Diff 055 vs 057 conclusion tool-log.md: files read |
| Subagents reduce main-context growth | One request with discovery+review in subagents; compare cache read |
| Cheaper model keeps artifact quality on easy steps | Run tech-writer on a smaller model for one request; compare review findings on the conclusion |
| Quality is measurable from existing artifacts | Extract findings / fix rounds / corrections for 054–057 |

### Open questions
| Question | Proposed default |
|---|---|
| May commits be batched (one per task, one per review round, chore files with the conclusion)? Rule 13 is yours. | Yes for review fixes and chore files; keep one per task |
| Which clients matter most for savings: Claude only, or Copilot/Cursor/Codex too? | All four; measure Claude first (best usage data) |
| What saving target counts as success? | −40 % price-weighted per comparable request, no increase in missed findings |

### Next step
Open a `standard` request: Option A (weighted cost + turn count + quality baseline over 054–057) together with the two cheapest levers, C (default models.json) and the conclusion fix from B. Why: it gives measured savings in one request and the data to decide between the rest of B and D.

## Round 2 — 2026-12-02
Source: read-only scan of `/Users/light/Documents/code/ai-it-team` (`specs/*/60-conclusion.md` usage rows, `specs/*/tool-log.md`, `status.md`, `.light-kit/`). Parsers kept outside the repo; no secrets or `.env` read.

### Framing
- Job (unchanged): fewer tokens per request at equal quality. New: the measurement must be trustworthy before it can prove a saving.
- Success: a per-request number that only counts that request's work, comparable across requests, weighted by price.

#### Evidence (ai-it-team: 128 requests, 109 with a usage total, 98 with a tool log)
| Workflow | n | Median tokens | Median price-weighted (input-eq.) | Median artifacts |
|---|---|---|---|---|
| direct | 26 | 4.3M | 0.52M | 8 KB |
| standard | 62 | 12.5M | 1.61M | 22 KB |
| full | 12 | 29.9M | 4.44M | 33 KB |

- 1,915M tokens in total, 252M input-equivalents. Cache read is 98 % of tokens and **75 % of price**; output 13 %, uncached input 12 %, cache write ~0 % (Copilot sessions report no cache write).
- By step (price share): 50-implementation 56 %, 00-request 26 %, 40-plan 6 %, 60-conclusion 5 %, 30-design 3 %, 10/20 ≤ 2 % each. Light-kit's own steps (00, 10, 20, 30, 40, 60) ≈ 44 %.
- Median request: 105 tool calls, **~114k tokens per call** (= context re-read per turn), 8 test runs, 2 commits. Commits are not the multiplier here; context size per call is.
- Median rises over time: 4.4M (00x) → 12–19M (04x–07x) → 16.7M (11x) → 20.7M (12x).
- `.light-kit/rules.md` is 38 KB (~9.5k tokens; 43 rules, 7 confirmed), read 58 times in logs; `AGENTS.md` 14 KB; `models.json` empty (no routing).
- Subagents used in only 30 of ~15k tool calls (from request 097 on); no Skill calls logged.
- **Measurement is noisy.** 064: 4 calls, 47.7M; 117: 30 calls, 105.5M; 118: 21 calls, 85.3M; 066: 4 calls, 15.8M. Cause (from `kit/hooks/checks/token-usage.mjs:139`): "everything since the previous snapshot belongs to this step" — tokens spent between artifact writes (chat, other work, a previous request's tail, a resumed long session) land on the next artifact written.

### Questions and answers
Count: 12 (setting 10-20 from light-kit profile; ai-it-team profile has no `## Brainstorm` section)

| # | Question | Current behavior | Expected change | Security |
|---|---|---|---|---|
| 1 | Does a request's total only count that request's work? | No: delta since last snapshot per session (`token-usage.mjs:139`); outliers 064/117/118 | Attribute per tool call to the active request; flag unattributed tokens separately | ok |
| 2 | Can the per-call context size be measured? | Derivable only by hand (tokens ÷ tool-log rows) | Record calls and median context per step in `usage:` | ok |
| 3 | What dominates price in a real project? | Cache read 75 % (this round) vs ~1/3 in light-kit (round 1) | Weight by client price; optimize context size first | ok |
| 4 | Why ~114k tokens of context per call? | unknown: long sessions spanning several requests, large file reads, test output, instructions (AGENTS.md 14 KB, rules 38 KB) | Measure the context make-up at one turn (session file); then cut the largest part | ok |
| 5 | Do sessions span several requests? | unknown; tool log moves pre-request calls into the request (`tool-log.md` header) | Recommend a fresh session (or `/clear`) per request and after the plan commit | ok |
| 6 | Does the full rules file need reading every task? | Yes, 38 KB read whole (`light-rules` skill) | Index of one line per rule; read a rule body only when its scope matches | ok |
| 7 | Does test output flood the context? | Profile already pipes `npm test` through grep/head; 61 full runs logged | Keep; extend the pattern to the kit's own guidance (filtered test output) | ok |
| 8 | Are subagents used to keep the main context small? | Rarely (30 calls, from 097) | Run discovery/review/tester as subagents with short reports | ok |
| 9 | Does model routing apply? | `models.json` empty here too | Same as round 1, option C | ok |
| 10 | Is 00-request cost driven by discussion before the request? | believed — the step absorbs everything before the first artifact write (Q1) | Confirm by splitting "pre-request discussion" from "request writing" | ok |
| 11 | Can the scan read other projects' session transcripts for detail? | Transcripts are local client files (`~/.claude/projects/…`) | Read locally only, numbers only, never copied into the repo | ok — rejected: committing transcript excerpts to `specs/` — may expose prompts/secrets; keep counts only |
| 12 | Is the cost trend caused by the kit or by harder requests? | unknown; kit grew (brainstorm Q&A, evidence, rules) while requests changed | Compare cost per tool call over time (kit overhead) vs. calls per request (task size) | ok |

### Directions
| Direction | What it surfaced | Options |
|---|---|---|
| Actors | The user pays mostly through long-session cache reads, not artifacts | Session hygiene guidance |
| Journey and lifecycle | Cost lands on 00 and 50; resumed sessions inflate totals | Per-step session boundaries |
| Alternatives | Client compaction, `/clear`, subagents — already available, little used | Guidance before code |
| Solution shape | Measurement is a side effect of artifact writes; needs a per-call attribution | Fix attribution in `token-usage` |
| Scale and cost | rules.md at 38 KB already; 10× rules ≈ 95k tokens per read | Rules index |
| Failure and misuse | Wrong attribution would "prove" savings that are noise | Fix measurement first, exclude outliers |
| Second-order effects | Per-call tracking adds hook work per tool call (already runs post-tool) | Keep it in the existing hook |
| Precedent | ai-it-team already filters test output in its profile; light-kit round 1 | Generalize the filter pattern |

### Cases the user did not mention
| Case | Impact × uncertainty | Proposed default |
|---|---|---|
| Noisy attribution hides or fakes savings | high × low | Fix before any comparison; report outliers |
| Copilot sessions report no cache read/write | medium × medium | Show "not reported", don't compare across clients |
| Older requests have no tool log (21 of 128) | low × low | Exclude from per-call metrics |
| Cross-project scans read data the user didn't share | medium × low | Only the user-named project, counts only |

### Options
#### Option A' — Trustworthy measurement (replaces round-1 A)
- Makes easy: every later saving is provable; outliers explained.
- Makes hard: changes `token-usage` attribution; old totals stay noisy.
- Cost and risk: medium; hook change with tests.
- Reversible: yes.
- Evidence needed: whether session records give per-call usage with timestamps (Claude yes; Copilot unknown).
- Recommendation: first.

#### Option E — Smaller context per call (new, from this round)
- Makes easy: hits the 75 % (cache read) directly.
- Makes hard: needs session discipline the kit can only advise, plus subagent hand-offs.
- Contents: fresh session per request/step guidance; subagents for discovery/review/tester; rules index; keep file reads and test output filtered.
- Cost and risk: low–medium; quality risk in hand-offs.
- Reversible: yes.

Round-1 options B (fewer turns), C (model routing) and D (slim instructions) stay; this round lowers B's weight (median 2 commits here) and raises E.

Trade-off: A' alone saves nothing but makes E/C measurable; E promises the most but depends on user habits; C is cheapest to ship.

### Assumptions
| Assumption | Verify by |
|---|---|
| Outliers come from snapshot attribution | Open the session file of 064 and match timestamps to its 4 calls |
| Context per call ~114k is mostly conversation history | Inspect one turn's input breakdown in a session file |
| Fresh sessions per request cut per-call context by half | Run two comparable requests, one per fresh session |

### Open questions
| Question | Proposed default |
|---|---|
| May the kit read local session files of other projects for measurement (counts only)? | Yes, only for a project you name, nothing copied into git |
| Use median per-call context as the headline metric? | Yes, with price-weighted total per request |

### Next step
Open a `standard` request for Option A' (per-call attribution, price weights, calls and context per step) plus a one-off report over ai-it-team as the baseline. Then a second request for E + C, measured against that baseline.

## Round 3 — 2026-12-02 (outcome)
- Round 2's "measurement is noisy" claim was wrong for 064: the session record shows real pre-request work (`specs/058-usage-calls-and-report/20-discovery.md`); 117/118 unverifiable. Rule R-014 added.
- Done: 058 (calls per step, `usage-report.mjs`, baseline) and 059 (rules index, fresh-session note, small-session and subagent instructions, `claude.easy: sonnet`).
- Next: measure the next requests against `specs/058-usage-calls-and-report/baseline.md`; then decide on round 1 options B and D.
