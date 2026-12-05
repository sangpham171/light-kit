---
step: implementation
runs:
  - agent: light-tester
    part: task 1 tests (red)
    model: claude-opus-5-5
    thinking: unknown
    level: hard
  - agent: light-developer
    part: tasks 1-4 (code, tests for 2-4, prose), goal checks, technical debt
    model: claude-opus-5-5
    thinking: unknown
    level: hard
  - agent: light-tester
    part: verification
    model: claude-opus-5-5
    thinking: unknown
    level: hard
  - agent: light-tester
    part: verification round 1 re-check
    model: claude-opus-5-5
    thinking: unknown
    level: hard
usage:
  tokens: 34 input · 2,476,812 cache read · 34,951 cache write · 9,584 output · 2,521,381 total
  time: 27m 16s
---

# Implementation log

## Progress
<!-- one line per task: task, short commit hash, subject -->
- 1 — 79a98e7 feat(build): write per-agent model and effort into Claude agents
- 2 — 43bf8e9 feat(install): generate agent model and effort from the nearest models.json
- 3 — a24babd feat(models): ship per-agent model and effort defaults in the seed
- 4 — 09601be docs(routing): keep each agent's model and route effort per tier
- 5 — not started: live spike, needs the user's go-ahead (spends tokens); left unticked
- debt — a53b498 fix(install): report invalid agents entries and isolate model tests from the real home
## Test-first cycles
<!-- With TDD on (see the `light-tdd` skill): one row per test of the red run, then one row per goal once the task passes. -->
Red run, task 1 (tdd: independent, tests written by light-tester from G1.1–G1.6 before any code), on 8d95d24 + uncommitted tests: `node --test tests/models.test.mjs tests/agent-model.test.mjs` → 6 fail, 6 pass (5 pre-existing + G1.2 characterisation), 1 skip (live).

