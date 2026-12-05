---
step: plan
runs:
  - agent: light-tech-lead
    part: plan (tasks, goals, tests, checks)
    model: claude-opus-5-5
    thinking: unknown
    level: hard
usage:
  tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
  time: 56s
---

# Plan

Inputs: 10-understanding.md (requirements 1–7, acceptance criteria AC1–AC5 in its order), 20-discovery.md, brainstorm Round 4 rules. Rules applied: R-009, R-012, R-013 (confirmed); R-015, R-016, R-017 (pending).

## Decisions taken in planning (one line each)
- Tiers stay in place (`claude.easy` = string or `{ effort, minModel }`), not under `claude.tiers` — follows 10-understanding Req 1; keeps string tiers and merge.mjs working.
- Install uses "installed file, else the seed text" as the project-side config — the seed defaults apply on a first install, and a reinstall stays idempotent.
- `install()` gains a `home` option (default `homedir()`) — tests pass a temp home so no test reads the real `~/.light-kit/models.json` (R-009, evidence 062 F-1.2).
- merge.mjs never adds `agents` to an existing `models.json` — implements "existing users opt in by copying"; today's recursive merge would add the whole map.
- Frontmatter order: `name, description, tools, model, effort`; both through `q()`.
- `fixed` is a routing field only; never written to a file.

## Canonical sentences (R-012: written verbatim wherever they appear, asserted per file)
- **S1** "Each agent keeps the model set for it in `models.json`; a tier sets the effort, and a model is passed only when the tier's `minModel` or an escalation is stronger than the agent's model (haiku < sonnet < opus). Never pass a weaker model."
- **S2** "An agent marked `fixed` never has its effort lowered by a tier."
- **S3** "Escalate one step at a time: effort first (low, medium, high, xhigh), then the model; use `max` only on the last retry. Never go down on a retry."
- **S4** "A tier written as a plain string is that tier's model, as before: pass it when the agent has no model of its own, otherwise only when it is stronger."
- **S5** "Changes take effect after a reinstall, in a new session."
Files: S1–S4 in kit/skills/light-model-routing/SKILL.md and docs/model-routing.md; S5 in both plus the install CLI output.

## Tasks

- [x] 1. Build writes validated, quoted `model`/`effort` into Claude agents from a config — level: hard — tdd: independent
  - files: tools/build.mjs; tests/models.test.mjs (new build-level tests); tests/agent-model.test.mjs (drop 16-18, rewrite 20-24)
  - change: export `agentSettings(config, client)` → `{ agents: { <name>: { model?, effort? } }, rejected: [{ agent, key, value }] }`; `build(..., { models })` passes it to `CLIENTS.claude`; claude `fm` gains `model: q(..)`, `effort: q(..)` when present. Model must match `^[A-Za-z0-9._:\[\]-]+$`, effort one of `low|medium|high|xhigh|max`; anything else (non-string included) goes to `rejected` and is not written.
  - goals:
    - G1.1 configured agent → frontmatter has `model: "opus"` and `effort: "high"` (AC1).
    - G1.2 agent absent from the map, or map empty/missing → no `model:`/`effort:` line; `build()` without `models` output byte-identical to today for all 4 clients (AC1, AC4).
    - G1.3 `"sonnet\ntools: *"` model, `"high\nx: y"` effort, `"turbo"` effort, a number → not written, frontmatter keys exactly `name, description, tools`, each listed in `rejected` (AC2, Req 3).
    - G1.4 `fixed: true` never appears in any generated file (Req 1).
    - G1.5 copilot/cursor/codex agents carry no model/effort even when configured (scope).
    - G1.6 agent-model.test: source-model test removed (premise rejected); generated tester has `model: "sonnet"` when the config sets it.
  - failing first: light-tester writes the G1.1–G1.5 tests from these goals alone; each must fail at HEAD on behaviour (G1.2 "identical" passes at HEAD by design — pin it as a characterisation test and confirm it fails when a stray `model` is injected, R-009). Parse the frontmatter block, assert exact key set — a `doesNotMatch(/^tools: \*/m)` alone could not fail if the value were quoted (R-009).
  - verify: `node --test tests/models.test.mjs tests/agent-model.test.mjs`, then `npm test` (R-015: build.mjs is shared by every generator test)
  - commit: `feat(build): write per-agent model and effort into Claude agents`

