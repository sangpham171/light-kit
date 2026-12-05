---
step: 40-plan
runs:
  - agent: light-orchestrator
    part: plan written by the orchestrator in place of light-tech-lead (Agent plan in 10-understanding)
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 10 input · 512,559 cache read · 16,726 cache write · 4,398 output · 533,693 total
  time: 1m 10s
---

# Plan

Canonical wording (R-012), verbatim in every carrier:
- **S1 channels:** "a read of an installed `light-*` `SKILL.md` by a read tool or a shell command, and a prompt that runs a `/light-<skill>` command"
- **S2 command skills:** "A command skill counts when it is run; a workflow step that does the same work counts under its agent."

Design decisions (from 10-understanding and 20-discovery):
- Prompt: match `^\s*/(light-[a-z0-9-]+)(?=\s|$)` or `<command-name>/?(light-[a-z0-9-]+)</command-name>`; count only if `<root|scope|kitHome|homedir>/{.claude,.github,.copilot,.agents}/skills/<name>/SKILL.md` exists. One count per prompt. Request: `namedRequest(ctx, {prompt})` then working request.
- A prompt that holds a secret, while `redact-prompt-secrets` is not `off`, is blocked by that check: not counted (`findSecrets`).
- No dedupe id for prompts (no tool_use_id; one hook call per prompt). A later `Skill` call or `SKILL.md` read of the same skill in the same turn also counts — accepted, it is a second load.
- Shell: split `ctx.command` on `&& || ; |` and newlines; a segment whose command word (after `VAR=x` and `sudo`) is a reader (`cat sed head tail less more bat nl awk grep rg view`) and is not `sed -i` counts every distinct installed skill path (`SKILL_FILE` without anchor) in it, once per skill per call. `kit/skills/` never matches.

## Tasks
### T1 — prompt channel
- Files: `kit/hooks/checks/agent-skill-usage.mjs`, `tests/agent-skill-usage.test.mjs`
- Goals: G1 `/light-plan 001` → light-plan 1 under the working request; G2 `<command-name>/light-review</command-name>…` → light-review 1; G3 `please run /light-plan` → nothing; G4 `/light-nope` (no installed skill) → nothing; G5 `/light-plan specs/002-y` → counted under 002-y; G6 prompt with a secret → nothing; G7 no active request → `(no request)`.
- Check: focused test file red first, then green.
### T2 — shell read channel
- Files: same.
- Goals: G8 `sed -n 1,80p <d>/.claude/skills/light-triage/SKILL.md` → light-triage 1; G9 `cd x && cat ~/.claude/skills/light-rules/SKILL.md | head` → light-rules 1; G10 `sed … kit/skills/light-triage/SKILL.md` → nothing; G11 `echo x > …/light-commit/SKILL.md` and `sed -i …` → nothing; G12 two skills in one command → each 1; same skill twice → 1.
- Check: focused tests red then green.
### T3 — wording and table note
- Files: `kit/hooks/lib/usage-stats.mjs` (table heads: S2), `kit/hooks/README.md` (row 19 events + S1; para 43 S1 + S2), `kit/instructions/core.md:39` (S1), `docs/safety-hooks.md:9,15` (S1), header comment of the check.
- Goals: G13 rendered tables carry S2 (test); G14 S1 present verbatim in README, core.md, safety-hooks.md and generated installs (kit test).
- Check: `npm test` passes (R-015: shared lib touched).
