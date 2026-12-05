---
step: conclude
runs:
  - agent: light-tech-writer
    model: unknown
    thinking: unknown
    level: easy
usage:
  - step: 00-request
    tokens: 48 input · 1,263,187 cache read · 74,706 cache write · 15,194 output · 1,353,135 total
    time: 23m 31s
  - step: 10-understanding
    tokens: 4 input · 185,360 cache read · 12,229 cache write · 3,016 output · 200,609 total
    time: 29s
  - step: 20-discovery
    tokens: 2 input · 101,335 cache read · 2,624 cache write · 1,008 output · 104,969 total
    time: 2m 22s
  - step: 40-plan
    tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
    time: 6m 57s
  - step: 50-implementation
    tokens: 32 input · 1,933,005 cache read · 34,998 cache write · 6,907 output · 1,974,942 total
    time: 15m 26s
  - step: 60-conclusion
    tokens: 10 input · 720,033 cache read · 17,423 cache write · 1,649 output · 739,115 total
    time: 1m 2s
  - step: total
    tokens: 96 input · 4,202,920 cache read · 141,980 cache write · 27,774 output · 4,372,770 total
    time: 49m 50s
---

# Conclusion

## Summary
- For Claude Code users: typing `/light-brainstorm` (or the model calling the Skill tool) now runs in the `light-brainstormer` agent, on that agent's own model and effort (request 064). Other skills and other clients (Copilot, Codex, Cursor) are unchanged.
- The usage hook counts these runs as `light-brainstormer`, once per run. Agent-tool spawns are not counted twice.
- Action needed: reinstall the kit and start a new session.
- Review: 1 turn, 7 findings (F-1.1 to F-1.7), all fixed or recorded (F-1.7 as TD-5).

## What changed
Range: `97027b5..HEAD` on `feat/065-skill-fork-agent`. Spec and log commits not in the table: aaad6fe (request), 6179869 (plan), 9599722 (implementation log), 8ec165f (tool log).

| Area | Files | Commits |
|---|---|---|
| Spike (meta of a Skill-tool fork) | 50-implementation.md | 86555f3 |
| Claude build emits `context: fork`, `agent`, `background: false` for light-brainstorm; lint for unknown agent | kit/skills/light-brainstorm/SKILL.md, tools/build.mjs, tests/kit.test.mjs | e027725, 9e5d3d1 |
| Fork wording: no shell, no questions, no second read, adds the request reference | kit/skills/light-brainstorm/SKILL.md, kit/agents/light-brainstormer.md | 4c75dc5, cb4e3da |
| Stats keep fork ids; unsafe names refused | kit/hooks/lib/usage-stats.mjs | b21d9f4, a05d4e0 |
| Hook counts forks from `subagents/*.meta.json` (no `toolUseId` = fork); baseline `forksSince`; regular, bounded files only | kit/hooks/checks/agent-skill-usage.mjs | c6d87a8, a05d4e0, af588a1, 91c3fa8 |
| Docs | docs/safety-hooks.md, kit/hooks/README.md | 632dd58, f78007f |
| Rules and spec logs | .light-kit/rules.md, specs/065-skill-fork-agent | 65bb358, e5f510c, 3ffabb7 |

Rules updated (65bb358): R-006 confirmed at count 3 (manual check); R-012 count 9; R-018 count 2; duplicate R-020/R-021 renumbered R-022/R-023.

## Decisions
- Pairing lives in the skill source (`agent:`); build derives the fork keys for Claude only.
- Only light-brainstorm forks; a test pins the set.
- Fork = meta file without `toolUseId` (both typed and Skill-tool forks match, spike).
- Dedupe by agent id in a bounded `forks` list (500), separate from `recent`.
- Forks scanned before every reconcile so a same-turn header does not double count.
- Agent name from `agentType`, validated; no recursion (agent has no Skill/Agent tool, tested).

## Verification evidence
Source: `50-implementation.md` (Verification; tester re-verification at e5f510c). No `evidence/` files were recorded; evidence is command output in the log.

| AC | Evidence type | Artifact or command | Commit | Result |
|---|---|---|---|---|
| 1 Claude skill forks; no other skill or client does | install + grep | fresh `npm run install-kit`; grep of fork keys over all clients; F-1.1 sentence count (`50-implementation.md`) | e5f510c | pass |
| 2 light-brainstormer has no Skill/Agent tool | grep + test | `tools: Read, Grep, Glob, Write, Edit` on install; T2 test | e5f510c | pass |
| 3 Hook counts a fork once, not Agent spawns | fixture session through installed `run.mjs --event stop`, twice; F-1.2 old-mtime and F-1.3 known-id cases; codex client unchanged | e5f510c | pass |
| 4 Docs name the fork and channel | FORK_CHANNEL test in `npm test` | e5f510c | pass |
| all | `npm test` | 391 tests, 390 pass, 0 fail, 1 skipped | e5f510c | pass |

## Deferred technical debt and open findings
- TD-2 `reconcileAgents` in kit/hooks/lib/usage-stats.mjs uses header names as keys without the `__proto__`/`constructor`/`prototype` guard (R-020). Noticed, pre-existing, outside goals; no corruption seen.
- TD-4 Fork counting relies on the meta format of Claude Code 2.1.337; a format change makes the hook count nothing, silently. Deferred: accepted risk, no fix possible ahead of the change.
- TD-5 In a git worktree `.git` is a file, so a no-shell fork writes `Code at: unknown` (F-1.7). Accepted: `unknown` is allowed; following `gitdir:` is out of scope.
- Limit (R-006): a fork run in the very first turn after install is not counted (`forksSince` baseline is set at the first stop).
- TD-1 resolved (f78007f). TD-3 (duplicate rule ids) resolved by 65bb358.
- Earlier requests (R-001), 064-agent-model-effort: TD-5 (tests read the real `~/.light-kit/models.json`) and TD-6 (per-call `effort` over agent-file `effort` unverified) remain open; this request did not touch them.

## Follow-ups
- Reinstall the kit and start a new session to get the fork.
- Decide later whether `light-discovery` / `light-codebase-map` should fork too (default: no).
- 064 follow-up: shared temp-home test helper.