- [ ] 2. Install reads the nearest `models.json` and reports what it wrote — level: hard
  - files: tools/install.mjs; tools/build.mjs (pure `mergeModels(lower, higher)` if placed there); tests/models.test.mjs
  - change: `install(..., { home })`; config = per-key merge of `<home>/.light-kit/models.json` (project/workspace levels only) under `<target>/.light-kit/models.json` (or the seed text when absent); empty string/empty object never overrides. Unreadable/invalid JSON → that layer ignored, named in `report.warnings`. `report.models = { agents: <count>, rejected }`. CLI prints the count, each rejected value, and S5 when count > 0.
  - goals:
    - G2.1 project file value wins over user file per key; user value used when the project lacks or empties the key (Req 2).
    - G2.2 temp `home` honoured: a user-file value appears only via that home (fixture uses a value the real home cannot hold, R-009).
    - G2.3 user level reads only `<home>/.light-kit/models.json`.
    - G2.4 old string-tier config (models.test.mjs:28) → no agent gets `model:`/`effort:` in any client; reinstall writes 0 files (AC3).
    - G2.5 invalid JSON → install completes, agents without model, warning names the file.
    - G2.6 rejected value from G1.3 shows in `report.models.rejected` and in CLI stdout (AC2, Req 3).
    - G2.7 CLI stdout contains S5 when an agent got a value, not when none did (Req 6).
  - failing first (medium-depth red run, then goal by goal): all G2 tests written and run once; each fails on missing behaviour. CLI tests run `node tools/install.mjs <tmp> --clients claude --no-hooks` with `HOME` set to a temp dir (R-016: run the prescribed command on a fresh target and on one with an existing file).
  - verify: `node --test tests/models.test.mjs`, then `npm test`
  - commit: `feat(install): generate agent model and effort from the nearest models.json`

- [ ] 3. Seed ships the Round 4 defaults; init merge leaves `agents` opt-in — level: medium
  - files: kit/templates/models.json; kit/init/merge.mjs; tests/models.test.mjs (12-23, 37-42); tests/init.test.mjs (107-116); tests/agent-model.test.mjs (20-24 → fresh install, no config written)
  - change: seed = today's top level + `claude: { easy: { effort: "low" }, medium: { effort: "medium" }, hard: { effort: "high", minModel: "opus" }, agents: { …Round 4 table, tester effort medium… } }`; codex/copilot/cursor unchanged. merge.mjs: `models.json` entry skips the `agents` key at any depth.
  - goals:
    - G3.1 fresh project install: light-reviewer `model: "opus"`, `effort: "high"`; light-tester `model: "sonnet"`, `effort: "medium"`; light-orchestrator neither (AC1, Req 4).
    - G3.2 user-level fresh install: same as G3.1 under the home folder (replaces 37-42).
    - G3.3 seed parses, every agent named in `agents` exists in `loadKit().agents`, every value passes the task-1 validation (no rejected on the seed).
    - G3.4 existing `models.json` is never overwritten and its string tiers still produce no model (AC3; extends 19-21).
    - G3.5 `mergeProject` on `{"easy":"my-model"}` adds missing keys but no `agents` key; a file that already has `agents` keeps it unchanged.
  - failing first (medium): write G3 tests, run once — G3.1/3.2/3.3/3.5 fail at HEAD+2 on behaviour; G3.4 is a characterisation test: confirm it fails by temporarily setting `seed: false` (R-009), log it.
  - verify: `node --test tests/models.test.mjs tests/init.test.mjs tests/agent-model.test.mjs`, then `npm test`
  - commit: `feat(models): ship per-agent model and effort defaults in the seed`

