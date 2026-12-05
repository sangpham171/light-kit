---
step: discover
runs:
  - agent: light-tech-lead
    model: unknown
    thinking: unknown
    level: medium
usage:
  tokens: 2 input · 101,335 cache read · 2,624 cache write · 1,008 output · 104,969 total
  time: 2m 22s
---

# Discovery

Reused: brainstorms/2026-12-05-skill-slash-subagent.md Round 1 (Options, Spike result), verified against aaad6fe.

## Prior requests
- 064-agent-model-effort: `tools/build.mjs` writes `model`/`effort` into Claude agent frontmatter (CLIENTS.claude); fork inherits them (spike A1). Reused.
- 062-skill-usage-channels: prompt event counts a typed `/light-<skill>` (`promptCommand`, agent-skill-usage.mjs). Skill side of a typed fork is already counted.
- 042/051: stats shape and per-request copy (`usage-stats.mjs`); R-002 sanitising applies to any new field.

## Relevant code
| Area | Fact (file) |
|---|---|
| Skill source parse | `parseDoc` (tools/build.mjs:23-36) keeps every `key: value` of kit frontmatter in `meta`; `load('skills')` reads `kit/skills/<n>/SKILL.md`. An extra `agent:` key is already parsed, never emitted. |
| Claude skill emit | `CLIENTS.claude` (tools/build.mjs ~172-176): `fm({ name, description })` per skill; `fm` drops `undefined` values, so optional keys can be added as `context: x && 'fork'`. Copilot/Codex emit their own `fm({name, description})`; Cursor emits `.mdc` rules — none touched if only `claude()` changes. |
| Agent tools | Kit `tools: [read, write]` maps through `TOOLS.claude` to Read, Grep, Glob, Write, Edit; the vocabulary has no Skill/Agent entry, so no kit agent can be granted them today. |
| Lint | `lint(kit)` (tools/build.mjs ~118) checks names, workflow refs, `purpose`; no check on a skill→agent reference. |
| Tests on skill frontmatter | tests/kit.test.mjs:105-117 (every command is a skill per client), 198-300 (brainstorm skill/agent text, paths per client); tests/models.test.mjs:154-160 (each frontmatter line is one `key: value`), :41-42/181 (agent model/effort lines). None asserts the absence of extra skill keys. |
| Usage hook | kit/hooks/checks/agent-skill-usage.mjs: events prompt, post-tool, stop. Stop runs only `reconcileAll` (header `runs:` → counts rise to header count, never fall). Post-tool counts `callOf` / skill reads, then `reconcile` of the served and written request. |
| Dedupe | `recordCall` (usage-stats.mjs) skips an `id` in `stats.recent`, bounded to 200 (RECENT_LIMIT) and shared by every agent/skill call. `readStats` rebuilds `{version, recent, requests}` only — any other top-level key is dropped on the next save. Writers: hook, kit/hooks/record-usage.mjs, tools/backfill-usage.mjs — all via readStats/saveStats. |
| Name safety | `recordCall` does `bag[name] = …` on a plain object; `cleanName` only trims/limits. A `__proto__` agent name would hit the prototype (R-020). |
| Payload | `normalize` keeps the raw payload as `ctx.payload`; nothing normalises `transcript_path`. token-usage (post-tool) reads `payload.transcript_path ?? transcriptPath` and `session_id`; rule-checks reads `session_id` on stop; model.mjs/effort.mjs read `transcript_path` for Claude. Claude Code sends `session_id`, `transcript_path`, `cwd` as common fields on every hook event, Stop included (documented; not asserted by a repo test for Stop). |
| Registration | Claude Stop hook registered (build.mjs HOOK_CLIENTS); PostToolUse matcher includes Agent/Skill. No SubagentStop registration. |

## Fork record (verified on disk, ~/.claude/projects)
- Layout: `<transcript without .jsonl>/subagents/agent-<agentId>.meta.json` + `agent-<agentId>.jsonl`.
- 250 meta files: 249 Agent-tool spawns, all with `toolUseId` and `description`; 1 fork (spike, session 1973838a…): `{"agentType":"light-tester","isBuiltIn":false,"requestShape":"foreground","requestNonInteractive":true,"model":"claude-sonnet-5-5",…}` — no `toolUseId`, no `description`, no `finished`.
- Agent spawns from inside a REPL carry `toolUseId: "repl_…"` (+ `enclosingToolUseId`): still have `toolUseId`, so the rule "no toolUseId = fork" holds for them.
- The fork's `agent-<id>.jsonl` first line is the user message = skill body (+ arguments), `isSidechain: true`, `sessionId`, `cwd`.
- Unknown: the meta of a fork started by a **Skill tool call** (model-invoked) — may carry the Skill call's `toolUseId`. Spike needed (plan T1).

## Conventions
- Hooks: silent, best-effort, never throw to the client (agent-skill-usage header comment; run.mjs fails open).
- Tests spawn `run.mjs` with a JSON payload (tests/agent-skill-usage.test.mjs helpers `run`, `stop`, `agentCall`); `stop(dir)` sends only `{cwd}` today.
- Conventional Commits; TDD on; `npm test` runs lint + all tests.

## Constraints
- Claude only; generated files for copilot/cursor/codex byte-identical.
- No recursion: forked agent must not have Skill/Agent tools.
- Stop runs every turn: scan must be cheap (one `readdir` of the current session's `subagents/`, small JSON reads, first line only of the fork transcript).
- Paths come from the payload: accept only an absolute `*.jsonl` transcript path and `agent-[A-Za-z0-9_-]+.meta.json` names.

## light-brainstorm wording in a fork (R-013)
- kit/agents/light-brainstormer.md step 2: `Code at:` is "the commit it was given, or `unknown`" — in a fork nobody gives one; the agent has Read but no Bash. A Read-only path exists: `.git/HEAD` → `ref: refs/heads/<b>` → `.git/refs/heads/<b>` or a `.git/packed-refs` line; else `unknown`.
- Skill step 1 "Ask the user at most three questions … If the user gave enough to start, start" and agent Rules "When the user invoked you, ask at most three …": a fork cannot wait for an answer mid-run (it returns once). Needs: in a fork, adopt the defaults, write the map, list the questions with defaults in the reply.
- Agent step 2 "Apply the light-brainstorm skill": in a fork the skill text is already the task; reading SKILL.md again is wasted tokens — say so.
- Skill step 4 "If a request folder is active, add one bullet … in 00-request.md": the agent has Edit, allowed; agent rule says the orchestrator adds it — conflict exists today, unchanged by this request (out of scope, note only).

## Reuse candidates
- `namedRequest` + `workingRequest` (same request rule as the prompt path), `count()`, `cleanName`, `UNSAFE_KEYS` idea from build.mjs.

## Unknowns / risks
- Skill-tool fork meta shape (above) — spike.
- Count order: if a `runs:` header crediting light-brainstormer is reconciled before the fork is counted, the fork adds +1 on top (counts never fall). Fork scan must run before every reconcile.
- `stats.recent` is shared and bounded to 200; fork ids stored there could age out and be counted again on a later stop of the same session.
- tools/backfill-usage.mjs does not import past forks (R-018 channel); only one historical fork exists (the spike, not a kit skill).