| Task | Test | Goal | Failure reason |
|---|---|---|---|
| 1 | models.test "G1.1 build writes model and effort, quoted, into a configured Claude agent" | G1.1 | light-reviewer frontmatter keys lack `model`, `effort` (build ignores `models`) |
| 1 | models.test "G1.2 an agent absent from the map gets no model or effort line" | G1.2 | control: light-reviewer `model` is undefined, expected `"opus"` |
| 1 | models.test "G1.2 without models, or with an empty or tier-only table, build output is identical for all 4 clients" | G1.2 | characterisation: passes at HEAD by design; fails (exit 1, light-architect keys gain `model`) when a stray `model: "opus"` is injected into the Claude agent frontmatter in tools/build.mjs; injection reverted with `git checkout -- tools/build.mjs`, test passes again |
| 1 | models.test "G1.3 invalid model or effort values are not written and are listed as rejected" | G1.3 | light-developer valid `model: "sonnet"` not written; `agentSettings` rejected list not reached (not exported) |
| 1 | models.test "G1.4 fixed: true routes only; it never reaches a generated file" | G1.4 | control: light-reviewer frontmatter lacks `model`, `effort` |
| 1 | models.test "G1.5 Copilot, Cursor and Codex agents carry no model or effort even when configured" | G1.5 | control: Claude light-reviewer `model` undefined, expected `"opus"` |
| 1 | agent-model.test "G1.6 the generated Claude Code light-tester carries model: \"sonnet\" when the config sets it" | G1.6 | tester frontmatter lacks `model`; source-model test removed (premise rejected) |
| 2 | models.test "G2.1 the project file wins per key…" | G2.1 | reviewer model/effort undefined, expected "opus"/"low" (no user layer, no merge) |
| 2 | models.test "G2.2 install reads the user file from the home it is given" | G2.2 | reviewer model undefined, expected the home-only value |
| 2 | models.test "G2.3 the user level is read only from <home>/.light-kit/models.json" | G2.3 | control: model undefined, expected "right-place" |
| 2 | models.test "G2.3 at user level the table in the target home is the only layer" | G2.3 | architect model undefined, expected "own-home" |
| 2 | models.test "G2.4 an old string-tier table…" | G2.4 | `report.models` missing (TypeError reading `agents`); the no-model part is characterisation: shown failing by injecting `model: q('opus')` into the Claude frontmatter after the code was in, then reverted |
| 2 | models.test "G2.5 invalid JSON in one layer…" | G2.5 | reviewer model undefined, expected "from-home" (no user layer, no warnings) |
| 2 | models.test "G2.6 a rejected value is listed…" | G2.6 | `report.models` missing (TypeError reading `rejected`) |
| 2 | models.test "G2.7 the CLI prints the agent count…" | G2.7 | CLI stdout lacks S5 |
| 3 | models.test "G3.1 a fresh project install gives the seeded agents…" | G3.1 | reviewer model/effort undefined, expected "opus"/"high" |
| 3 | agent-model.test "G3.1 a fresh install writes no config of its own yet gives light-tester model: \"sonnet\"…" | G3.1 | tester frontmatter has no `model:` line |
| 3 | models.test "G3.2 user level: a fresh install seeds ~/.light-kit/models.json…" | G3.2 | reviewer model/effort undefined, expected "opus"/"high" |
| 3 | models.test "G3.3 the seed parses, names only kit agents…" | G3.3 | "seed has no agents map" |
| 3 | models.test "G3.4 an existing models.json is never overwritten…" | G3.4 | characterisation: passes at HEAD+2; fails when the models.json entry in tools/build.mjs is switched from `seed: true` to `overwrite: true`, then reverted |
| 3 | init.test "G3.5 an update never adds the agents map…" | G3.5 | merged `claude` gained `agents` from the template |
| 4 | models.test "G4.1/G4.6 <file> carries S1…S5 verbatim" (10 tests) | G4.1, G4.6 | "Sn missing in <file>" for each sentence and both files |
| 4 | models.test "G4.1 the routing skill drops the per-task model wording" | G4.1 | still contains "agents and workflow steps carry no tier" |
| 4 | models.test "G4.2 the routing skill passes effort per call…" | G4.2 | no "pass the tier's `effort` as the effort parameter…" |
| 4 | models.test "G4.3 the routing skill description names effort…" | G4.3 | description lacks "effort" |
| 4 | models.test "G4.4 the orchestrator passes the rated effort…" | G4.4 | new sentence absent |
| 4 | models.test "G4.6 docs/model-routing.md lists the seed table…" | G4.6 | no row for light-brainstormer |
| 4 | models.test "G4.7 usage and light-init describe the seeded agent defaults…" | G4.7 | usage.md still says "route easy steps to `sonnet`" |
| 4 | kit.test "test-first sentences are written verbatim…" (TDD_FROZEN updated) | G4.5 | light-tdd SKILL.md still says "escalates the model" |

| Task | Goal | Test or check | Result |
|---|---|---|---|
| 1 | G1.1 | models.test "G1.1 build writes model and effort…" | pass |
| 1 | G1.2 | models.test "G1.2 an agent absent…" + "G1.2 without models… identical for all 4 clients" | pass |
| 1 | G1.3 | models.test "G1.3 invalid model or effort values…" | pass |
| 1 | G1.4 | models.test "G1.4 fixed: true routes only…" | pass |
| 1 | G1.5 | models.test "G1.5 Copilot, Cursor and Codex…" | pass |
| 1 | G1.6 | agent-model.test "G1.6 the generated Claude Code light-tester…" | pass |
| 2 | G2.1 | models.test "G2.1 …" | pass |
| 2 | G2.2 | models.test "G2.2 …" | pass |
| 2 | G2.3 | models.test "G2.3 …" (both) | pass |
| 2 | G2.4 | models.test "G2.4 …" | pass |
| 2 | G2.5 | models.test "G2.5 …" | pass |
| 2 | G2.6 | models.test "G2.6 …" | pass |
| 2 | G2.7 | models.test "G2.7 …" (fresh target and target with its own file) | pass |
| 3 | G3.1 | models.test "G3.1 …" + agent-model.test "G3.1 …" | pass |
| 3 | G3.2 | models.test "G3.2 …" | pass |
| 3 | G3.3 | models.test "G3.3 …" | pass |
| 3 | G3.4 | models.test "G3.4 …" | pass |
| 3 | G3.5 | init.test "G3.5 …" | pass |
| 4 | G4.1 | models.test S1–S5 in the skill + "drops the per-task model wording" | pass |
| 4 | G4.2 | models.test "G4.2 …" | pass |
| 4 | G4.3 | models.test "G4.3 …" | pass |
| 4 | G4.4 | models.test "G4.4 …" | pass |
| 4 | G4.5 | kit.test TDD_FROZEN | pass |
| 4 | G4.6 | models.test S1–S5 in docs + "G4.6 …" (table rows generated from the seed) | pass |
| 4 | G4.7 | models.test "G4.7 …" | pass |
| 4 | G4.8 | kit.test agent-selection assertions (unchanged) | pass |
| 4 | R-012 | `node .light-kit/rule-checks/R-012.mjs` | pass (exit 0) |