- [ ] 4. Routing prose: agent keeps its model, tier sets effort, new ladder — level: medium
  - files: kit/skills/light-model-routing/SKILL.md (3, 9, §1, §4, §5); kit/agents/light-orchestrator.md (13, 15); kit/skills/light-tdd/SKILL.md (39); kit/skills/light-init/SKILL.md (14, 25); docs/model-routing.md; docs/usage.md (77); tests/models.test.mjs (55-81); tests/kit.test.mjs (38 TDD_FROZEN)
  - goals (each its own assertion, R-017):
    - G4.1 routing skill contains S1–S5 verbatim; no longer contains "agents and workflow steps carry no tier", "one tier higher", "Empty tier: do not pass a model" (Req 5).
    - G4.2 routing skill §4 says to pass `effort` per call and, if the client has no per-call effort or model, continue and say so once.
    - G4.3 routing skill description names effort and the agent's own model.
    - G4.4 orchestrator 15: "pass the effort of that step's or task's rating and a model only when it is stronger (`light-model-routing` skill)"; old "same agent can run on a different model for each task" gone; 13: brainstormer "at the effort rated for the understand step".
    - G4.5 light-tdd 39 and TDD_FROZEN: "so it escalates the task per `light-model-routing`" (escalation is effort first now, R-012).
    - G4.6 docs/model-routing.md contains S1–S5, the seed table, the order "call parameter > agent file > session", and "Run the main session on Opus: the kit cannot set the orchestrator's model."; "Agents have no fixed tier" gone.
    - G4.7 docs/usage.md and light-init SKILL.md 25 describe the seeded agent defaults (no "is empty"); light-init 14 says merge adds every missing key except the `agents` map.
    - G4.8 kit.test.mjs:363-371 assertions still pass (kept phrases).
  - failing first (medium): add/replace the assertions, run once, each fails on missing text; then edit prose.
  - verify: `node --test tests/models.test.mjs tests/kit.test.mjs`, `node .light-kit/rule-checks/R-012.mjs`, then `npm test`
  - commit: `docs(routing): keep each agent's model and route effort per tier`

- [ ] 5. Live check that per-call effort overrides the agent file — level: easy — tdd: n/a — spike
  - files: tests/agent-model.test.mjs (live block)
  - goals: G5.1 with `LIGHT_KIT_LIVE=1`, tester (seed: sonnet/medium) called without model runs on sonnet (existing); G5.2 called with `effort: "high"` → subagent request `output_config.effort` is `high`. Result recorded in 50-implementation.md; if it fails, S1/§4 note that frontmatter effort wins and the open question goes to the conclusion.
  - verify: `LIGHT_KIT_LIVE=1 node --test tests/agent-model.test.mjs` (spends tokens; needs the user's go-ahead), default `npm test` skips it
  - commit: `test(agents): live check of per-call effort over the agent file`

## Order and parallelism
- 1 → 2 → 3 sequential (each needs the previous code).
- 4 is independent of 1–3 (prose + text assertions) and can run in parallel with 1–2; land it before 3's commit if the docs cite the seed table.
- 5 last, optional.

## Risks
- Injection through config values into agent frontmatter (tools widening) — strict regex + `q()` + exact key-set assertions; security-reviewer in review.
- Seed defaults reach existing installs through `light-init` merge — closed by task 3 G3.5.
- Per-call `effort` vs frontmatter `effort` precedence unverified — task 5; until then docs state it as documented order, not verified.
- Same agent at user and project level with different values: which file Claude Code loads is unknown — documented, not tested.
- Mixed configs (string tiers + agents map): S4 defines the behaviour; routing is prose, enforced only by text assertions.

## Test strategy
- Build-level unit tests on `build()` output (pure) for validation and quoting; install-level tests in temp dirs with a temp `home`; CLI tests via `node tools/install.mjs` with `HOME` set.
- Every negative assertion has a fixture that would produce the forbidden value (R-009); characterisation tests are shown failing on a deliberate break.
- Focused file during the loop; `npm test` before each commit (R-015).
