---
step: understand
runs:
  - agent: light-orchestrator
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 4 input · 185,360 cache read · 12,229 cache write · 3,016 output · 200,609 total
  time: 29s
---

# Understanding

Brainstorm: reused `brainstorms/2026-12-05-skill-slash-subagent.md` (Round 1, option 1; spike result). Not run again.

## Restatement
1. Claude Code install writes `context: fork`, `agent: light-brainstormer`, `background: false` into the generated `light-brainstorm` skill, so a typed `/light-brainstorm` (or a Skill-tool call) runs in the agent on its own model and effort. Other clients and other skills unchanged.
2. The usage hook counts a forked agent run, which today leaves no `Agent`/`Skill` tool call.

## Prior requests
- 064-agent-model-effort: install writes `model`/`effort` into agent frontmatter (tools/build.mjs:172-173); reused — the fork inherits them (spike verified).
- 062-skill-usage-channels: hook counts typed `/light-<skill>` prompts (kit/hooks/checks/agent-skill-usage.mjs:124-130) — the skill side of a fork is already counted; only the agent side is missing.
- R-018 (channels of a tracker) applies: the typed fork is a channel the hook does not see.

## Facts verified now
- Skill frontmatter fields `context`, `agent`, `background` exist in Claude Code v2.1.337 (brainstorm, Assumptions).
- `subagents/*.meta.json` of a fork: `agentType`, `model`, **no `toolUseId`, no `description`**. Agent-tool spawns carry `toolUseId` (20 recent meta files checked). So a meta file without `toolUseId` identifies a fork; one with it is already counted by the `Agent` call → no double count.

## Assumptions
- The hook can locate the session's `subagents/` folder from the Stop payload (`transcript_path`) — verify in discovery.
- The light-brainstormer agent has no Skill tool → no recursion (kit/agents/light-brainstormer.md tools: Read, Grep, Glob, Write, Edit) — keep it so, with a test.

## Open questions (defaults adopted)
- Other skills forked → no, only `light-brainstorm`.
- Where the skill→agent pairing lives → in the kit skill source frontmatter (`agent:`), emitted only for Claude — tech-lead decides.
- Fork's `Code at:` without Bash → the skill body tells the agent to write `unknown` when no commit is given, or read `.git/HEAD` — tech-lead decides (R-013: ask only what its tools allow).

## Requirements
1. Generated `.claude/skills/light-brainstorm/SKILL.md` has `context: fork`, `agent: light-brainstormer`, `background: false`; no other generated skill has them; Copilot/Codex/Cursor skills unchanged.
2. light-brainstormer's tools stay without Skill/Agent (test).
3. The usage hook counts a forked run as `agent: light-brainstormer` (from a meta file without `toolUseId`), once per fork, against the working request; Agent-tool spawns are not counted twice.
4. Docs name the fork and the counting channel.

## Triage
| Criterion | Score | Why |
|---|---|---|
| Scope | 1 | build generator + one hook + tests |
| Ambiguity | 1 | meta.json location and dedupe to confirm |
| Risk | 1 | hook runs on every stop; must stay silent and best-effort |
| Novelty | 1 | new frontmatter fields, new record source |
| Impact | 1 | changes how `/light-brainstorm` runs for all Claude users |
Total 5 → **standard**.

## Routing
- brainstorm: — reused brainstorms/2026-12-05-skill-slash-subagent.md
- understand: medium — ambiguity 1
- discover: medium — ambiguity 1, scope 1
- plan: medium — scope 1, novelty 1
- implement: medium — per task level
- verify-and-review: medium — risk 1, never below code tier
- fix: medium — task tier
- conclude: easy — small change

## Agent plan
Baseline standard roster; no change.