## Technical debt
- TD-1 tools/build.mjs `agentSettings` — a non-object `agents` entry (e.g. `"light-tester": "sonnet"`) was dropped silently — no goal covered it — status: resolved (a53b498; listed in `rejected` with key `entry`, test TD-1)
- TD-2 tools/install.mjs — an `agents` key naming no kit agent (a typo) was ignored silently — no goal covered it — status: resolved (a53b498; named in `report.warnings` and the CLI, not counted, test TD-2)
- TD-3 tests/models.test.mjs "agents carry no model and no level…" — installed without `home`, so it read the real `~/.light-kit/models.json` — test predates the user layer — status: resolved (a53b498; temp home)
- TD-4 skill + docs/model-routing.md — the "documented order, not yet verified" sentence was unasserted prose (R-017) — added beyond the goals — status: resolved (a53b498; test TD-4, shown failing with the sentence removed from the docs)
- TD-5 other test files (init, kit, install, uninstall…) still call `install()` without `home`, so they read the real `~/.light-kit/models.json` — broad mechanical change across files this request does not own — status: deferred (no test is affected today: `npm test` passes 358/0/1 with HOME set to a folder whose models.json gives every agent a model and `max` effort; follow-up (F-1.5, orchestrator): a shared test helper that always passes a temp home)
- TD-6 per-call `effort` over an agent file's `effort` — unverified; the skill and docs say so — status: deferred (task 5 live spike needs the user's go-ahead)
## Decisions and deviations
- Task 1: tester's tests used unchanged (none was wrong). All six goals went green in one code change (agentSettings + claude frontmatter are one small unit) rather than one goal at a time; every goal was red before it.
- Task 2: `mergeModels` sits in tools/build.mjs (pure); the layer reading is `readModels` in tools/install.mjs. `report.models.agents` counts only agents the kit has, and only when `claude` is installed.
- Task 2: the red tests were written beside the task-1 block in tests/models.test.mjs (medium-depth red run, then goal by goal as the plan says; all went green on one change).
- Task 5 skipped as instructed (live spike, needs the user's go-ahead); left unticked in 40-plan.md.
- Debt: TD-1/TD-2 red first (rejected list empty; no warning), then code; TD-4 is characterisation (passes, fails with the sentence removed).
- Task 4: the old per-task-model assertions in models.test (carry no tier, one tier higher, Empty tier, model parameter of the subagent call, same agent … different model) were removed with their text; G4.1/G4.4 assert their absence.
- Task 4: also added, beyond the listed goals: the skill and docs say "That a per-call effort overrides an agent file's `effort` is the documented order, not yet verified." (plan risk, pending task 5); docs/usage.md carries S5; docs/model-routing.md describes validation and the merge exception. These are unasserted prose (R-017 gap, see Technical debt).
- Task 3: G3.4's suggested break (`seed: false`) cannot make it fail — an unmarked existing file is skipped, not overwritten — so the break used was `overwrite: true`.
- Task 3: G3.3 test changed before its red run counted (`seed.claude.agents ?? {}`), so it fails on the "no agents map" assertion instead of a TypeError.
- Task 3: once the seed has agents, the seed is the project layer on a fresh target and wins over the user file per key (plan decision). G2.2, G2.3 and G2.7 fixtures moved from light-reviewer/light-tester to light-orchestrator (not in the seed), G2.7's count to 12 and its "none" case to a target whose own file has string tiers only. Goals unchanged; the assertions are as strict as before.
- Task 3: agent-model.test keeps the G1.6 build-level test and adds the fresh-install test (plan: "20-24 → fresh install, no config written") beside it rather than replacing it.
- Task 3: `mergeJson` gains `{ skip }`; a skipped key is neither added nor kept inside a subtree copied from the template (a doc without `claude` gets `claude` without `agents`).
- Task 1: a non-object entry in `agents` (e.g. `"light-tester": "sonnet"`) is ignored, not listed in `rejected` — no goal covers it; recorded as debt candidate.
- Tests assume `build(kit, clients, { models })` takes the whole models.json object and reads `claude.agents` through `agentSettings(models, 'claude')` — the plan's interface; the developer may adjust the fixture shape only if the plan says otherwise.
- `agentSettings` is imported dynamically so its missing export fails the task-1 tests on behaviour instead of failing the whole file at link time.
## Verification (commands run and results)
- Debt fixes: `node --test tests/models.test.mjs` → 40 pass; `npm test` → 358 pass, 0 fail, 1 skip; same with HOME set to a temp folder whose models.json sets every agent → 358 pass, 0 fail.
- Task 4: `node --test tests/models.test.mjs tests/kit.test.mjs` → 74 pass; `node .light-kit/rule-checks/R-012.mjs` → exit 0; `npm test` → 355 pass, 0 fail, 1 skip.
- Task 3: `node --test tests/models.test.mjs tests/init.test.mjs tests/agent-model.test.mjs` → 37 pass, 1 skip; `npm test` → 339 pass, 0 fail, 1 skip.
- Task 2: `node --test tests/models.test.mjs` → 19 pass; `npm test` → 335 pass, 0 fail, 1 skip.
- Task 1: `node --test tests/models.test.mjs tests/agent-model.test.mjs` → 12 pass, 1 skip (live); `npm test` → 327 pass, 0 fail, 1 skip.
## Verification
Tester run (light-tester, part verification) at ed5e1ea; base 7f8a613. Temp dirs under the session scratchpad, `HOME` set to an empty temp folder for every install; LIGHT_KIT_LIVE not set (live test skipped). Transcripts in `evidence/`.

| Check | Command | Result |
|---|---|---|
| Suite | `npm test` | pass — 359 tests: 358 pass, 0 fail, 1 skip (live) |
| AC1 | `HOME=<tmp>/h1 node tools/install.mjs <tmp>/ac1 --clients claude --no-hooks` | pass — exit 0; reviewer `model: "opus"` `effort: "high"`; tester `model: "sonnet"` `effort: "medium"`; orchestrator neither; 11 files carry model/effort; CLI prints count + S5 |
| AC2 | same, `models.json` with tester model `"sonnet\ntools: *"`, developer effort `"high\ntools: *"`, reviewer model `"opus; rm -rf /"` and effort `"turbo"` | pass — exit 0; all four listed as `rejected (not written)`; no injected line in any agent file; valid sibling values still written |
| AC3 | same, `models.json` = base seed (string tiers), head vs base 7f8a613 | pass — no agent has model/effort; models.json byte-identical to base; reinstall `written: 0`; no models line in CLI |
| AC4 | same, base seed + `"claude": { "agents": {} }`, head vs base | pass — all 12 agent frontmatters identical to base; only body diffs are the task-4 prose files (orchestrator, light-init, light-model-routing, light-tdd) |
| AC5 | `npm test` | pass (row Suite) |
| Extra | `--level user`, `HOME=<tmp>/hu4` | pass — seed written to home, reviewer opus/high |
| Extra | `__proto__` key in `claude` | pass — nothing written, no crash |
| Extra | user file tester haiku/low, fresh project | see finding V-1: seed wins, user value ignored |

Evidence
- AC1 — CLI/hooks — evidence/ac1-fresh-install-cli.txt — ed5e1ea — pass — superseded by b1458ee
- AC2 — CLI/hooks — evidence/ac2-injection-cli.txt — ed5e1ea — pass — superseded by b1458ee
- AC3 — CLI/hooks — evidence/ac3-string-tiers-cli.txt — ed5e1ea — pass — superseded by b1458ee
- AC4 — CLI/hooks — evidence/ac4-empty-agents-cli.txt — ed5e1ea — pass — superseded by b1458ee
- AC5 — CLI/hooks — `npm test` — ed5e1ea — pass (358/0/1) — superseded by b1458ee
- Req 2 — CLI/hooks — evidence/user-layer-cli.txt — ed5e1ea — pass for the code as planned; see V-1 — superseded by b1458ee
- Live honouring of quoted `model`/`effort` by Claude Code — not captured — live test excluded by the task; substitute: brainstorm spikes (Round 3–4) and generated frontmatter above


### Round 1 re-check
Tester run (light-tester, part verification round 1 re-check) at b1458ee; base 7f8a613 (`git archive` to scratchpad). `HOME` a temp folder for every install; LIGHT_KIT_LIVE not set. ed5e1ea-era captures stay in git at f268729; files in `evidence/` now hold the b1458ee captures.

Staleness check (`git log --format=%h ed5e1ea..HEAD -- <files>`):
| Line | Files | Commits reported | Action |
|---|---|---|---|
| AC1 | tools/install.mjs tools/build.mjs kit/templates/models.json kit/agents | 09f78b0 6ffe15f ebf32e6 | recaptured |
| AC2 | tools/install.mjs tools/build.mjs | 09f78b0 ebf32e6 | recaptured |
| AC3 | as AC1 | 09f78b0 6ffe15f ebf32e6 | recaptured |
| AC4 | as AC1 | 09f78b0 6ffe15f ebf32e6 | recaptured |
| AC5 | tools kit tests docs | 09f78b0 6ffe15f ebf32e6 | recaptured |
| Req 2 | tools/install.mjs tools/build.mjs docs/model-routing.md | 09f78b0 6ffe15f ebf32e6 | recaptured (F-1.1 case) |

| Check | Command | Result |
|---|---|---|
| Suite | `npm test` | pass — 367 tests: 366 pass, 0 fail, 1 skip (live) |
| AC1 | `HOME=<tmp>/h1 node tools/install.mjs <tmp>/ac1 --clients claude --no-hooks` | pass — exit 0; reviewer opus/high, tester sonnet/medium, orchestrator neither; 11 files; reinstall `written: 0` |
| AC2 | same, seed with tester model `"sonnet\ntools: *"`, developer effort `"high\ntools: *"`, reviewer model `"opus; rm -rf /"` and effort `"turbo"` | pass — exit 0; four `rejected (not written)` lines, agent names now JSON-quoted (F-4.2); `grep -rnF` for each injected value → exit 1; valid siblings written |
| AC3 | base string-tier seed, head vs base | pass — agent frontmatter identical, no model/effort, models.json byte-identical, reinstall `written: 0`, no models line |
| AC4 | base seed + `"claude": {"agents": {}}`, head vs base | pass — same as AC3 |
| AC5 | `npm test` | pass (row Suite) |
| F-1.1 | `HOME=<tmp>/hu1` with `claude.agents.light-tester` haiku/low, fresh project | pass — tester `model: "haiku"` `effort: "low"`; reviewer none; project models.json written without `claude.agents`; only tester carries model/effort; reinstall `written: 0` |
| F-1.1 control | user `claude.agents` = `{}` | pass — seed with `claude.agents`, tester sonnet/medium |
| Req 2 | user tester haiku/low, project has string-tier models.json | pass — tester haiku/low; project file unchanged |

Evidence (round 1)
- AC1 — CLI/hooks — evidence/ac1-fresh-install-cli.txt — b1458ee — pass
- AC2 — CLI/hooks — evidence/ac2-injection-cli.txt — b1458ee — pass
- AC3 — CLI/hooks — evidence/ac3-string-tiers-cli.txt — b1458ee — pass
- AC4 — CLI/hooks — evidence/ac4-empty-agents-cli.txt — b1458ee — pass
- AC5 — CLI/hooks — `npm test` — b1458ee — pass (366/0/1)
- Req 2 / F-1.1 — CLI/hooks — evidence/f1-1-user-agents-cli.txt — b1458ee — pass; V-1 resolved
- Live honouring of quoted `model`/`effort` by Claude Code — not captured — live test excluded by the task; substitute: generated frontmatter above

## Review rounds

## Review fixes
Round 1 of 1. Decisions marked (orchestrator) were decided by the orchestrator.

| Finding | Change | Test | Commit |
|---|---|---|---|
| F-4.1 (security nit, orchestrator: skip unsafe keys) | `mergeModels` and `agentSettings` skip `__proto__`, `constructor` and `prototype` keys (`UNSAFE_KEYS`, tools/build.mjs) | F-4.1 in tests/models.test.mjs: a parsed `__proto__` key set the merged object's prototype (red), now ignored | ebf32e6 |
| F-1.6 (nit, orchestrator) | `agentSettings(config, client, known)` returns `unknown` names and keeps them out of `agents`; install takes its warnings and count from it instead of re-reading the map | F-1.6 (red: no `unknown`); G1.1 expectation gains `unknown: []` | ebf32e6 |
| F-4.2 (security nit, orchestrator) | install warnings and `rejected (not written)` lines print agent names with `JSON.stringify` | F-4.2: CLI run with a name holding ESC (code 27); red: raw ESC printed | ebf32e6 |
| F-1.2 (should-fix, orchestrator) | Skill §4 and docs/model-routing.md: the agent's model is read from the `model:` line of its installed `.claude/agents/<agent>.md` (project, then user home); none or unreadable → pass the tier's `minModel` (S6, same sentence in both, R-012) | S6 added to `SENTENCES`: G4.1/G4.6 checks both files (red, then green) | 6ffe15f |
| F-1.4 (nit, orchestrator) | Same places: models compare by the family name their id contains (haiku < sonnet < opus); unknown family → pass the tier's `minModel` (S7) | S7 added to `SENTENCES` (red, then green) | 6ffe15f |
| F-1.3 (nit, orchestrator) | kit/agents/light-orchestrator.md step 3 cites S2 verbatim after the routing sentence | G4.4 asserts S2 right after "a model only when it is stronger (`light-model-routing` skill)." (red, then green) | 6ffe15f |
| F-1.5 (orchestrator) | No code; TD-5 stays deferred, follow-up named: a shared test helper that always passes a temp home | — | bdc14c4 |
| F-1.1 / V-1 (should-fix; decided by the orchestrator after the first proposal was blocked — reason: breaks no acceptance criterion and keeps existing installs untouched) | Project level: when `<home>/.light-kit/models.json` has a non-empty `claude.agents` map, the project seed is written without `claude.agents` (template layout kept), so the user's map governs; otherwise the seed is written as before. Layering stays project file > user file; no seed-as-lowest-layer; existing project files untouched. One sentence in docs/model-routing.md "Which file". The earlier proposal (seed < user < project, seed always without agents) was not built: it broke AC1 on reinstall or AC3/AC4. | New F-1.1 test (user tester haiku/low → tester haiku/low, reviewer none, written seed has no `claude.agents`, reinstall writes 0; empty user map → seed with agents; existing project file byte-identical); G2.2, G2.3, G2.7 fixtures back on `light-tester` (seeded), G2.3 control on a fresh project, G2.7 count 1. All four failed first. | 09f78b0 |

Rules (round 1): R-012 → 8, R-013 → 6 (both confirmed, manual checks exist); new pending R-020 (untrusted config keys and names) and R-021 (defaults only in the lowest layer).
