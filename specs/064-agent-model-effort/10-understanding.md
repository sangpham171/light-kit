---
step: understand
runs:
  - agent: light-orchestrator
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 2 input · 119,492 cache read · 3,449 cache write · 2,148 output · 125,091 total
  time: 19s
---

# Understanding

Brainstorm: reused `brainstorms/2026-12-05-agent-model-frontmatter.md` (Round 4, option B; spike results under Rounds 3–4). Not run again.

## Restatement
Add a per-agent `model` and `effort` to `models.json`; install writes them into each generated Claude Code agent's frontmatter. Routing keeps the agent's model and sets effort per task tier, raising the model only when a tier's minimum or an escalation requires it. Ship the Round 4 defaults as the seed.

## Prior requests
- 062-skill-usage-channels: routing already passes `model` per call (subagent meta shows sonnet/opus); reused as proof the call path works.
- 063-tester-model-test: added `tests/agent-model.test.mjs`, which expects `model: sonnet` in `kit/agents/light-tester.md`; that source edit was never committed and is gone, so the test's source of truth is now wrong — contradicted; rewrite it to drive from config.
- Round 2 Q11 (verified in code): `tests/models.test.mjs:25-41` asserts generated agents carry no `model:`; reverses here.

## Assumptions
- Install can read the target's `models.json` before generating agents (tests/models.test.mjs:28 writes it before reinstall) — verify in discovery.
- Frontmatter `model` and `effort` are honoured (verified, brainstorm spikes).
- Changing effort keeps the prompt cache (verified, Round 4 spike).
- Per-call `effort` overrides frontmatter `effort` — believed; not verified.

## Open questions (with proposed defaults)
- Tester default effort → **medium**.
- Ship defaults as seed → **yes**.
- Per-call effort overrides file → assumed yes; live test optional (`LIGHT_KIT_LIVE=1`).

## Requirements
1. `models.json` accepts, per client section, `agents: { "<agent>": { "model"?, "effort"?, "fixed"? } }` and tier values as either a model string (today) or `{ "model"?, "effort"?, "minModel"? }`.
2. Install resolves the nearest `models.json` (project over user, per key, empty never overrides) and writes `model:` and `effort:` into each configured `.claude/agents/<agent>.md`; unconfigured agents get neither.
3. Values are validated before writing: model `^[A-Za-z0-9._:\[\]-]+$`, effort in `low|medium|high|xhigh|max`; an invalid value is not written and the install report names it.
4. The seed `kit/templates/models.json` carries the Round 4 defaults (tester medium).
5. `light-model-routing` and `docs/model-routing.md`: agent keeps its model; tier sets effort; pass `model` only when the tier's `minModel` or an escalation is stronger (haiku < sonnet < opus); never weaker; `fixed` agents' effort never lowered; escalation effort first, then model, `max` last.
6. Install report says that changes take effect in a new session.
7. Tests: models.test.mjs and agent-model.test.mjs reflect the new behaviour; an injection value (newline) is refused.

## Acceptance criteria
- Fresh install with the seed: `.claude/agents/light-reviewer.md` has `model: "opus"` and `effort: "high"`; `light-tester.md` has `model: "sonnet"`, `effort: "medium"`; an agent absent from the map has neither.
- A config with `"model": "sonnet\ntools: *"` installs without that line in any agent file and reports the value.
- An existing `models.json` with string tiers still installs and routes as before.
- Empty `agents` → generated agents identical to today.
- `npm test` passes.

## In scope / Out of scope
- In: Claude Code agents, build/install, seed, routing skill, docs, tests.
- Out: Codex/Copilot/Cursor agent fields; filling `thinking:` from subagent transcripts (separate request); light-status mismatch warning.

## Triage
Scores: scope 2, ambiguity 1, risk 1, novelty 1, impact 1 (total 6)
Workflow: standard
Why: several components (build, install, seed, skill, docs, tests) following a decided design; generated files change for new installs but stay backward compatible.

## Routing
- understand: medium — decided design, several components
- discover: medium — known files, needs confirmation of install/config flow
- plan: hard — config format and generated-file contract
- implement: per task level from the plan
- verify-and-review: hard — touches generated files and a validation guard
- fix: tier of the finding's task
- conclude: easy — summary

## Agent plan
- understand: light-orchestrator — baseline
- discover + plan: light-tech-lead — baseline
- implement, fix: light-developer — baseline
- verify-and-review: light-tester, light-reviewer — baseline
- conclude: light-tech-writer — baseline
- discover+plan: one light-tech-lead call writes both 20-discovery.md and 40-plan.md — same agent, back to back; one call reuses its cache instead of a second cold start (after reading the Round 4 cache evidence)
- verify-and-review: + light-security-reviewer — values are written into agent frontmatter that controls tools; injection guard must be checked
