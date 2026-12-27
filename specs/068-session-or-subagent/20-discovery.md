---
step: 20-discovery
runs:
  - agent: light-tech-lead
    mode: session
    part: verification of the map on this branch
    model: claude-opus-5-6
    thinking: medium
    level: medium
usage:
  tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
  time: 0s
---

# Discovery

Reused: brainstorms/2026-12-27-subagents-vs-skills.md Q3, Q4, Q6, Q10–Q13, verified against 311ddea

## Relevant code
- `kit/hooks/lib/usage-stats.mjs` `reconcileAgents`: raises `agents[name]` to the number of header entries (Q4 confirmed). No guard on unsafe names.
- `kit/hooks/checks/agent-skill-usage.mjs`: reconciles after a call, after an artifact write, and on stop.
- `kit/hooks/lib/runs.mjs` `runsOf`, `setRunFields`: parse and rewrite entries; `setRunFields` changes existing lines only.
- `kit/hooks/checks/runs-fill.mjs`: `writerOf` tells a subagent write from a session write; it skips an entry whose agent also ran as a subagent in the session.
- `tools/build.mjs` `lint`: checks agent and skill names of workflow steps. `artifact-header.mjs` parses the same lines; an added `mode:` segment does not break either pattern.
- `light-orchestrator.md` step 3 and `docs/usage.md` carry 059's "run … as subagents" sentence, pinned in `tests/kit.test.mjs`.

## Constraints
- `light-reviewer` has no write tool: the session writes its header entry, so `mode: subagent` there is written by the session.
- Copilot and Cursor run one after another here; a `subagent` step needs a stated fallback.

## Unknowns / risks
- The hook installed on this machine is the older one until a reinstall, so this repository's own table keeps the old counting meanwhile.
