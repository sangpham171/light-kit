---
step: plan
runs:
  - agent: light-tech-lead
    model: unknown
    thinking: unknown
    level: medium
usage:
  tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
  time: 1m 47s
---

# Plan

## Decisions
| Decision | Choice | Reason |
|---|---|---|
| Where skill→agent pairing lives | `agent: light-brainstormer` in kit/skills/light-brainstorm/SKILL.md frontmatter; build derives `context: fork` + `background: false` for Claude only; lint checks the agent exists | One source beside the skill; other clients ignore the key. |
| Which skills fork | Only light-brainstorm; a test pins the set of skills carrying `agent:` | Orchestrating skills must stay in the main session (00-request decision). |
| When the hook scans meta files | On stop, before `reconcileAll`; and on post-tool only when an artifact write triggers `reconcile`, before it | A fork must be counted before any header reconcile, else counts-never-fall adds +1; no I/O on other events. |
| What is a fork | A `subagents/agent-<id>.meta.json` without `toolUseId` (T1 may widen to "without `description`") | 249/249 Agent-tool spawns carry both; the spike fork carries neither. |
| Dedupe id | `agentId` from the file name, kept in a new top-level `forks` list (bounded 500) in agent-skill-usage.json | `recent` is shared and bounded to 200: a fork id could age out and be counted again on a later stop. |
| Which request gets the count | `namedRequest` over the first user message of `agent-<id>.jsonl`, else `workingRequest` | Same rule as the prompt that counts the skill side (R-012). |
| Agent name source | `agentType` in the meta file, not the kit pairing | Count what actually ran (R-021, pending). |
| Clients | Hook scan for `client === 'claude'` only | Only Claude writes `subagents/`. |

