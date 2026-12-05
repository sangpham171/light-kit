---
step: discover
runs:
  - agent: light-tech-lead
    part: discovery (generator, install, config, tests, routing prose)
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 4 input · 248,352 cache read · 4,230 cache write · 1,008 output · 253,594 total
  time: 1m 21s
---

# Discovery

Reused: brainstorms/2026-12-05-agent-model-frontmatter.md Rounds 2–4 (design decided, not reopened). Facts below re-read at HEAD 7ea350d.

## Generator — tools/build.mjs
- `q()` (38): `JSON.stringify(String(s))` — a double-quoted YAML scalar; a newline becomes `\n` inside the quotes, so it cannot start a new key.
- `fm()` (107): joins `key: value` raw, skips only `undefined` values. Values not passed through `q()` are written as given.
- Claude agents (127-128): `fm({ name, description: q(...), tools })` — no `model`/`effort`. `build()` takes no config; the CLIENTS functions receive only `kit` (125, 336).
- Copilot agents (137), Cursor rules (146-148), Codex TOML (154-156): no model fields; out of scope.
- `build(kitIn, clients, { hooks, level, projects, home })` (300) is pure (no disk writes, header line 1). `home` is used only for user-level paths (338).
- Seed: `models.json` from `kit/templates/models.json`, `seed: true` (327-328) at every level; templates also copied to `.light-kit/templates/` with `overwrite: true` (312).

## Install — tools/install.mjs
- `install(target, clients, { dryRun, force, hooks, level, projects, previousClients })` (79): no `home` option; calls `build(kit, clients, { …, home: target })` (87).
- Seed rule (99): a seed that exists is never touched unless `--force`/`--force-all`.
- Install reads **no** `models.json` today. At user level target = home, so the file is `<home>/.light-kit/models.json`; at project/workspace level `<target>/.light-kit/models.json`. No code reads `~/.light-kit/models.json` during a project install.
- On a **fresh** install the file does not exist when `build()` runs (it is written in the same loop, 91-105) → to honour the seed defaults on first install, install must use the seed template text when the file is absent. Using "file on disk, else seed" also keeps a reinstall idempotent (models.test.mjs:34 expects 0 writes).
- Report shape (83): `{ written, unchanged, skipped, removed }`; no warnings field. CLI prints it (159-173); no "new session" line.

## Init merge — kit/init/merge.mjs
- `models.json` is in DOCS (23) as `kind: 'json'`; `mergeJson` (92-103) adds every key the document lacks, **recursively**; existing values win; a string vs object pair is not walked (98).
- Consequence: `light-init` on an existing install would add the whole `claude.agents` map from a new seed, and tier objects where a tier key is missing. This contradicts the decision "existing users opt in by copying" (brainstorm Round 4 rules; 00-request constraints).
- Invalid JSON is reported and left untouched (134); tests/init.test.mjs:147-152.

## Seed — kit/templates/models.json
- Today: top-level `easy/medium/hard` `""`; `claude: { easy: "sonnet", medium: "", hard: "" }`; codex/copilot/cursor empty. No `agents`, no `tiers` key.
- Round 4 draft nests tiers under `claude.tiers`; 10-understanding Requirement 1 keeps tiers in place (`claude.easy` = string or object). These differ — plan follows 10-understanding (in place, back-compatible with string tiers and with merge.mjs).

## Tests that read models.json or agent model
| File:lines | Asserts today | Impact |
|---|---|---|
| tests/models.test.mjs:12-23 | seed is `['','','']` top-level; `Object.keys(cfg.claude)` = `['easy','medium','hard']`; `claude.easy = 'sonnet'`; user table not overwritten | 17-18 change with the new seed |
| tests/models.test.mjs:25-35 | no `model:`/`level:` in any generated agent (4 clients) with a string-tier config; reinstall writes 0 | becomes "no model unless configured"; keep as back-compat check (string tiers → no model) |
| tests/models.test.mjs:37-42 | user-level install: `light-reviewer.md` has no `model:` | flips with the seed (reviewer opus) |
| tests/models.test.mjs:55-81 | routing skill phrases: "agents and workflow steps carry no tier" (60), "model parameter of the subagent call" (67), "one tier higher" (69), "Never go down on a retry" (70), "Empty tier: do not pass a model" (73); orchestrator "same agent can run on a different model for each task" (77) | rewritten with the new canonical sentences |
| tests/agent-model.test.mjs:16-18 | `loadKit()` light-tester `meta.model === 'sonnet'` | **fails at HEAD by reading**: kit/agents/light-tester.md frontmatter has no `model` (lines 1-7); premise rejected by the design |
| tests/agent-model.test.mjs:20-24 | generated light-tester has `model: "?sonnet"?` | **fails at HEAD by reading**: build emits no model |
| tests/agent-model.test.mjs:28-47 | live (`LIGHT_KIT_LIVE=1`): fresh `claude -p`, tester called without model runs on sonnet | still valid once the seed sets tester sonnet |
| tests/init.test.mjs:107-116 | merge keeps `easy`, adds `medium: ''` and `claude` | affected by the merge exclusion of `agents` |
| tests/uninstall.test.mjs:60, 143 | `models.json` kept on uninstall | unaffected |
| tests/kit.test.mjs:38, 56 | `TDD_FROZEN` sentence in light-tdd SKILL.md:39 ("so it escalates the model per `light-model-routing`") | wording must follow the new ladder (effort first) — R-012 |
| tests/kit.test.mjs:363-371 | routing skill: "Choose the roster and the model separately", "rate the new or repeated step…", "mark its Routing line as skipped"; docs/model-routing.md "`light-agent-selection` decides the agents and steps" | must survive the rewrite |
No other generator or hook reads `models.json` (grep of tools/, kit/hooks/, tests/).

## Prose that must change
- kit/skills/light-model-routing/SKILL.md: description (3) "call each agent with the matching model"; intro (9) "agents and workflow steps carry no tier"; §1 (13-14) tier-to-model table only; §4 (45-48) pass the tier's model, "it overrides the agent's own setting", "Empty tier: do not pass a model"; §5 (50-51) "one tier higher (up to hard)… If hard fails twice". No mention of effort, `minModel`, `fixed`, or "never pass a weaker model".
- kit/agents/light-orchestrator.md: 13 "invoke the **light-brainstormer** agent on the model rated for the understand step"; 15 "use the model of that step's or task's rating …: the same agent can run on a different model for each task". No session-model recommendation.
- docs/model-routing.md: 3-7 tier→model table and example; 9 "Agents have no fixed tier… runs on the easy model for one task and the hard model for the next"; 13 "calls each agent with the model of that task's tier"; 14 "rerun one tier higher… If the hardest tier fails twice"; 15 per-call model only.
- docs/usage.md:77 "New installs route easy steps to `sonnet`… medium and hard keep the session's model".
- kit/skills/light-init/SKILL.md:25 "`models.json` maps the easy, medium and hard tiers to models and is empty, meaning the client's default"; :14 says merge adds every missing key of `models.json`.
- kit/skills/light-tdd/SKILL.md:39 "escalates the model per `light-model-routing`".
- docs/installation.md:59 lists `models.json` as kept on uninstall — no change.

## Unknowns
- Per-call `effort` overriding a frontmatter `effort`: unverified (brainstorm Round 4 spike, last bullet).
- Which file Claude Code loads when both `~/.claude/agents/light-tester.md` and project `.claude/agents/light-tester.md` exist: unverified (Round 2).
- Command to run tests: `npm test` = `node --test tests/*.test.mjs` (package.json; profile line 7). Not run in this step (no shell).
