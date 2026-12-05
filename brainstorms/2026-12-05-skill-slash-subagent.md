# Brainstorm — Run the matching subagent when a skill is invoked as a slash command

Date: 2026-12-05
Status: exploring

## Original idea
"it seems light-brainstormer agent has never used, because user only invoke the skill light-brainstorm. So the model and effort settign for each agent is not applied. how to invoke subagent when using skills slash command ?"

## Round 1 — 2026-12-05
Code at: 0289a7450619aff7b0250e2bdd32ffed2c483e8f
Depth: full

### Framing
- **Job:** when the user types `/light-<skill>` and that skill is the method of a light-* agent, the work runs in that agent, so the model and effort from models.json (request 064) apply.
- **Affected:** users paying for tokens; the main session (its cache and context); the usage hook and `runs:` headers; the 3 other clients (Codex, Copilot, Cursor).
- **Success:** `/light-brainstorm x` produces a subagent transcript on the brainstormer's model/effort; the usage table shows `A: light-brainstormer` ≥ 1.
- **Constraints:** skill files are generated (tools/build.mjs:175 writes only `name` + `description`); the orchestrator must stay in the main session (it asks the user and spawns agents).
- **Assumptions:**
  - Premise "light-brainstormer never ran" — **verified**: .light-kit/agent-skill-usage.md has no `A: light-brainstormer` column; `/light-brainstorm` runs inline on the session model.
  - Claude Code skills can fork into a named agent — **verified** in the installed CLI's frontmatter schema (v2.1.337): `context: inline|fork` ("`fork` spawns a subagent"), `agent` ("Agent type to spawn when `context: fork`"), `background` (forks default to background; `false` keeps the caller waiting), plus `model` and `effort` on the skill itself.
  - The fork honours the agent file's `model:`/`effort:` — **believed** (it is a subagent spawn; frontmatter was verified for Agent-tool spawns in request 064). Not tested for forks.

### Questions and answers
Count: 12 (setting 10-20 from profile)

| # | Question | Current behavior | Expected change | Security |
|---|---|---|---|---|
| 1 | What runs on `/light-brainstorm` today? | Skill body expands inline in the main session, session model/effort | Fork into light-brainstormer | ok |
| 2 | Which skills have a matching leaf agent? | Skill↔agent pairs implicit: brainstorm↔brainstormer, discovery↔?, review↔reviewer (+tester, security), implement↔developer, plan↔tech-lead | Fork only skills that are one agent's whole job: `light-brainstorm` (clear); others need a per-skill decision (Q3, Q4) | ok |
| 3 | Can orchestrating skills (`light-request`, `light-review`, `light-implement`, `light-plan`) fork? | They run as the orchestrator in the main session and call agents (kit/skills/light-request/SKILL.md:9) | No: a subagent cannot ask the user or spawn agents reliably; keep inline — they already call the agents with the routed model | ok |
| 4 | Recursion: the agent "applies the light-brainstorm skill"; does that fork again? | light-brainstormer tools: Read, Grep, Glob, Write, Edit — no Skill tool, so it reads SKILL.md | No recursion as long as the agent has no Skill tool; add a test that forked agents lack it | ok |
| 5 | The skill says "ask the user at most three questions". In a fork? | Inline, the main session can ask | Fork returns the questions with defaults; the main session relays them. Already how the agent works (kit/agents/light-brainstormer.md step 4) | ok |
| 6 | Background or blocking? | n/a | `background: false`: the user waits for the map path, as today | ok |
| 7 | What does the fork receive as input? | n/a | Skill body + `ARGUMENTS`; the agent body asks for `Code at:` and depth — skill must tell it to read `git rev-parse HEAD` itself (agent has no Bash) or default `unknown` | ok |
| 8 | Does the usage hook count it? | Hook counts `Agent`/`Task`/`Skill` tool calls (kit/hooks/checks/agent-skill-usage.mjs); a typed slash command is not a tool call | unknown whether a fork emits an `Agent`/SubagentStop record; spike, then count the agent from the fork record | ok |
| 9 | Alternative: `model`/`effort` on the skill, kept inline? | Not emitted | Possible, but a model switch rewrites the cache (~14.5k tokens, request 064 evidence) and duplicates the agent's config; effort-only is cache-safe | ok |
| 10 | Other clients? | Copilot/Cursor/Codex skills have no fork field (unverified) | Emit `context/agent` only for Claude; others keep inline + a line "invoke the light-brainstormer agent if subagents exist" | ok |
| 11 | Model invokes the skill via the Skill tool (not typed)? | Inline | Also forks — same outcome, fine | ok |
| 12 | Tool scope of the fork? | n/a | The agent's `tools:` apply (no Bash) — no widening | ok |

