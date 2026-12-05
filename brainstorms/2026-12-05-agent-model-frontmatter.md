# Per-agent model in agent files vs models.json routing

## Round 1 — 2026-12-05
Code at: cdf09290b3d5467dd5a484e946f9f89c45ec1562
Depth: full

### Framing
- **Job:** make sure each light-* agent runs on the model the user wants (e.g. developer on Opus, tester on Sonnet), and be able to see that it did.
- **Affected:** users paying for tokens; the orchestrator (main session) that calls agents; anyone reading `runs:` headers to audit cost; maintainers of build/init across 4 clients.
- **Success:** a subagent call verifiably runs on the intended model; the artifact header records the real model, not `unknown`.
- **Constraints:** kit design says "agents carry no tier" (tests/models.test.mjs:25 asserts no `model:` in generated agents); must work for claude, codex, copilot, cursor.
- **Assumptions:**
  - "models.json doesn't work" — **partly false (verified)**: request 062 passed `model: sonnet` to light-tech-lead, light-tester, light-tech-writer and `opus` to light-reviewer; subagent transcripts show 90 Sonnet entries. Earlier requests mostly passed no model.
  - Editing `kit/templates/models.json` changes behavior — **false (verified)**: it is a seed, written once to `~/.light-kit/models.json` / `.light-kit/models.json` and never overwritten (tools/build.mjs:327, kit/init/merge.mjs:23). The live table is the installed file.
  - `model:` frontmatter in a Claude Code agent file is honoured — **believed (documented)**: Agent tool says the per-call `model` "takes precedence over the agent definition's model frontmatter". Not yet tested here.

### Questions and answers
Count: 14 (source: project profile `Questions: 10-20`)

