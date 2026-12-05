# Brainstorm — model and thinking effort missing from `runs:` headers

Date: 2026-12-05
Status: exploring

## Original idea
"it seems the thinking effort can not be tracked in specs, for exemple specs/065-skill-fork-agent. And subagent like light-tech-writer don't have model tracked in specs/065-skill-fork-agent/60-conclusion.md, maybe because it's switch to sonnet. Find and propose fix"

## Round 1 — 2026-12-05
Code at: 643a50c00d8746f0ba61a1c2fcaad8744523c456
Depth: full

Related map: `brainstorms/2026-12-05-agent-model-frontmatter.md` (Q5–Q6 there: "record the real subagent model"; never implemented).

### Framing
- Job: every `runs:` entry shows the model and thinking effort that really produced the artifact, so cost and routing (models.json `claude.agents`) can be audited.
- Affected people: users paying for tokens and checking that tech-writer/tester really run on Sonnet; the orchestrator and every agent that writes headers; readers of conclusions; hook maintainers (4 clients).
- Success: in a Claude Code request run like 065, no `runs:` entry says `unknown` for model or thinking when the client recorded them; subagent entries show the subagent's own model and effort (tech-writer: `claude-sonnet-5-5` / `low`).
- Constraints: rule 12 "write only what you know, otherwise `unknown`"; hooks best-effort, never break a write; do not edit installed `.light-kit/hooks/`; other clients keep today's behavior.

Evidence (session `e9ff18ff…`, request 065, Claude Code 2.1.337):
| Fact | Source |
|---|---|
| All 065 headers: `thinking: unknown`; 20-discovery, 40-plan, 50 (part 1), 60: `model: unknown` | `specs/065-skill-fork-agent/*.md` headers |
| Specs overall: 266 `thinking: unknown` vs 34 filled; 19 `model: unknown` | grep `specs/` |
| SessionStart hook output by source, all sessions of this project: `startup` → model only (17/17 with `claude-opus-5-5` or deepseek); `clear` → neither (27/27); `resume`/`compact` → model and effort | `hook_success` attachments in `~/.claude/projects/-Users-light-Documents-code-light-kit/*.jsonl` |
| Session 065 started with `/clear` (`SessionStart:clear`), so the orchestrator got no model or effort from the hook; it wrote `claude-opus-5-5` from its own system prompt | `e9ff18ff….jsonl` lines 4, 7–8 |
| Orchestrator prompt to the tech-writer dictated "runs (agent light-tech-writer, model unknown, thinking unknown, level easy)" | `subagents/agent-ad69182b3483e6b3c.jsonl` line 1 |
| Tech-writer really ran `claude-sonnet-5-5`, effort `low`, launched with defaults (`modelNotNamed: true`: frontmatter from 064 chose the model, the orchestrator did not know it) | same folder, `agent-ad69182b3483e6b3c.meta.json`; its system prompt says "Sonnet 5" |
| Every subagent meta of 065 carries `agentType`, `model`, `effort` (tech-lead opus/medium, tester sonnet/medium, …) | `e9ff18ff…/subagents/*.meta.json` |
| Each assistant entry carries top-level `effort` (and `perTurnEffort`) and `message.model` | main and subagent transcripts |
| The Write tool_use id equals the PostToolUse hook's `toolUseID` (`repl_496a5dfb…`, lines 80 and 82), even for calls made inside REPL | tech-writer transcript |

### Questions and answers
Count: 14 (setting 10-20 from profile)