### Directions
| Direction | What it surfaced | Options |
|---|---|---|
| Actors | User types slash; main model may call Skill; orchestrator calls agent | One mechanism for both entry points: fork |
| Journey and lifecycle | Agent files load at session start; change needs reinstall + new session | Document in install output (already printed for models) |
| Alternatives | Fork frontmatter; skill `model`/`effort`; thin skill "call the agent"; do nothing | Fork first |
| Solution shape | Declarative (frontmatter) vs instructed (body says call Agent) | Declarative is deterministic; instructed is portable |
| Scale and cost | Fork starts a fresh context: no main-session cache reuse for the agent prompt, but the main context stays small | Net cheaper for long brainstorms |
| Failure and misuse | Unknown agent name → fork fails?; recursion; lost user Q&A | Test name exists; no Skill tool in agent; relay questions |
| Second-order effects | Main session no longer sees the reasoning, only the returned summary + file | Acceptable: map is on disk |
| Precedent | Request 064 put model/effort on agents; orchestrator already calls the brainstormer | Reuse; no new config |

### Cases the user did not mention
| Case | Impact × uncertainty | Proposed default |
|---|---|---|
| Fork may not honour agent `model`/`effort` | high × medium | Spike before building |
| Usage hook doesn't see the fork | medium × high | Spike; extend hook if needed |
| `Code at:` unknown in the agent (no Bash) | low × low | Skill body: read `.git/HEAD` via Read, else `unknown` |
| Orchestrating skills forked by mistake | high × low | Allow-list of forkable skills in build, tested |
| Non-Claude clients | low × medium | Inline, unchanged |

### Options
#### Option 1 — Fork leaf skills into their agent (Claude only)
- Makes easy: `/light-brainstorm` runs on light-brainstormer's model/effort with no new config; one source of truth (agent frontmatter).
- Makes hard: build emits extra fields per skill; needs a forkable-skill map in kit (`light-brainstorm → light-brainstormer`).
- Cost and risk: small build + test change; risk = fork ignores agent frontmatter (spike).
- Reversible: yes (drop two lines).
- Evidence needed: spike Q-A1/A2 below.
- Recommendation: **yes**.
#### Option 2 — Skill-level `model`/`effort`, inline
- Makes easy: no subagent; user keeps live interaction.
- Makes hard: duplicates per-agent config; model switch breaks the main cache.
- Reversible: yes. Recommendation: no, except effort-only if Option 1 fails.
#### Option 3 — Skill body instructs "invoke the light-brainstormer agent"
- Makes easy: works in any client with subagents.
- Makes hard: depends on the model obeying; double work (skill expands, then agent re-reads it).
- Recommendation: fallback for Codex/Copilot only, later.

### Assumptions
| Assumption | Verify by |
|---|---|
| A1: fork honours agent `model:`/`effort:` | Add `context: fork`, `agent: light-tester`, `background: false` to a scratch skill; new session `claude -p "/scratch hi"`; read `subagents/*.jsonl` `model` and `effort` |
| A2: fork is visible to the usage hook | Same run: check `.light-kit/agent-skill-usage.json` for an agent entry |
| A3: skill `agent:` uses the installed agent name | Same run with `agent: light-brainstormer` |

### Open questions
| Question | Proposed default |
|---|---|
| Fork only `light-brainstorm`, or also `light-discovery` / `light-codebase-map`? | Only `light-brainstorm` now; add others once their agent mapping is explicit |
| Keep slash brainstorms interactive (main session asks questions first)? | No: fork, return questions with defaults |

### Spike result (2026-12-05)
Scratch skill `~/.claude/skills/lk-fork-test` (`context: fork`, `agent: light-tester`, `background: false`), run with `claude -p "/lk-fork-test"` in a fresh session, then deleted.
- **A1 confirmed:** the fork ran as `agentType: light-tester` on `claude-sonnet-5-5` with `output_config.effort: medium`, the agent file's settings. The main session made no model call (`num_turns: 0`, all usage under Sonnet).
- **A3 confirmed:** `agent:` takes the installed agent name.
- **A2 failed:** `.light-kit/agent-skill-usage.json` unchanged. A typed slash fork is neither an `Agent` nor a `Skill` tool call, so the hook misses it. The transcript holds the evidence: `<session>/subagents/agent-*.meta.json` has `agentType` and `model`.
- Updated next step: request for Option 1 **plus** a usage-hook change that counts forks from `subagents/*.meta.json` (agent) and the forking skill.

### Next step
Run the A1–A3 spike (~3 min, scratch skill, no kit change). If A1 holds, open a request with `light-request` for Option 1: a skill→agent map in kit, Claude build emits `context: fork`, `agent`, `background: false`, tests for the allow-list and for no Skill tool in forked agents.
