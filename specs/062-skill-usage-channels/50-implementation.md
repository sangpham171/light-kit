---
step: 50-implementation
runs:
  - agent: light-orchestrator
    part: implementation (T1–T3) in place of light-developer (Agent plan in 10-understanding)
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 26 input · 1,614,674 cache read · 22,006 cache write · 14,113 output · 1,650,819 total
  time: 3m 32s
---

# Implementation

## Tasks
| Task | Commit | Red → green | Check |
|---|---|---|---|
| T1 prompt channel | 93b8443 | 7 tests failed (G1–G7), then pass | `node --test tests/agent-skill-usage.test.mjs` 38/38 |
| T2 shell read channel | c006d5e | 3 failed (G8, G9/G11, G12; G10 guard passed before — it fails if `kit/skills/` were matched) | 42/42 |
| T3 wording and table note | 2b8ab32 | 2 failed (G13, G14), then pass | `npm test` 315/315 |

## Decisions
- Prompt dedupe: no id (prompts carry no tool-call id). Shell reads: id `<tool_use_id>#<skill>` so a re-delivered call counts no skill twice.
- A write in `count()` failing still refreshes the request copy, as before (behavior kept).
- Installed-skill lookup probes `root`, `scope`, `kitHome` and `os.homedir()` × `.claude|.github|.copilot|.agents/skills/<name>/SKILL.md`.
- `cp`, `mv`, `echo`, redirect targets and `sed -i` are not reads.
- Accepted: a typed `/light-x` followed by a `Skill` call or a `SKILL.md` read of the same skill in the same turn counts twice (a second load).

## Debt and open items
- Live prompt payload per client not captured (Claude tag form and raw form both handled; Copilot, Cursor, Codex unverified).
- Option B (skills applied from memory) still uncounted — map Option B, later request.
- R-001: earlier debt "Cursor and Codex matchers do not list agent or skill tools" (README) still open; the prompt channel works for them if they send `prompt`.