| # | Question | Current behavior | Expected change | Security |
|---|---|---|---|---|
| 1 | Where does `thinking:` come from today? | Only the `session-context` hook at SessionStart tells the session to use it (kit/hooks/checks/session-context.mjs:13-20); nothing fills it later. `artifact-header` accepts `unknown` (kit/hooks/checks/artifact-header.mjs:39) | Fill it at artifact-write time from the client record, where it is known | ok |
| 2 | Why is effort never reported at `startup`? | `effortFromTranscript` returns `''` when the transcript file does not exist (kit/hooks/lib/effort.mjs:46, "a missing transcript is not a fresh session"); at SessionStart Claude Code has not created it yet, so the sibling fallback never runs. tests/effort.test.mjs:19-35 tests a fresh session whose file exists, which does not match the client | Do not depend on SessionStart for Claude effort (Option A). If kept: treat a missing file at `startup`/`clear` as fresh | ok |
| 3 | Why is nothing reported after `/clear`? | Model: `ctx.model` comes from the payload (kit/hooks/lib/normalize.mjs:77); `startup` payloads carry it, `clear` payloads apparently do not (believed, 27/27 sessions); `modelFromTranscript` has no fallback for a missing file (kit/hooks/lib/model.mjs:51-63). Effort: Q2 | Same as Q2: read at write time | ok |
| 4 | Why do subagent entries say `unknown`? | Subagents get no SessionStart context; their header values come from the caller's prompt. In 065 the orchestrator dictated `unknown` because it launched with defaults and did not know the frontmatter model | Values come from the hook, not the prompt; orchestrator stops dictating model/thinking | ok |
| 5 | Is a subagent's model and effort observable after the fact? | Yes: `<session>/subagents/agent-<id>.meta.json` (`model`, `effort`) and each assistant entry of `agent-<id>.jsonl` | Use them | ok — local files the hooks already read (agent-skill-usage.mjs:223) |
| 6 | Can a post-tool hook tell which run made a write? | Not done today. Evidence: the hook's `toolUseID` equals the tool_use `id` in exactly one transcript (main or one subagent). Unknown: that the PostToolUse stdin field is `tool_use_id`, and what `transcript_path` is inside a subagent | Locate the transcript holding the tool_use id: main transcript, then `subagents/*.jsonl` newest first; spike confirms the payload fields | ok |
| 7 | Which `runs:` entry gets filled? | n/a | Subagent writer: the last entry whose `agent` equals the meta `agentType`. Main session: the last entry. Only fields that are `unknown` or empty | ok |
| 8 | Overwrite a value the agent wrote? | n/a | Default: no; when it differs from the observed value, add one line to the hook message so the agent corrects it (keeps rule 12 "write what you know" in the agent's hands) | ok |
| 9 | Effort changed mid-session (`/effort`, `perTurnEffort`)? | Session-start value only | Take the effort of the assistant entry that issued the write | ok |
| 10 | Several runs of one agent in one artifact (50-implementation: implementation + fix round)? | Each run writes its own entry | Each write fills its own run's entry (last matching entry at write time); earlier entries untouched | ok |
| 11 | Other clients? | Copilot: session-start reads events/chat logs; Codex: config; Cursor: VS Code state (effort.mjs:139-155) | Unchanged; write-time fill is Claude only (and Copilot later if its records allow) | ok |
| 12 | Record where the value came from, e.g. copy the transcript line into the spec? | n/a | rejected: copying transcript or prompt text into specs — transcripts hold prompts, tool output and paths that may contain secrets or personal data, and specs are committed. Safe alternative: write only the two scalar values (`model`, `thinking`); the source stays documented in the hooks README | rejected: copy transcript text — leaks session content into commits; safe alternative used |
| 13 | Cost of scanning transcripts on every artifact write? | token-usage already parses the full main transcript per write (token-usage.mjs:118) | Search for the id string before JSON-parsing; read subagent files bounded and regular only (as 065 F-1.3 did); main session first | ok |
| 14 | Are subagent steps' token figures right? (adjacent) | Believed wrong: 40-plan, written by the tech-lead subagent, shows 0 tokens and 6m 57s; 20-discovery shows main-session figures. token-usage reads `transcript_path`, believed to be the main transcript inside subagents | Out of scope here; the same locator would let token-usage count the subagent's own transcript. Separate request | ok |

### Directions
| Direction | What it surfaced | Options |
|---|---|---|
| Actors | Writers: orchestrator (main), subagents (no SessionStart), forked brainstormer (065). Readers: user auditing Sonnet routing; conclusion aggregator. Caller dictating values is the failure | Hook as the only source of truth for Claude |
| Journey and lifecycle | startup (model only), clear (nothing), resume/compact (both); effort changed mid-session; artifact rewritten in a later round | Fill per write, per run entry |
| Alternatives | Agent reads its own system prompt (model only; effort not visible); orchestrator passes routed values (intent, not fact); settings `modelSettings.<m>.effortLevel` (default only, misses `/effort`); stop-time back-fill | A (write-time) primary; C as instruction cleanup |
| Solution shape | Push at SessionStart vs pull at write time; per-session vs per-run | Pull at write time, per run |
| Scale and cost | ~6–10 artifact writes per request; main transcript ~1–2k lines; ≤10 subagents per session | String prefilter keeps it cheap |
| Failure and misuse | Client format change (TD-4 of 065) silently returns nothing → stays `unknown`, never wrong; wrong entry filled when names repeat; parallel subagents writing the same file | id-exact match; fill only unknown; no match → no change |
| Second-order effects | Conclusion can then list model per step; routing becomes verifiable (064 TD-6); fewer prompt tokens for dictating header values | Later: conclusion column "model/effort" |
| Precedent | 065 already reads `subagents/*.meta.json` safely (agent-skill-usage.mjs:223); token-usage already rewrites header `usage:` in place (token-usage.mjs:73-88) | Reuse both patterns |

Stopped after one pass per direction; a second pass of Failure and Scale added no new case.

### Cases the user did not mention
| Case | Impact × uncertainty | Proposed default |
|---|---|---|
| `/clear` sessions report nothing at all (also model) | high × low | Covered by write-time fill |
| Subagent steps' token usage is the orchestrator's, not the subagent's (Q14) | high × medium | Separate request after the spike confirms `transcript_path` |
| Orchestrator dictates `unknown` in prompts | medium × low | Orchestrator and templates: "leave model/thinking to the hook; write `unknown` only if it stays empty" |
| Main session acting inline as another agent (direct workflow) | medium × medium | Fill the last entry; it ran on the session model |
| Same agent twice in parallel (tester ×2) writing one artifact | low × medium | id-exact match picks the right transcript; entry choice = last matching |
| Copilot/Cursor/Codex | low × low | Unchanged |
| Old artifacts (266 unknowns) | low × low | Not back-filled (transcripts may be gone; history stays as written) |
| Effort absent on a model without effort control (`<synthetic>`, deepseek) | low × medium | Leave `unknown` |

### Options
#### Option A — fill model and thinking at artifact-write time (Claude)
- Makes easy: exact per-run values for main and subagents, including `/clear` sessions and mid-session effort changes; no reliance on prompts.
- Makes hard: depends on Claude Code's transcript and meta format (same accepted risk as 065 TD-4); one more header rewrite in a post-tool hook.
- Cost and risk: medium. New `kit/hooks/lib/writer.mjs` (locate tool_use id → `{agent, model, effort}`), a `runs:` rewrite next to the `usage:` rewrite, tests with fixture transcripts. Wrong-entry risk limited by "only unknown/empty fields".
- Reversible: yes (hook-only; artifacts keep plain values).
- Evidence needed: spike — stdin field name of the tool use id in PostToolUse, and `transcript_path` inside a subagent.
- Recommendation: yes, primary fix.

#### Option B — repair SessionStart detection only
- Makes easy: small change (missing transcript → siblings; `clear` → previous session from `derived-from`; `modelSettings` default).
- Makes hard: sibling or settings effort may not be this session's; nothing for subagents, which is the reported tech-writer case.
- Cost and risk: low cost, medium risk of recording a wrong value (breaks rule 12).
- Reversible: yes.
- Evidence needed: none.
- Recommendation: no as the fix; only fix the misleading test/comment in effort.mjs if A lands.

#### Option C — instructions only
- Makes easy: no code; orchestrator passes the routed model/effort (models.json `claude.agents`), agents take the model from their own system prompt.
- Makes hard: effort is not visible to the agent; routed values are intent, not fact (064 TD-6 unverified); drifts silently.
- Cost and risk: low cost, high risk of plausible-but-wrong headers.
- Reversible: yes.
- Evidence needed: none.
- Recommendation: only the cleanup part, together with A: stop dictating `unknown` in prompts.

#### Option D — back-fill at stop/subagent end
- Makes easy: no tool-use-id dependency; reuses the 065 meta scan.
- Makes hard: attribution by agent name and time window; ambiguous with repeated agents; artifact edited after it was committed.
- Cost and risk: medium; higher misattribution risk than A.
- Reversible: yes.
- Evidence needed: none.
- Recommendation: fallback only if the spike shows no tool use id in the payload.

Trade-off: A is the only option that records observed values per run; B and C are cheaper but either miss subagents (B) or record intent (C).

### Assumptions
| Assumption | Verify by |
|---|---|
| PostToolUse stdin carries the tool use id (`tool_use_id`) matching the transcript `id` | Spike: `claude -p` with `--settings <scratch file>` adding one extra PostToolUse command that writes the stdin key names (not values) to the scratchpad; one Write in main and one in a subagent |
| Inside a subagent, `transcript_path` is the main session's transcript | Same spike: compare the path against the session file |
| The tool_use entry is written to the transcript before PostToolUse runs | Evidence: line 80 (tool_use) before line 82 (hook) in the tech-writer transcript; spike confirms |
| SessionStart `clear` payload has no `model` | Same spike pattern on `/clear` |
| `effort` stays a top-level field of assistant entries | Format check in a unit test fixture; accept as 065 TD-4-style risk |

### Open questions
| Question | Proposed default |
|---|---|
| Overwrite a model/thinking value an agent wrote when the client record differs? | No: fill only `unknown`/empty; report the mismatch in the hook message |
| Fix subagent token usage (Q14) in the same request? | No: separate request reusing the locator, after the spike |
| Back-fill old specs? | No |

### Next step
Spike (about 10 minutes, no kit edit): confirm the two payload fields (Assumptions rows 1–2) with a scratch `--settings` hook. Then open a request with `light-request` for Option A plus the orchestrator/template cleanup from C; if the spike shows no tool use id, switch to Option D.


## Probe results (2026-12-05)

Temporary hook in a scratch `--settings` file, headless `claude -p` (main on haiku, one `general-purpose` subagent on sonnet). No kit files touched. Probe: `/private/tmp/claude-501/s/861679938850/scratchpad/hooktest/`.

| Question | Answer |
|---|---|
| Does `tool_use_id` reach the hook? | Yes, in PreToolUse and PostToolUse, and it matches the `tool_use` id in the session record that made the call. |
| Which record does the hook get inside a subagent? | Always the **main** `transcript_path`. Tool hooks fired inside a subagent also carry `agent_id` and `agent_type`, and the subagent record is `<session>/subagents/agent-<agent_id>.jsonl`. Only SubagentStop gives `agent_transcript_path`. |
| Does the hook get the effort directly? | Yes: tool hooks and SubagentStop carry `effort: {level}`. |
| Does the hook get the model directly? | No. SessionStart (`startup`) gives only `cwd, hook_event_name, session_id, source, transcript_path`. The model comes from `message.model` in the record, or `model` in `agent-<id>.meta.json`. |

**What this changes**
- Matching on the call ID is no longer needed: `agent_id` + `agent_type` on the write's hook pick the record and the `runs:` entry. The fallback (fill at agent finish) is not needed.
- Thinking: take `effort.level` from the hook input. Model: last `message.model` in the record chosen by `agent_id` (main record when there is none).
- Confirmed the token bug: a usage hook that reads `transcript_path` inside a subagent reads the orchestrator's record. Fix: use the subagent record when `agent_id` is present.

**Still unknown:** the `/clear` case (a headless run cannot `/clear`). SessionStart has no `model` field even on `startup`, so the session-context hook takes the model from somewhere else; check what it reads before changing it.
