---
step: 10-understanding
runs:
  - agent: light-orchestrator
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 2 input · 92,819 cache read · 3,746 cache write · 1,057 output · 97,624 total
  time: 11s
---

# Understanding

Brainstorm: reused brainstorms/2026-12-05-skill-usage-undercount.md (round 1, Code at fbd8c47; written this session); not re-run. Option A, Q1, Q2, Q10, Q11 apply.

## Restatement
The `agent-skill-usage` hook counts a skill only from a `Skill`-like tool call or a Read-kind read of an installed `SKILL.md`. Add two channels: (1) a prompt that runs a `/light-<skill>` command, (2) a shell command that reads an installed `light-*/SKILL.md`.

## Prior requests
- 051 (per-spec usage), 053 (reconcile agents from `runs:`; `skillRead`), 058: kept — same state file, same `recordCall` dedupe, same request resolution.
- R-006: no back-fill; R-011: this closes part of the manual-`record-usage` gap for skills.

## Facts from the code (map, verified at 1d69a1a)
- Events: `['post-tool', 'stop']` (`kit/hooks/checks/agent-skill-usage.mjs:163`). `ctx.prompt` exists for the `prompt` event (`kit/hooks/lib/normalize.mjs:78`).
- `skillRead` requires `ctx.tool.kind === 'read'` and matches `SKILL_FILE` (`.claude|.github|.copilot|.agents/skills/light-*/SKILL.md`).
- Claude Code registers `UserPromptSubmit` for all checks via `run.mjs --event prompt` (`~/.claude/settings.json`).

## Decisions (rule 10)
- Prompt match: only at the start of the prompt (after whitespace) `/light-<name>` followed by end or whitespace, or the tag `<command-name>/light-<name></command-name>` anywhere — the command syntax, no language keyword (R-003). One count per prompt.
- Skill must be known: the name is accepted only if an installed skill folder `<name>/SKILL.md` exists in a client skills dir (project or user level) — a typo or `/light-foo` counts nothing. Discovery confirms where to look.
- Shell read: a shell command naming an installed `light-*/SKILL.md` path matching `SKILL_FILE`, where the command is a reader (`cat`, `sed`, `head`, `tail`, `less`, `more`, `awk`, `bat`, `grep`?) — discovery/plan decide whether any mention counts; default: any mention in a shell command except a write/redirect target counts once per skill per call.
- Prompt event has no tool_use_id: dedupe key `prompt:<session_id>:<hash of prompt>` when a session id exists, else none (a prompt hook fires once per prompt).
- Table header gets one sentence: command skills count when run by the user or a tool, not when a workflow performs their step (map open question 1).

## Requirements
1. `agent-skill-usage` handles the `prompt` event: a `/light-<skill>` command counts one use of that skill against the working request (or `(no request)`).
2. A shell call reading an installed `light-*/SKILL.md` counts like a Read of it.
3. Unknown names, quoted mid-sentence `/light-x`, and kit source paths (`kit/skills/`) count nothing.
4. Table header note on command skills.
5. Docs (`kit/hooks/README.md`, `kit/instructions/core.md` if it describes the channels) carry the same channel list (R-012).

## Acceptance criteria
- AC1: prompt `/light-plan 062` → `skills['light-plan'] = 1`; `<command-name>/light-review</command-name>` → 1; `please run /light-plan` → 0; `/light-nope` → 0 (tests).
- AC2: Bash `sed -n 1,80p ~/.claude/skills/light-triage/SKILL.md` → 1; `sed … kit/skills/light-triage/SKILL.md` → 0 (tests).
- AC3: every assertion has a fixture that can fail it (R-009); `npm test` passes.

## In scope / Out of scope
- In: hook check, usage-stats lib if needed, tests, hook docs.
- Out: option B (artifact evidence), back-fill, Copilot live verification, adding `Skill` to agent tools.

## Triage
Scores: scope 1, ambiguity 0, risk 1, novelty 0, impact 1 (total 3)
Workflow: standard
Why: one hook and its tests, behavior settled by the map; touches a hook every project runs.

## Routing
- brainstorm: medium — reused brainstorms/2026-12-05-skill-usage-undercount.md
- understand: medium — impact 1
- discover: easy — map holds the code facts; confirm skill dirs and payload fields
- plan: medium — two channels, dedupe
- implement: medium — hook code and tests, TDD
- verify-and-review: medium — risk 1
- fix: medium
- rules: easy
- conclude: easy

## Agent plan
- Baseline: standard roster.
- discover: light-tech-lead as subagent, short file.
- plan, implement, fix, rules: light-orchestrator in this session — design settled here; handing it over re-reads it (061 precedent).
- verify-and-review: light-tester and light-reviewer as parallel subagents.
- conclude: light-tech-writer as subagent.