## Tasks
- [x] 1. Spike: meta shape of a Skill-tool fork — level: easy — files: scratch skill `~/.claude/skills/lk-fork-test2` (deleted after), 50-implementation.md — goals: record whether a fork started by the model's Skill tool writes `toolUseId`/`description` in its meta (supports AC 3, no double count) — tdd: n/a — spike — verify: 50-implementation.md lists the meta keys of one typed fork and one Skill-tool fork, and the classification rule T5 uses — commit: `docs(spec): record skill-tool fork meta spike`
- [x] 2. Claude build emits the fork for light-brainstorm — level: medium — files: kit/skills/light-brainstorm/SKILL.md, tools/build.mjs (`CLIENTS.claude`, `lint`), tests/kit.test.mjs — goals: (AC 1) Claude `light-brainstorm/SKILL.md` frontmatter has `context: fork`, `agent: light-brainstormer`, `background: false`; (AC 1) no other Claude skill has any of the three keys; (AC 1) Copilot, Codex, Cursor brainstorm outputs have none of them; lint reports a skill whose `agent:` names no kit agent; (AC 2) Claude light-brainstormer `tools:` is exactly `Read, Grep, Glob, Write, Edit` — failing first: the four frontmatter assertions (fail before the emit change); lint fixture = `loadKit()` copy with `meta.agent = 'light-nope'`; set of kit skills with `meta.agent` deep-equals `['light-brainstorm']` (fails today: empty) — verify: `node --test tests/kit.test.mjs tests/models.test.mjs`, then `npm test` — commit: `feat(build): fork light-brainstorm into light-brainstormer on Claude`
- [ ] 3. Brainstorm wording for a fork (R-013) — level: easy — files: kit/skills/light-brainstorm/SKILL.md, kit/agents/light-brainstormer.md, tests/kit.test.mjs — goals: (AC 1) without a given commit and without a shell, the agent reads `.git/HEAD`, the ref it names (`.git/refs/heads/<b>` or `.git/packed-refs`) and writes that hash, else `unknown`; in a fork it does not stop to ask: it adopts each question's proposed default, writes the map and lists the questions with defaults in its reply; it does not read SKILL.md again when the skill text is its task — failing first: one canonical sentence constant per rule, asserted in both installed skill and agent (R-012); before the edit both files lack it — verify: `node --test tests/kit.test.mjs` — commit: `docs(kit): let light-brainstormer run as a slash-command fork`
- [ ] 4. Stats keep a fork list and refuse unsafe names — level: medium — files: kit/hooks/lib/usage-stats.mjs, tests/agent-skill-usage.test.mjs (or tests/record-usage.test.mjs) — goals: (AC 3) `readStats` keeps `forks` as strings only, last 500, non-array → `[]` (R-002); `recordFork(stats, id)` returns false for a known id; `record-usage` and backfill round-trips keep `forks`; `recordCall` returns false for `__proto__`/`constructor`/`prototype` names (R-020) — failing first: file with `forks: ["a", 3, {}]` → `["a"]`; record-usage run on a file holding `forks: ["a"]` still holds it (fails today: dropped); `recordCall` with `__proto__` → false and `Object.getPrototypeOf(row.agents) === Object.prototype` — verify: focused test files, `npm test` — commit: `feat(hooks): keep counted fork ids in usage stats`
- [ ] 5. Usage hook counts forks from subagents meta — level: medium — files: kit/hooks/checks/agent-skill-usage.mjs, tests/agent-skill-usage.test.mjs — goals: (AC 3) a fork meta counts `agentType` once against the request rule above; an Agent-spawn meta is never counted; a second stop adds nothing, even after 250 later Agent calls; a header crediting the same agent written in the same turn yields 1, not 2; invalid input is silent — failing first (stop payload gets `transcript_path`, fixture session folder with `subagents/`): (a) fork meta → `light-brainstormer: 1` in 001-x and in its request copy; (b) Agent-spawn meta (toolUseId + description) beside it → still 1; (c) stop twice, and 250 `agentCall`s in between → 1; (d) fork transcript names `specs/002-y`, working request 001-x → counted in 002-y, not 001-x (both requests exist); (e) missing, relative or non-`.jsonl` `transcript_path`, malformed meta JSON, missing or non-string `agentType`, `agentType: "__proto__"`, file name not `agent-<id>.meta.json` → no count, exit 0, empty stderr, while a valid fork beside them still counts; (f) post-tool Write of an artifact whose `runs:` credits light-brainstormer while the fork meta exists, then stop → 1; (g) `--client codex` stop with the same payload → no count; (h) mode `off` → no file written. Read only the first line (≤64 KB) of `agent-<id>.jsonl` — verify: `node --test tests/agent-skill-usage.test.mjs`, `npm test` — commit: `feat(hooks): count slash-command forks as agent runs`
- [ ] 6. Docs: fork and counting channel — level: easy — files: docs/usage.md (Brainstorming), docs/safety-hooks.md, kit/hooks/README.md, agent-skill-usage.mjs header comment — goals: (AC 4) docs say `/light-brainstorm` runs in light-brainstormer on Claude (reinstall + new session needed), other clients inline; the channel list (R-018) adds forks read from `subagents/*.meta.json` and states what is not seen (forks before this version; `backfill-usage` does not import forks) — tdd: n/a — docs — verify: `grep -n "subagents" docs/safety-hooks.md kit/hooks/README.md` shows the same sentence (R-012), `npm test` — commit: `docs(hooks): document skill forks and their usage count`

Each task = one verified, coherent commit. `status.md`: `version_bump: minor` (new capability).

## Risks
- Skill-tool fork may carry `toolUseId` → missed or double counted; T1 decides the rule before T5.
- Stop payload `transcript_path` is documented but not yet observed by a repo test for Stop; T5 is best-effort (no path → no count). T1 can log one real Stop payload's keys if cheap.
- Meta format is internal to Claude Code and may change; scan must fail silent.
- Claude Code may change skill `context`/`agent` semantics; only one skill depends on it, reversible by dropping one key.
- A fork no longer lets the user answer questions mid-brainstorm (accepted default in 00-request).

## Test strategy
- Generator: build/install into temp dirs, assert frontmatter per client (positive on Claude, negative on the three others whose source carries `agent:` — R-009).
- Hook: spawn `run.mjs` with stop/post-tool payloads over a fixture session folder; every negative case has a valid fork beside it so "nothing counted" can fail.
- Prose: canonical sentence constants asserted in each installed file that carries them.

## Parallelisable tasks
- T2, T3, T4 are independent (T2 and T3 both touch kit/skills/light-brainstorm/SKILL.md: frontmatter vs body — run sequentially or merge carefully).
- T5 needs T1 and T4. T6 after T2 and T5.