| # | Question | Current behavior | Expected change | Security |
|---|---|---|---|---|
| 1 | Does a `model:` line in a Claude Code agent file take effect? | Generated agents have no `model:` (~/.claude/agents/light-developer.md; test enforces it) | Yes when the agent runs as a subagent and no per-call model is passed; verify with a spike | ok |
| 2 | What wins if both frontmatter and call param exist? | Routing passes the param (light-model-routing §4) | Call param > frontmatter > session model (per Agent tool doc) | ok |
| 3 | Does it apply when the main session "acts as" an agent? | light-request makes the main session act as orchestrator (kit/skills/light-request/SKILL.md:9); steps done inline run on the session model | No: frontmatter only affects real subagent calls. Orchestrator stays on session model | ok |
| 4 | Why does the user see Opus everywhere? | Effective table: only `claude.easy = sonnet`; medium/hard empty = session model (Opus). Routing rates most steps medium (specs/06x/10-understanding.md) | Fill `claude.medium`/`hard` or accept Opus for medium | ok |
| 5 | Why do headers say `model: unknown`? | 20-discovery / 60-conclusion of 062 record `unknown` though Sonnet ran | Record the model passed in the call (or read it from the subagent transcript) | ok |
| 6 | Is the model actually observable after the fact? | Yes: `~/.claude/projects/<proj>/<session>/subagents/*.jsonl` carry `"model"` per message | token-usage hook could fill `model:` from it | ok — local files only |
| 7 | Do tool logs capture the model param? | specs/062/tool-log.md logs `Agent \| other \| -` | Log subagent_type + model | ok |
| 8 | Does a fixed per-agent model conflict with per-task tiers? | Docs: "same developer runs easy for one task, hard for the next" (docs/model-routing.md) | Frontmatter becomes the default only; routing overrides per call | ok |
| 9 | Other clients? | codex toml agents also tested model-free (tests/models.test.mjs:32); copilot/cursor unknown | Per-client field, emitted only where supported | ok |
| 10 | Where would the per-agent default be configured? | Nowhere | New `agents` map in models.json, e.g. `"claude": {"agents": {"light-developer": "opus"}}` — generated into frontmatter | ok |
| 11 | Hand-edit ~/.claude/agents/*.md? | Files marked `light-kit:generated`; reinstall overwrites | Don't hand-edit; generate from config | ok |
| 12 | Invalid model name? | Routing: continue on client model, say so once | Same for frontmatter; build validates against known aliases | ok |
| 13 | Env override? | unknown whether user sets `CLAUDE_CODE_SUBAGENT_MODEL` | If set it overrides everything — mention in docs | ok |
| 14 | Cost when wrong? | Reviewer forced to Sonnet below Opus-written code breaks the "review ≥ code tier" rule | Routing keeps that rule; frontmatter must not lower it | ok |

### Directions
| Direction | Surfaced | Options suggested |
|---|---|---|
| Actors | Main-session orchestrator can't be routed; only subagents can | Accept; document |
| Journey | Seed-once file confuses users editing the template | Doc + `light-status` shows effective table |
| Alternatives | Frontmatter, call param, env var, `/model` | Frontmatter as default, param as override |
| Solution shape | Static (build-time) vs dynamic (per call) | Hybrid |
| Scale and cost | Most steps rated medium → medium tier dominates cost | Fill medium tier |
| Failure | Routing silently skipped when steps run inline; header says `unknown` | Record real model; flag inline steps |
| Second-order | Static models undercut escalation (hard retry) if routing stops passing param | Keep param authoritative |
| Precedent | 062 already routes correctly with Sonnet | Fix observability before adding features |

### Cases the user did not mention
| Case | Impact × uncertainty | Default |
|---|---|---|
| Work done inline by the main session, not via a subagent | high | Counts as session model; say so in `runs:` |
| `unknown` model in headers hides whether routing worked | high | Fill from call param / subagent transcript |
| Template edited instead of installed file | medium | Document; optionally warn in light-init |
| Reinstall overwrites hand-added `model:` | medium | Generate from models.json |
| Clients without per-agent model | low | Emit nothing |

### Options
| | A. Hand-add `model:` to agent files | B. Fix routing only (fill tiers, record real model) | C. Hybrid: `agents` map in models.json → generated frontmatter default; routing param still overrides | D. Do nothing, document |
|---|---|---|---|---|
| Easy | Immediate, no code | Keeps design; makes "does it work" visible | Fixed defaults + per-task escalation | Zero cost |
| Hard | Lost on reinstall; breaks test 25; fights per-task tiers | No fixed per-agent default | Build/init change × 4 clients; tests rewritten | Users keep guessing |
| Reversible | yes | yes | yes (empty map = today) | yes |
| Evidence missing | spike Q1 | none | spike Q1, Q9 | — |

Recommendation: **B now, C if a fixed per-agent default is still wanted after.** The evidence shows routing does reach Sonnet; what fails is (1) medium/hard tiers empty, so most work stays on Opus, and (2) headers write `unknown`, so it looks broken. A alone works for one install but is overwritten and conflicts with tiered escalation.

### Assumptions
| Belief | Cheapest check |
|---|---|
| Frontmatter `model: sonnet` is honoured | Temporarily add it to ~/.claude/agents/light-tester.md, call light-tester without a model, check its subagents/*.jsonl `"model"` |
| Param overrides frontmatter | Same, call with `model: opus` |
| Most cost comes from medium steps | Sum tokens per level from 06x conclusions |

### Open questions
1. Do you want fixed per-agent models (developer=Opus, tester=Sonnet) or per-task tiers? Default: per-task tiers, with `claude.medium = sonnet` filled if cost is the goal.
2. Should a fixed per-agent model ever override the tier rule "review ≥ code tier"? Default: no.

### Spike result (2026-12-05)
- `model: sonnet` added to ~/.claude/agents/light-tester.md, then removed (file restored).
- **Same session:** light-tester called with no model → ran on Opus. Agent files are loaded at session start; a change takes effect only in a new session.
- **Fresh session** (`claude -p`): light-tester called with no model → API request and reply on `claude-sonnet-5-5`. **Frontmatter is honoured.**
- Per-call `model` overriding frontmatter: not tested in a fresh session; the Agent tool doc states it.

### Next step
Run the two-call spike (Assumptions row 1–2, ~2 min), then open a request (`light-request`) for option B: record the real subagent model in `runs:` and the tool log, and document that the installed models.json, not the template, is live.


## Round 2 — 2026-12-05
Code at: 6999a5ecc44011ffb4cad9bc4823ba7c4a792548
Depth: full

Idea (user): "propose a plan to set model for each agent. we need a file config for model, then when install these agent will inject to each subagent"

### Framing
- **Job:** one config file says which model each light-* agent runs on; install writes it into every generated agent, so a subagent call with no model runs on it.
- **Affected:** users choosing cost vs quality; the orchestrator (its per-call routing must still work); 4 client generators; maintainers of tests/models.test.mjs and tests/agent-model.test.mjs.
- **Success:** after editing the config and reinstalling, a **fresh** session calls `light-tester` without a model and runs on the configured one (live test in tests/agent-model.test.mjs); unconfigured agents stay model-free.
- **Constraints:** seed files are never overwritten (tools/install.mjs:99); routing passes a per-call model that wins over frontmatter (kit/skills/light-model-routing/SKILL.md §4); no hand edits of generated files.
- **Assumptions:**
  - Frontmatter `model:` is honoured — **verified** (Round 1 spike + this session: call with no model → `claude-sonnet-5-5`).
  - Build reads agent `model` from the kit source — **false (verified)**: tools/build.mjs:128 passes only name, description, tools. The installed `~/.claude/agents/light-tester.md` has `model: sonnet` from a hand edit (dated 20:27), so tests/agent-model.test.mjs test 2 should fail on a fresh install today — **unknown, not run**.
  - Install can read the user's models.json — **believed**: tests/models.test.mjs:28 writes `.light-kit/models.json` before reinstall, so it is on disk at install time; build does not read it yet.

### Questions and answers
Count: 12 (setting 10-20 from profile)

| # | Question | Current behavior | Expected change | Security |
|---|---|---|---|---|
| 1 | Which file holds the per-agent model? | Only tier table `models.json` (kit/templates/models.json); uncommitted `model: sonnet` in kit/agents/light-tester.md | `agents` map inside the installed `models.json` — one file, already seeded, merged by init (kit/init/merge.mjs:23) | ok |
| 2 | Value: model name or tier? | none — new capability | Tier (`easy|medium|hard`) resolved through the client's tier table; a literal model allowed in a client section | ok |
| 3 | Per client? | Tier table is already per client | Top-level `agents` (tiers, portable) + `<client>.agents` (literal names, wins) | ok |
| 4 | Which clients can take it? | claude `.md` frontmatter (verified); codex `.toml`, copilot `.agent.md` — unknown; cursor rules — no agent concept (tools/build.mjs:148) | Emit for claude now; codex/copilot only after a spike; cursor never | ok |
| 5 | Where is the value injected? | `fm()` writes values raw (tools/build.mjs:107) | Add `model` to the claude `fm` object when resolved; omit when empty | rejected: raw value into YAML/TOML — a value with a newline could add `tools:` or other keys and widen the agent's permissions. Safe: validate `^[A-Za-z0-9._:\[\]-]+$` and quote with `q()`; reject the install entry otherwise |
| 6 | Which models.json when several exist? | Routing: nearest wins per key, empty never overrides (routing §1) | Same rule at install: project install reads project then user file; user install reads user file | ok |
| 7 | When does a change take effect? | Agent files load at session start (Round 1 spike) | Reinstall **and** a new session; install report says so | ok |
| 8 | Conflict with per-task routing? | Routing passes `model` per call; it wins (Agent tool doc) | Frontmatter is the **default**; routing still overrides when its tier is set. Document the order: call > agent default > session | ok |
| 9 | Review ≥ code tier rule? | routing §3 | Routing param keeps enforcing it; a cheap default never lowers a routed review | ok |
| 10 | Unknown/typo model name? | unknown how Claude Code reacts | Install warns on names outside a known list (`sonnet|opus|haiku|fable|inherit|claude-*`) but still writes; doctor/status shows effective map | ok |
| 11 | Existing tests? | tests/models.test.mjs:25-41 assert **no** `model:`; tests/agent-model.test.mjs:16-24 assert source `meta.model` + generated `model:` | Replace "no model" with "no model unless configured"; agent-model test reads config, not source | ok |
| 12 | Kit-shipped defaults? | Seed has `claude.easy = sonnet` only | Seed `agents: {}` empty (today's behavior). Defaults like tester=easy are a later choice; seed is written once, so existing installs won't get them | ok |

### Directions
| Direction | What it surfaced | Options |
|---|---|---|
| Actors | User edits config; orchestrator routes; user also calls agents directly (no routing) — the main gain | Frontmatter default |
| Journey | Edit → reinstall → **new session**; forgetting either looks like "doesn't work" | Install report + status line |
| Alternatives | Field in kit/agents source (maintainer-owned, lost per-user); routing-only per-agent default (no reinstall, but needs orchestrator); env var | Config + install injection |
| Solution shape | Build-time static vs per-call dynamic | Hybrid: static default, dynamic override |
| Scale and cost | 12 agents × 4 clients; one wrong default (e.g. reviewer on haiku) silently lowers quality everywhere | Warn when reviewer/security < developer |
| Failure and misuse | YAML/TOML injection via value; stale installed file; typo names | Validate + quote; report |
| Second-order | Tests reversed; docs/model-routing.md "agents carry no tier" must change; light-status could show effective models | Doc update in same request |
| Precedent | 062 routing works; 063 test already expects build to emit model | Reuse 063 test, fix its source of truth |

Stopped after Precedent: no new cases.

### Cases the user did not mention
| Case | Impact × uncertainty | Proposed default |
|---|---|---|
| Model value injects extra frontmatter keys | high × low | Strict regex + quoting, refuse bad values |
| Config changed, no reinstall / same session | high × high | Install report line; light-status shows mismatch between config and installed files |
| Per-task routing silently overridden | high × low | Never: call param wins; document |
| Project and user installs both define light-tester | medium × unknown | Project install uses project config; which file Claude Code loads is unknown → spike |
| Codex/Copilot field names | medium × high | Claude only in first cut |
| Uninstall | low | Generated files removed as today; config stays (seed) |

### Options
| | A. `model:` in kit/agents source (current uncommitted edit) | B. `agents` map in models.json → injected at install (tier or name) | C. Per-agent default applied by routing only (no install change) |
|---|---|---|---|
| Easy | 1-line build change | User-owned, per install, one file with tiers; works without orchestrator | No reinstall; no build/test change |
| Hard | Same for every user; client-specific names; reinstall overwrites user tweaks | Build reads config; tests flip; reinstall + new session to apply | Only when the orchestrator calls; direct calls stay on session model |
| Risk | Low | Injection (mitigated); stale files | Instructions ignored silently |
| Reversible | yes | yes (empty map = today) | yes |
| Evidence missing | — | codex/copilot field; project vs user precedence | — |

**Recommendation: B, Claude first.** It is what the user asked (config → injected), keeps routing authoritative, and empty map reproduces today. A is the wrong owner (kit, not user); C misses direct calls. Revert the uncommitted `model: sonnet` in kit/agents/light-tester.md once B lands, and set `agents: {"light-tester": "easy"}` in your installed config instead.

Draft config:
```json
{
  "easy": "", "medium": "", "hard": "",
  "agents": { "light-tester": "easy", "light-tech-writer": "easy", "light-developer": "hard" },
  "claude": { "easy": "sonnet", "medium": "", "hard": "opus",
              "agents": { "light-reviewer": "opus" } }
}
```
Resolution per client: `<client>.agents[name]` (literal model) → top-level `agents[name]` (tier → `<client>.<tier>` → top-level tier) → nothing.

Sketch of the request (for light-request, not a plan):
1. `resolveAgentModel(kit, client, config)` in tools/build.mjs + validation; claude `fm` gets `model: q(...)`.
2. install.mjs loads nearest models.json and passes it to build; report "N agents with a model; start a new session".
3. Tests: flip models.test.mjs:25-41, rewrite agent-model.test.mjs to drive from config; injection test.
4. Docs: docs/model-routing.md, light-model-routing §1/§4 (order call > agent default > session), template seed `agents: {}`.

### Assumptions
| Belief | Cheapest check |
|---|---|
| Call `model` overrides frontmatter | Fresh session: light-tester (frontmatter sonnet) called with `model: opus` → transcript model |
| Project `.claude/agents` wins over `~/.claude/agents` for same name | Two installs, different models, fresh session |
| Codex toml accepts `model =` per agent | Codex docs/spike before emitting |
| tests/agent-model.test.mjs test 2 fails today | `node --test tests/agent-model.test.mjs` |

### Open questions
1. Values as tiers (portable) or literal model names only? Default: both — tiers at top level, literal names in a client section.
2. Ship kit defaults (e.g. tester/tech-writer = easy) in the seed? Default: no, empty map; you set yours.
3. Codex/Copilot in the first cut? Default: Claude only.

### Next step
Open a request with `light-request` for option B (Claude first), referencing this map. Before it, optionally run the 2-minute override spike (Assumptions row 1).


## Round 3 — 2026-12-05
Code at: bc291d1013938ad5e4fdcef3151827d0bc539345
Depth: full

Idea (user): "how about thinking effort ?" — extend Round 2's per-agent config to reasoning effort.

### Framing
- **Job:** the same config that sets each agent's model also sets how hard it thinks, so cheap steps think less and hard ones more.
- **Affected:** users paying for tokens and waiting on latency; routing (per-task tiers); `runs:` header readers (`thinking:` field, today mostly `unknown`).
- **Success:** a subagent call made under the config runs at the configured effort, visible in its transcript (`output_config.effort`), and `thinking:` in the artifact header shows it.
- **Constraints:** Round 2 decisions (config in models.json, routing call param wins); no secrets; seeds never overwritten.
- **Evidence gathered this round (verified):**
  - The Agent tool has a per-call `effort` parameter: `low|medium|high|xhigh|max`. Its doc says to set it only when the user, CLAUDE.md or **a skill** asks → a light-kit routing rule qualifies.
  - The Agent tool doc mentions **model** frontmatter but **not** effort frontmatter → `effort:` in an agent file is **unknown**.
  - Today's light-tester call (no effort passed): subagent API request had `output_config.effort: "medium"`, `thinking: adaptive` (subagent transcript `api-request` line); its meta.json has no effort field but a `pickedEffortModel` key (meaning unknown).
  - The kit records effort only as `thinking:` in `runs:` headers, filled by the `session-context` hook for the **main** session (docs/usage.md:58, tests/hooks.test.mjs:262); nothing sets effort.

### Questions and answers
Count: 11 (setting 10-20 from profile)

| # | Question | Current behavior | Expected change | Security |
|---|---|---|---|---|
| 1 | Can effort be set per call? | Agent tool `effort` param exists (verified); kit never passes it (kit/skills/light-model-routing/SKILL.md §4 mentions model only) | Routing passes effort with model when configured | ok |
| 2 | Can effort be set in the agent file? | unknown — not in the Agent tool doc | Spike: add `effort: low` to light-tester frontmatter, fresh session, read `output_config.effort` | ok |
| 3 | Bind effort to tier or to agent? | none — new capability | Both, like model: tier entry may carry effort; agent entry may override | ok |
| 4 | Config shape? | Tier values are strings (kit/templates/models.json) | Accept string (model only, back-compatible) or object `{ "model": "sonnet", "effort": "low" }` | ok |
| 5 | Valid values? | Agent tool enum `low…max` (Claude only) | Validate against enum; reject anything else at install/run | rejected: free text into frontmatter — could inject keys. Safe: enum only |
| 6 | Do all models accept every effort? | unknown (Haiku/Sonnet with `max`/`xhigh`) | Spike per model; if rejected, routing drops effort once and reports, like a rejected model name (routing §4) | ok |
| 7 | Default when unset? | Subagent ran at `medium` with no effort passed (verified, one sample) | Unset = pass nothing; client default stays | ok |
| 8 | Does effort escalate on retry? | Routing escalates tier on 2 failures (routing §5) | Escalation follows the tier's effort; no separate effort ladder | ok |
| 9 | Review ≥ code rule? | routing §3 for tier | Same for effort: review effort never below the code's | ok |
| 10 | Is the real effort recordable? | Hook reads main-session effort only; subagent transcripts carry `output_config.effort` | token-usage/session-context fills `thinking:` from the subagent's request | ok — local files only |
| 11 | Other clients? | Codex has a reasoning-effort setting in config.toml (docs/usage.md:58 reads it); Copilot/Cursor per-model only | Claude first; others out of scope | ok |

### Directions
| Direction | What it surfaced | Options |
|---|---|---|
| Actors | Users tuning cost; orchestrator passing params; direct callers (no routing) | Per-call + file default |
| Journey | Frontmatter change needs reinstall + new session (Round 1); per-call works immediately | Per-call first |
| Alternatives | Effort per tier only; per agent only; session-wide `/effort`; do nothing (medium default) | Tier-bound effort |
| Solution shape | Static (frontmatter, unverified) vs dynamic (call param, verified) | Dynamic now, static after spike |
| Scale and cost | `max`/`xhigh` on every medium task multiplies output tokens; `low` on review hides defects | Warn on max/xhigh outside hard; floor for review |
| Failure and misuse | Unsupported effort for a model → call error; injected value | Enum + drop-once fallback |
| Second-order | Tier string → object changes models.json format; light-status/docs show effective table | Back-compatible strings |
| Precedent | Round 2 model design; session-context hook already parses effort | Reuse both |

Stopped after Precedent: no new cases.

### Cases the user did not mention
| Case | Impact × uncertainty | Proposed default |
|---|---|---|
| Frontmatter `effort:` silently ignored | high × high | Spike before emitting; per-call path doesn't depend on it |
| Model rejects an effort level | medium × high | Drop effort, keep model, report once |
| `max` used broadly → cost spike | high × low | Install/routing warns when max/xhigh is set on easy/medium |
| Review run at lower effort than the code | medium × low | Floor rule, as for tier |
| `thinking:` stays `unknown` for subagents | medium × low | Fill from subagent transcript |

### Options
| | A. Effort per tier, passed per call by routing | B. Effort per agent in frontmatter (install) | C. A + B: tier effort per call, agent default in frontmatter |
|---|---|---|---|
| Easy | Uses a verified param; no reinstall; escalation natural | Works for direct calls | Mirrors Round 2 model design exactly |
| Hard | Only when orchestrator calls | Unverified field; reinstall + new session | Two paths to explain |
| Risk | Low | Silent no-op if unsupported | As B for the file part |
| Reversible | yes | yes | yes |
| Evidence missing | model × effort support | frontmatter spike | both |

**Recommendation: A now, C after the frontmatter spike passes.** Same order as model: call param is authoritative, file default is only for direct calls. Draft:
```json
"claude": {
  "easy":   { "model": "sonnet", "effort": "low" },
  "medium": { "model": "sonnet", "effort": "medium" },
  "hard":   { "model": "opus",   "effort": "high" },
  "agents": { "light-reviewer": { "model": "opus", "effort": "high" } }
}
```

### Assumptions
| Belief | Cheapest check |
|---|---|
| `effort:` frontmatter is honoured | Fresh `claude -p` session, light-tester with `effort: low` in file, no param → `output_config.effort` |
| Per-call `effort` overrides frontmatter | Same, pass `effort: high` |
| Sonnet/Haiku accept every level | One call each at `max` |
| Subagent default is always medium | Two more samples, different parent efforts |

### Open questions
1. Bind effort to tiers (one knob per tier) or set it per agent too? Default: tiers, plus per-agent override only after the spike.
2. Allow `max`/`xhigh` in config? Default: yes, with a warning when set on easy or medium.

### Next step
Run the frontmatter spike (Assumptions rows 1–2, ~2 min in a fresh session). Then fold model + effort into one request via `light-request`, referencing Rounds 2–3.

### Spike result — effort frontmatter (2026-12-05)
- `~/.claude/agents/light-tester.md` hand-set to `model: sonnet` + `effort: low`; fresh `claude -p` session called light-tester with **no** model or effort.
- Subagent API request: `model: claude-sonnet-5-5`, `output_config.effort: "low"` (earlier run without `effort:` in the file: `"medium"`). **Effort frontmatter is honoured** → Assumptions row 1 verified; option C is viable.
- Not yet tested: per-call `effort` overriding the file (row 2), Sonnet at `max`/`xhigh` (row 3).


## Round 4 — 2026-12-05
Code at: e8c87f778805add8e6ea857665b8847123169e80
Depth: full

Idea (user): "update the recommended. and make a smart default settings. think about caching, reduce cost, speed but always get the best quality"

### Framing
- **Job:** ship default model + effort settings that cost less and run faster than "everything on Opus at default effort" **without** lowering the quality of decisions, code and reviews.
- **Affected:** users (cost, wait time, rework); routing; cache behaviour across subagent calls.
- **Success:** per request, fewer cache-write tokens and lower total cost than today, review findings and rework not worse (same or fewer review turns, no escalations caused by under-rating).
- **Constraints:** quality is the hard constraint, cost and speed are optimised under it; Rounds 2–3 mechanics (config in models.json, frontmatter verified for `model` and `effort`, call param wins).
- **Evidence gathered this round (verified, subagent transcripts of this project):**
  - Every subagent call starts with a ~14.5k-token prompt (system prompt, tools, instructions): first call **writes** it to cache.
  - Same agent + same model called again within the cache window → **reads** 14,469 tokens from cache (light-tester Opus → Opus).
  - Same agent, **different model** → full rewrite (Opus tester then Sonnet tester: 14,536 written, 0 read). **The cache is per model.**
  - Different agents, **same model** → share a ~9,170-token common prefix (tech-writer/tester on Sonnet, two agents on Opus); the agent-specific part (~5–6k) is written per agent.
  - Effort is sent in `output_config`, not in the prompt (Round 3 spike) → **believed** not to break the cache.

### Questions and answers
Count: 12 (setting 10-20 from profile)

| # | Question | Current behavior | Expected change | Security |
|---|---|---|---|---|
| 1 | What breaks the cache? | Routing may switch an agent's model per task (kit/skills/light-model-routing/SKILL.md §4) → rewrite of ~14.5k each switch (verified above) | Keep **one model per agent**; vary **effort** per task instead | ok |
| 2 | Does effort change break the cache? | unknown (believed no) | Spike: same agent+model, two efforts, check `cache_read_input_tokens` on the second | ok |
| 3 | Which agents need the strongest model for quality? | All on session model (Opus) unless routed | Judgment gates: brainstormer, product-owner, business-analyst, ux-designer, architect, tech-lead, developer, reviewer, security-reviewer → Opus | ok |
| 4 | Which can drop to Sonnet without quality loss? | tester/tech-writer often routed to Sonnet in 062 (meta.json above) | tester (runs suites, reports), tech-writer (summaries, docs) → Sonnet; escalate when the task is hard | ok |
| 5 | Haiku anywhere? | not used | No default: savings small next to cache rewrite + quality risk; opt-in only | ok |
| 6 | How should tiers work now? | tier → model (models.json) | tier → **effort** (easy=low, medium=medium, hard=high); tier model becomes a **minimum** (hard ⇒ at least Opus) | ok |
| 7 | Can routing downgrade a model? | yes, if tier names a cheaper model | No: routing may only raise an agent's model (quality first, keeps cache) | ok |
| 8 | Escalation ladder? | one tier up (routing §5) | Effort up first (low→medium→high→xhigh), then model up; `max` only as last retry | ok |
| 9 | Reviews? | ≥ code tier (routing §3) | reviewer/security-reviewer default Opus **high**, never lowered by a tier | ok |
| 10 | Tiny tasks — spawn or inline? | orchestrator spawns subagents for discover, review, conclude (kit/agents/light-orchestrator.md:15) | Each spawn costs ≥ ~9–15k prompt tokens; batch small easy steps into one call, keep spawning for isolation-worthy steps | ok |
| 11 | Speed levers? | parallel groups exist (workflows) | Sonnet+low for mechanical steps; keep parallel review/test; effort low on easy | ok |
| 12 | How to know it worked? | usage per artifact (`usage:` headers), `.light-kit/usage.json` | Record model+effort per run (`thinking:` from subagent request), compare cost/review turns over the next requests | ok — local files only |

### Directions
| Direction | What it surfaced | Options |
|---|---|---|
| Actors | Cost-sensitive user vs. quality-sensitive reviewer of the output | Quality gates fixed on Opus |
| Journey | First request after install pays cache writes per model used; later steps reuse | Fewer distinct models per request |
| Alternatives | Model-per-task (today), model-per-agent + effort-per-task, all Opus with effort tiers | Model per agent + effort per task |
| Solution shape | Static agent model (cache-friendly) + dynamic effort (cheap knob) | Hybrid |
| Scale and cost | 12 agents × 2 models ⇒ at most 2 shared prefixes; adding Haiku = third prefix | Two models max by default |
| Failure and misuse | Under-rated task on Sonnet low → wrong output → rework costs more than saved | Floor + escalation; when unsure, higher (routing §2) |
| Second-order | "Agents have no fixed tier" (docs/model-routing.md) is reversed; tests flip (Round 2 Q11) | Docs + tests in the same request |
| Precedent | 062: tester/tech-writer on Sonnet, reviewer on Opus — matches this split | Adopt |

Stopped after Precedent: no new cases.

### Cases the user did not mention
| Case | Impact × uncertainty | Proposed default |
|---|---|---|
| Model switching per task wipes the cache | high × low (verified) | Model fixed per agent; tiers move effort |
| Cheap review lets defects through | high × low | Reviewers Opus high, never lowered |
| Effort change breaks cache too | medium × medium | Spike (Q2); if it does, effort per agent only |
| Cache window expires between steps (long human pauses) | medium × low | Accept; nothing to configure |
| User session not on Opus (main session = orchestrator) | medium × unknown | Kit can't set it; light-status warns when the session model is below the hard tier |
| Sonnet tester writes `tdd: independent` tests for hard tasks | medium × low | Hard tier ⇒ at least Opus ⇒ escalates automatically |

### Options
| | A. Model per task (today, Rounds 2–3) | B. Model per agent, effort per task (**new**) | C. All Opus, effort per task |
|---|---|---|---|
| Quality | Depends on rating; under-rating hits model and effort | Gates fixed on Opus; only effort moves | Highest |
| Cost | Cache rewrites on every model switch | Two shared prefixes; Sonnet for tester/writer; low effort on easy | Highest model price; savings only from effort |
| Speed | Mixed | Faster on mechanical steps | Slowest |
| Reversible | yes | yes (edit config, reinstall) | yes |
| Evidence missing | — | effort/cache spike (Q2) | — |

**Recommendation (replaces Rounds 2–3): B.** Quality-critical agents always run on Opus; only tester and tech-writer default to Sonnet. The per-task knob becomes effort, which is cheap to change and believed cache-neutral; the model only goes **up** (hard tier or escalation), never down. C is the fallback if you rank quality over everything else and cost is no concern.

### Smart default settings (seed for `models.json`)
```json
{
  "claude": {
    "tiers": {
      "easy":   { "effort": "low" },
      "medium": { "effort": "medium" },
      "hard":   { "effort": "high", "minModel": "opus" }
    },
    "agents": {
      "light-brainstormer":      { "model": "opus",   "effort": "high" },
      "light-product-owner":     { "model": "opus",   "effort": "medium" },
      "light-business-analyst":  { "model": "opus",   "effort": "medium" },
      "light-ux-designer":       { "model": "opus",   "effort": "medium" },
      "light-architect":         { "model": "opus",   "effort": "high" },
      "light-tech-lead":         { "model": "opus",   "effort": "high" },
      "light-developer":         { "model": "opus",   "effort": "medium" },
      "light-reviewer":          { "model": "opus",   "effort": "high", "fixed": true },
      "light-security-reviewer": { "model": "opus",   "effort": "high", "fixed": true },
      "light-tester":            { "model": "sonnet", "effort": "medium" },
      "light-tech-writer":       { "model": "sonnet", "effort": "low" }
    }
  }
}
```
Rules the defaults rely on:
- **Install:** each agent's `model` + `effort` → its frontmatter (verified to work). Used for direct calls and as the cache-stable baseline.
- **Routing per call:** pass `effort` = tier effort; pass `model` only when the tier's `minModel` or an escalation is **stronger** than the agent's model. Never pass a weaker model.
- **`fixed: true`:** tiers never lower that agent's effort (reviews).
- **Escalation:** effort +1 (up to `xhigh`), then model +1; `max` only on the last retry.
- **Seed only:** written once; existing users opt in by copying. Empty or missing entries = today's behaviour.
- **Orchestrator:** runs in the main session; the kit can't set it. Recommend Opus for the session.

### Assumptions
| Belief | Cheapest check |
|---|---|
| Changing effort keeps the cache | Two calls light-tester (Sonnet) low then high within 5 min; second shows `cache_read_input_tokens` ≈ 14.5k |
| Sonnet medium tester ≈ Opus tester quality for run-and-report | Compare review turns/escalations over the next 3 requests |
| Low effort is enough for tech-writer conclusions | Same: conclusion corrections over next requests |
| Per-call `effort` overrides frontmatter | One call with `effort: high` to a `effort: low` agent |

### Open questions
1. Tester default: Sonnet **medium** (my default) or the **low** you set for the spike? Default: medium — it also designs test cases from acceptance criteria.
2. Ship these as the seed for new installs, or keep the seed empty and document them? Default: ship as seed (empty = today's behaviour is still available).

### Next step
Run the effort/cache spike (Assumptions row 1, ~1 min). Then open one `light-request` for option B with these defaults, citing Rounds 2–4.

### Spike result — effort vs cache (2026-12-05)
- Fresh `claude -p` session (scratch folder), light-tester called twice in a row, no model, `effort: "low"` then `effort: "high"`. The installed file no longer had `model:`/`effort:` lines, so both ran on the session model (`claude-opus-5-5`).
- Requests carried `output_config.effort` `low` then `high` → per-call effort is applied.
- Call 1: 9,345 written to cache, 0 read. Call 2: **9,004 read**, 341 written. **Changing effort keeps the cache** (Assumptions row 1 verified); 341 new tokens is a small part, cause unknown.
- Still untested: per-call effort overriding an `effort:` in the agent file (file had none at test time).
