import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { install } from '../tools/install.mjs';
import { loadKit, lint, build, CLIENT_NAMES } from '../tools/build.mjs';

const tmp = () => mkdtempSync(join(tmpdir(), 'light-kit-models-'));
const read = (d, p) => readFileSync(join(d, p), 'utf8');

test('G3.4 an existing models.json is never overwritten and its string tiers still give no agent a model', () => {
  const d = tmp(), h = tmp();
  install(d, CLIENT_NAMES, { home: h });
  const table = { easy: 'small', medium: 'mid', hard: 'big', claude: { easy: 'sonnet', medium: '', hard: 'c-big' } };
  writeFileSync(join(d, '.light-kit/models.json'), JSON.stringify(table));
  install(d, CLIENT_NAMES, { home: h });
  assert.deepEqual(JSON.parse(read(d, '.light-kit/models.json')), table);
  for (const a of loadKit().agents) assert.deepEqual(fmKeys(read(d, `.claude/agents/${a.meta.name}.md`)), ['name', 'description', 'tools'], a.meta.name);
  assert.ok(existsSync(join(d, '.light-kit/templates/models.json')));
});

test('agents carry no model and no level, whatever the table says: routing happens per call', () => {
  const d = tmp(), h = tmp();
  install(d, CLIENT_NAMES, { home: h });
  writeFileSync(join(d, '.light-kit/models.json'), JSON.stringify({ easy: 'small', medium: 'mid', hard: 'big', claude: { hard: 'c-big' } }));
  install(d, CLIENT_NAMES, { home: h });
  for (const f of ['.claude/agents/light-developer.md', '.claude/agents/light-architect.md', '.github/agents/light-reviewer.agent.md', '.cursor/rules/light-developer.mdc'])
    assert.doesNotMatch(read(d, f), /^(model|level):/m, f);
  for (const a of ['developer', 'architect', 'reviewer']) assert.doesNotMatch(read(d, `.codex/agents/light-${a}.toml`), /^(model|level) ?=/m, a);
  for (const a of loadKit().agents) assert.equal(a.meta.level, undefined, `${a.file} must not define a level`);
  assert.equal(install(d, CLIENT_NAMES, { home: h }).written.length, 0);
});

test('G3.2 user level: a fresh install seeds ~/.light-kit/models.json and the agents get its defaults', () => {
  const h = tmp();
  install(h, ['claude'], { level: 'user', hooks: false, home: h });
  assert.ok(existsSync(join(h, '.light-kit/models.json')));
  const fm = (n) => Object.fromEntries(fmEntries(read(h, `.claude/agents/${n}.md`)));
  assert.deepEqual([fm('light-reviewer').model, fm('light-reviewer').effort], ['"opus"', '"high"']);
  assert.deepEqual([fm('light-tester').model, fm('light-tester').effort], ['"sonnet"', '"medium"']);
  assert.deepEqual(fmKeys(read(h, '.claude/agents/light-orchestrator.md')), ['name', 'description', 'tools']);
});

test('workflow steps carry no fixed level: difficulty is rated per request', () => {
  const d = tmp();
  install(d, CLIENT_NAMES);
  for (const w of ['direct', 'standard', 'full', 'bootstrap', 'standardize'])
    assert.doesNotMatch(read(d, `.light-kit/workflows/${w}.md`), /level:/, w);
  assert.deepEqual(lint(loadKit()), []); // and lint no longer asks for one
  const understanding = read(d, '.light-kit/templates/10-understanding.md');
  assert.match(understanding, /## Routing/);
  assert.match(understanding, /step: easy\|medium\|hard — reason/);
});

// Canonical routing sentences (R-012), request 064: written verbatim wherever they appear.
const S1 = 'Each agent keeps the model set for it in `models.json`; a tier sets the effort, and a model is passed only when the tier\'s `minModel` or an escalation is stronger than the agent\'s model (haiku < sonnet < opus). Never pass a weaker model.';
const S2 = 'An agent marked `fixed` never has its effort lowered by a tier.';
const S3 = 'Escalate one step at a time: effort first (low, medium, high, xhigh), then the model; use `max` only on the last retry. Never go down on a retry.';
const S4 = 'A tier written as a plain string is that tier\'s model, as before: pass it when the agent has no model of its own, otherwise only when it is stronger.';
// Review round 1 (064): F-1.2 where the agent's model is read, F-1.4 how two models compare.
const S6 = 'To compare, read the agent\'s model from the `model:` line of its installed agent file (`.claude/agents/<agent>.md` in the project, then in the user\'s home); when it has none or the file cannot be read, pass the tier\'s `minModel`.';
const S7 = 'Compare models by the family name their id contains (haiku < sonnet < opus); when a family is unknown, pass the tier\'s `minModel`.';
const SENTENCES = { S1, S2, S3, S4, S5: 'Changes take effect after a reinstall, in a new session.', S6, S7 };
const doc = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('the routing skill, plan template, tech-lead and orchestrator describe per-task routing', () => {
  const d = tmp();
  install(d, ['claude'], { home: tmp() });
  const skill = read(d, '.claude/skills/light-model-routing/SKILL.md');
  assert.match(skill, /\.light-kit\/models\.json/);
  assert.match(skill, /Rate dynamically, from the request/);
  assert.match(skill, /rate \*\*every step of the chosen workflow for this request\*\*/);
  assert.match(skill, /`## Routing` section in `10-understanding\.md`/);
  assert.match(skill, /A driving score of 2 points to hard, 1 to medium, all 0 to easy/);
  assert.match(skill, /Re-rate when facts change/);
  assert.match(skill, /You may lower a step rating you made yourself/);
  assert.match(skill, /never lower one the tech-lead set/);
  assert.match(skill, /main session/);
  assert.match(read(d, '.light-kit/templates/40-plan.md'), /level: easy\|medium\|hard/);
  assert.match(read(d, '.claude/agents/light-tech-lead.md'), /`level`/);
  const orch = read(d, '.claude/agents/light-orchestrator.md');
  assert.match(orch, /rate every step of the chosen workflow for this request/);
  assert.match(orch, /`light-model-routing` skill/);
  assert.match(read(d, '.claude/skills/light-init/SKILL.md'), /models\.json/);
});

for (const [id, sentence] of Object.entries(SENTENCES))
  for (const p of ['kit/skills/light-model-routing/SKILL.md', 'docs/model-routing.md'])
    test(`G4.1/G4.6 ${p} carries ${id} verbatim`, () => assert.ok(doc(p).includes(sentence), `${id} missing in ${p}`));

test('G4.1 the routing skill drops the per-task model wording', () => {
  const skill = doc('kit/skills/light-model-routing/SKILL.md');
  for (const gone of ['agents and workflow steps carry no tier', 'one tier higher', 'Empty tier: do not pass a model'])
    assert.ok(!skill.includes(gone), gone);
});

test('G4.2 the routing skill passes effort per call and says once when the client cannot', () => {
  const skill = doc('kit/skills/light-model-routing/SKILL.md');
  assert.match(skill, /pass the tier's `effort` as the effort parameter of the subagent call/);
  assert.match(skill, /If the client has no per-call effort or model choice, or rejects a value, continue on the agent's own settings, say so once in your first progress update/);
});

test('G4.3 the routing skill description names effort and the agent\'s own model', () => {
  const description = doc('kit/skills/light-model-routing/SKILL.md').match(/^description: (.*)$/m)[1];
  assert.match(description, /effort/);
  assert.match(description, /agent's own model/);
});

test('G4.4 the orchestrator passes the rated effort and a model only when stronger', () => {
  const orch = doc('kit/agents/light-orchestrator.md');
  assert.ok(orch.includes("pass the effort of that step's or task's rating and a model only when it is stronger (`light-model-routing` skill)"));
  assert.ok(orch.includes("a model only when it is stronger (`light-model-routing` skill). " + S2), 'F-1.3: the fixed exception (S2) beside the routing line');
  assert.ok(!orch.includes('same agent can run on a different model for each task'));
  assert.ok(orch.includes('invoke the **light-brainstormer** agent at the effort rated for the understand step'));
  assert.ok(!orch.includes('on the model rated for the understand step'));
});

test('G4.6 docs/model-routing.md lists the seed table, the precedence and the session advice', () => {
  const text = doc('docs/model-routing.md');
  const seed = JSON.parse(doc('kit/templates/models.json'));
  for (const [name, a] of Object.entries(seed.claude.agents))
    assert.ok(text.includes(`| ${name} | ${a.model} | ${a.effort} | ${a.fixed ? 'yes' : ''} |`), name);
  assert.ok(text.includes('call parameter > agent file > session'));
  assert.ok(text.includes("Run the main session on Opus: the kit cannot set the orchestrator's model."));
  assert.ok(!text.includes('Agents have no fixed tier'));
});

test('G4.7 usage and light-init describe the seeded agent defaults and the merge exception', () => {
  const usage = doc('docs/usage.md');
  assert.ok(!usage.includes('route easy steps to `sonnet`'));
  assert.match(usage, /seeds each agent's model and effort \(`claude\.agents`\)/);
  const init = doc('kit/skills/light-init/SKILL.md');
  assert.ok(!init.includes('and is empty, meaning the client\'s default'));
  assert.match(init, /seeds each agent's model and effort \(`claude\.agents`\)/);
  assert.match(init, /every `##` section, setting and key the current kit adds, except the `agents` map of `models\.json`/);
});

// ---------- Task 1 (064): build writes validated, quoted model/effort into Claude agents ----------
// Written test-first from goals G1.1–G1.5 in specs/064-agent-model-effort/40-plan.md.
// `agentSettings` is read through a dynamic import so a missing export fails these tests, not the whole file.
const buildMod = () => import('../tools/build.mjs');
const agentSettingsFn = async () => {
  const { agentSettings } = await buildMod();
  assert.equal(typeof agentSettings, 'function', 'tools/build.mjs must export agentSettings(config, client)');
  return agentSettings;
};
const fileAt = (files, path) => {
  const f = files.find((x) => x.path === path);
  assert.ok(f, `no generated file at ${path}`);
  return f.content;
};
// Every line of the frontmatter block must be one `key: value` line: an injected newline shows up as an extra key.
const fmEntries = (text) => {
  const m = text.match(/^---\n([\s\S]*?)\n---\n/);
  assert.ok(m, 'no frontmatter block');
  return m[1].split('\n').map((line) => {
    const kv = line.match(/^([A-Za-z_-]+): (.*)$/);
    assert.ok(kv, `frontmatter line is not "key: value": ${JSON.stringify(line)}`);
    return [kv[1], kv[2]];
  });
};
const fmKeys = (text) => fmEntries(text).map(([k]) => k);
const fmValue = (text, key) => Object.fromEntries(fmEntries(text))[key];
const claudeAgent = (files, name) => fileAt(files, `.claude/agents/${name}.md`);
const withAgents = (agents) => ({ easy: '', medium: '', hard: '', claude: { easy: 'sonnet', medium: '', hard: '', agents } });

test('G1.1 build writes model and effort, quoted, into a configured Claude agent', async () => {
  const models = withAgents({ 'light-reviewer': { model: 'opus', effort: 'high' } });
  const files = build(loadKit(), ['claude'], { models });
  const reviewer = claudeAgent(files, 'light-reviewer');
  assert.deepEqual(fmKeys(reviewer), ['name', 'description', 'tools', 'model', 'effort']);
  assert.equal(fmValue(reviewer, 'model'), '"opus"');
  assert.equal(fmValue(reviewer, 'effort'), '"high"');
  const agentSettings = await agentSettingsFn();
  assert.deepEqual(agentSettings(models, 'claude'), { agents: { 'light-reviewer': { model: 'opus', effort: 'high' } }, rejected: [], unknown: [] });
});

test('G1.2 an agent absent from the map gets no model or effort line', () => {
  const files = build(loadKit(), ['claude'], { models: withAgents({ 'light-reviewer': { model: 'opus', effort: 'high' } }) });
  assert.deepEqual(fmKeys(claudeAgent(files, 'light-developer')), ['name', 'description', 'tools']);
  assert.deepEqual(fmKeys(claudeAgent(files, 'light-orchestrator')), ['name', 'description', 'tools']);
  // Control (R-009): the same build did read the map, so the absence above is not the absence of any config.
  assert.equal(fmValue(claudeAgent(files, 'light-reviewer'), 'model'), '"opus"');
});

// Characterisation (passes before the change by design): no or empty config leaves every client's output unchanged.
// Shown failing by temporarily injecting a model line into the generated frontmatter (see 50-implementation.md).
test('G1.2 without models, or with an empty or tier-only table, build output is identical for all 4 clients', () => {
  const kit = loadKit();
  const base = build(kit, CLIENT_NAMES, { hooks: false });
  for (const models of [undefined, {}, { claude: {} }, withAgents({}), { easy: 'small', medium: 'mid', hard: 'big', claude: { easy: 'c-small', hard: 'c-big' } }])
    assert.deepEqual(build(kit, CLIENT_NAMES, { hooks: false, models }), base, JSON.stringify(models));
  for (const a of kit.agents) assert.deepEqual(fmKeys(claudeAgent(base, a.meta.name)), ['name', 'description', 'tools'], a.meta.name);
  for (const f of base.filter((x) => /^\.(claude|github|cursor|codex)\/(agents|rules)\//.test(x.path)))
    assert.doesNotMatch(f.content, /^(model|effort) ?[:=]/m, f.path);
});

test('G1.3 invalid model or effort values are not written and are listed as rejected', async () => {
  const agents = {
    'light-reviewer': { model: 'sonnet\ntools: *', effort: 'high\nx: y' },
    'light-architect': { effort: 'turbo' },
    'light-tech-lead': { model: 42, effort: 3 },
    'light-developer': { model: 'sonnet', effort: 'turbo' },
  };
  const models = withAgents(agents);
  const plain = build(loadKit(), ['claude'], { hooks: false });
  const files = build(loadKit(), ['claude'], { hooks: false, models });
  for (const name of ['light-reviewer', 'light-architect', 'light-tech-lead']) {
    const text = claudeAgent(files, name);
    assert.deepEqual(fmKeys(text), ['name', 'description', 'tools'], name);
    assert.equal(text, claudeAgent(plain, name), `${name} must be generated as without config`);
    assert.doesNotMatch(text, /^tools: \*|^x: y/m, name);
  }
  // A valid value next to a rejected one is still written (R-009 control: the map was read).
  const dev = claudeAgent(files, 'light-developer');
  assert.deepEqual(fmKeys(dev), ['name', 'description', 'tools', 'model']);
  assert.equal(fmValue(dev, 'model'), '"sonnet"');
  const agentSettings = await agentSettingsFn();
  const out = agentSettings(models, 'claude');
  const key = (r) => `${r.agent}/${r.key}`;
  assert.deepEqual([...out.rejected].sort((a, b) => key(a).localeCompare(key(b))), [
    { agent: 'light-architect', key: 'effort', value: 'turbo' },
    { agent: 'light-developer', key: 'effort', value: 'turbo' },
    { agent: 'light-reviewer', key: 'effort', value: 'high\nx: y' },
    { agent: 'light-reviewer', key: 'model', value: 'sonnet\ntools: *' },
    { agent: 'light-tech-lead', key: 'effort', value: 3 },
    { agent: 'light-tech-lead', key: 'model', value: 42 },
  ]);
  for (const name of ['light-reviewer', 'light-architect', 'light-tech-lead'])
    assert.ok(!out.agents[name] || (out.agents[name].model === undefined && out.agents[name].effort === undefined), name);
  assert.deepEqual(out.agents['light-developer'], { model: 'sonnet' });
});

test('G1.4 fixed: true routes only; it never reaches a generated file', async () => {
  const models = withAgents({ 'light-reviewer': { model: 'opus', effort: 'high', fixed: true } });
  const files = build(loadKit(), CLIENT_NAMES, { models });
  for (const f of files.filter((x) => x.content && !x.path.endsWith('models.json')))
    assert.doesNotMatch(f.content, /^fixed ?[:=]|"fixed"\s*:/m, f.path);
  const reviewer = claudeAgent(files, 'light-reviewer');
  assert.deepEqual(fmKeys(reviewer), ['name', 'description', 'tools', 'model', 'effort']); // control: the entry was used
  const agentSettings = await agentSettingsFn();
  assert.deepEqual(agentSettings(models, 'claude').agents['light-reviewer'], { model: 'opus', effort: 'high' });
});

test('G1.5 Copilot, Cursor and Codex agents carry no model or effort even when configured', () => {
  const kit = loadKit();
  const agents = { 'light-reviewer': { model: 'opus', effort: 'high' }, 'light-developer': { model: 'sonnet', effort: 'medium' } };
  const models = { ...withAgents(agents), copilot: { agents }, cursor: { agents }, codex: { agents } };
  const files = build(kit, CLIENT_NAMES, { hooks: false, models });
  const plain = build(kit, CLIENT_NAMES, { hooks: false });
  for (const name of ['light-reviewer', 'light-developer']) {
    for (const p of [`.github/agents/${name}.agent.md`, `.cursor/rules/${name}.mdc`]) {
      assert.doesNotMatch(fileAt(files, p), /^(model|effort):/m, p);
      assert.equal(fileAt(files, p), fileAt(plain, p), p);
    }
    const toml = `.codex/agents/${name}.toml`;
    assert.doesNotMatch(fileAt(files, toml), /^(model|model_reasoning_effort|effort) ?=/m, toml);
    assert.equal(fileAt(files, toml), fileAt(plain, toml), toml);
  }
  // Control (R-009): the same build wrote the values for Claude.
  assert.equal(fmValue(claudeAgent(files, 'light-reviewer'), 'model'), '"opus"');
});

// ---------- Task 2 (064): install reads the nearest models.json and reports what it wrote ----------
const S5 = 'Changes take effect after a reinstall, in a new session.';
const writeJson = (dir, rel, value) => {
  mkdirSync(join(dir, rel, '..'), { recursive: true });
  writeFileSync(join(dir, rel), typeof value === 'string' ? value : JSON.stringify(value));
};
const agentsCfg = (agents) => ({ claude: { agents } });
const fmOf = (d, name) => Object.fromEntries(fmEntries(read(d, `.claude/agents/${name}.md`)));
const cli = (target, home, extra = []) => execFileSync(process.execPath, [join(process.cwd(), 'tools/install.mjs'), target, '--clients', 'claude', '--no-hooks', ...extra], { encoding: 'utf8', env: { ...process.env, HOME: home } });

test('G2.1 the project file wins per key over the user file; an absent or empty project value keeps the user one', () => {
  const d = tmp(), h = tmp();
  writeJson(h, '.light-kit/models.json', agentsCfg({
    'light-reviewer': { model: 'user-reviewer', effort: 'low' },
    'light-architect': { model: 'user-architect' },
    'light-developer': { model: 'user-developer', effort: 'medium' },
  }));
  writeJson(d, '.light-kit/models.json', { easy: '', claude: { easy: '', agents: {
    'light-reviewer': { model: 'opus' },
    'light-architect': {},
    'light-developer': { model: '', effort: 'high' },
  } } });
  const r = install(d, ['claude'], { hooks: false, home: h });
  assert.deepEqual([fmOf(d, 'light-reviewer').model, fmOf(d, 'light-reviewer').effort], ['"opus"', '"low"']);
  assert.deepEqual([fmOf(d, 'light-architect').model, fmOf(d, 'light-architect').effort], ['"user-architect"', undefined]);
  assert.deepEqual([fmOf(d, 'light-developer').model, fmOf(d, 'light-developer').effort], ['"user-developer"', '"high"']);
  assert.equal(r.models.agents, 3);
});

test('G2.2 install reads the user file from the home it is given', () => {
  const unique = `home-only-${Date.now()}`; // a value the real home cannot hold
  const d = tmp(), h = tmp();
  writeJson(h, '.light-kit/models.json', agentsCfg({ 'light-tester': { model: unique } })); // a seeded agent: the user map must win over the seed
  install(d, ['claude'], { hooks: false, home: h });
  assert.equal(fmOf(d, 'light-tester').model, JSON.stringify(unique));
  const d2 = tmp();
  install(d2, ['claude'], { hooks: false, home: tmp() });
  assert.equal(fmOf(d2, 'light-tester').model, '"sonnet"'); // control: without the user file, the seed
});

test('G2.3 the user level is read only from <home>/.light-kit/models.json', () => {
  const d = tmp(), h = tmp();
  for (const rel of ['models.json', '.claude/models.json', '.light-kit/templates/models.json'])
    writeJson(h, rel, agentsCfg({ 'light-tester': { model: 'elsewhere' } }));
  install(d, ['claude'], { hooks: false, home: h });
  assert.equal(fmOf(d, 'light-tester').model, '"sonnet"'); // the seed, not a misplaced file
  writeJson(h, '.light-kit/models.json', agentsCfg({ 'light-tester': { model: 'right-place' } })); // control, on a fresh project
  const d2 = tmp();
  install(d2, ['claude'], { hooks: false, home: h });
  assert.equal(fmOf(d2, 'light-tester').model, '"right-place"');
});

test('G2.3 at user level the table in the target home is the only layer', () => {
  const h = tmp(), other = tmp();
  writeJson(other, '.light-kit/models.json', agentsCfg({ 'light-reviewer': { model: 'other-home' } }));
  writeJson(h, '.light-kit/models.json', agentsCfg({ 'light-architect': { model: 'own-home' } }));
  install(h, ['claude'], { level: 'user', hooks: false, home: other });
  assert.equal(fmOf(h, 'light-reviewer').model, undefined);
  assert.equal(fmOf(h, 'light-architect').model, '"own-home"');
});

test('G2.4 an old string-tier table gives no agent a model or effort in any client; a reinstall writes nothing', () => {
  const d = tmp(), h = tmp();
  writeJson(h, '.light-kit/models.json', { easy: 'u-small', medium: 'u-mid', hard: 'u-big', claude: { easy: 'sonnet', hard: 'opus' } });
  install(d, CLIENT_NAMES, { home: h });
  writeJson(d, '.light-kit/models.json', { easy: 'small', medium: 'mid', hard: 'big', claude: { easy: 'sonnet', medium: '', hard: 'c-big' } });
  install(d, CLIENT_NAMES, { home: h });
  for (const a of loadKit().agents) {
    const n = a.meta.name;
    assert.deepEqual(fmKeys(read(d, `.claude/agents/${n}.md`)), ['name', 'description', 'tools'], n);
    assert.doesNotMatch(read(d, `.github/agents/${n}.agent.md`), /^(model|effort):/m, n);
    assert.doesNotMatch(read(d, `.cursor/rules/${n}.mdc`), /^(model|effort):/m, n);
    assert.doesNotMatch(read(d, `.codex/agents/${n}.toml`), /^(model|model_reasoning_effort|effort) ?=/m, n);
  }
  const again = install(d, CLIENT_NAMES, { home: h });
  assert.equal(again.written.length, 0);
  assert.equal(again.models.agents, 0);
});

test('G2.5 invalid JSON in one layer is ignored and named in a warning; the other layer still applies', () => {
  const d = tmp(), h = tmp();
  writeJson(d, '.light-kit/models.json', '{ broken');
  writeJson(h, '.light-kit/models.json', agentsCfg({ 'light-reviewer': { model: 'from-home' } }));
  const r = install(d, ['claude'], { hooks: false, home: h });
  assert.equal(fmOf(d, 'light-reviewer').model, '"from-home"');
  assert.equal(fmOf(d, 'light-developer').model, undefined);
  assert.equal(read(d, '.light-kit/models.json'), '{ broken'); // never rewritten
  assert.ok(r.warnings.some((w) => w.includes(join(d, '.light-kit/models.json'))), JSON.stringify(r.warnings));
  const d2 = tmp(), h2 = tmp();
  writeJson(h2, '.light-kit/models.json', '{ also broken');
  writeJson(d2, '.light-kit/models.json', agentsCfg({ 'light-architect': { effort: 'high' } }));
  const r2 = install(d2, ['claude'], { hooks: false, home: h2 });
  assert.equal(fmOf(d2, 'light-architect').effort, '"high"');
  assert.ok(r2.warnings.some((w) => w.includes(join(h2, '.light-kit/models.json'))), JSON.stringify(r2.warnings));
  assert.equal(install(tmp(), ['claude'], { hooks: false, home: tmp() }).warnings.length, 0); // control: valid files warn nothing
});

test('G2.6 a rejected value is listed in the report and printed by the CLI', () => {
  const d = tmp(), h = tmp();
  writeJson(d, '.light-kit/models.json', agentsCfg({ 'light-reviewer': { model: 'sonnet\ntools: *', effort: 'high' } }));
  const r = install(d, ['claude'], { hooks: false, home: h });
  assert.deepEqual(r.models.rejected, [{ agent: 'light-reviewer', key: 'model', value: 'sonnet\ntools: *' }]);
  assert.equal(fmOf(d, 'light-reviewer').model, undefined);
  const out = cli(d, h);
  assert.match(out, /light-reviewer/);
  assert.ok(out.includes(JSON.stringify('sonnet\ntools: *')), out);
});

test('G2.7 the CLI prints the agent count and the reinstall note only when an agent got a value', () => {
  const h = tmp();
  writeJson(h, '.light-kit/models.json', agentsCfg({ 'light-tester': { model: 'opus', effort: 'high' } }));
  const fresh = tmp(); // fresh target: the user's agents map governs, so only its one agent
  const out = cli(fresh, h);
  assert.ok(out.includes(S5), out);
  assert.match(out, /models: 1 agent\b/);
  const existing = tmp(); // target with its own file
  writeJson(existing, '.light-kit/models.json', agentsCfg({ 'light-architect': { effort: 'medium' } }));
  const out2 = cli(existing, tmp());
  assert.ok(out2.includes(S5), out2);
  assert.match(out2, /models: 1 agent\b/);
  const old = tmp(); // target whose own file has string tiers only
  writeJson(old, '.light-kit/models.json', { easy: 'small', claude: { easy: 'sonnet' } });
  const none = cli(old, tmp());
  assert.ok(!none.includes(S5), none);
  assert.doesNotMatch(none, /models: \d/);
});

// ---------- Task 3 (064): the seed ships the Round 4 defaults ----------
const seedText = () => readFileSync(new URL('../kit/templates/models.json', import.meta.url), 'utf8');

test('G3.1 a fresh project install gives the seeded agents their model and effort, and the rest none', () => {
  const d = tmp();
  const r = install(d, ['claude'], { hooks: false, home: tmp() });
  assert.deepEqual([fmOf(d, 'light-reviewer').model, fmOf(d, 'light-reviewer').effort], ['"opus"', '"high"']);
  assert.deepEqual([fmOf(d, 'light-tester').model, fmOf(d, 'light-tester').effort], ['"sonnet"', '"medium"']);
  assert.deepEqual(fmKeys(read(d, '.claude/agents/light-orchestrator.md')), ['name', 'description', 'tools']);
  assert.ok(r.models.agents > 0);
});

test('G3.3 the seed parses, names only kit agents and passes validation', async () => {
  const seed = JSON.parse(seedText());
  const agents = seed.claude.agents ?? {};
  const names = new Set(loadKit().agents.map((a) => a.meta.name));
  assert.ok(Object.keys(agents).length > 0, 'seed has no agents map');
  for (const n of Object.keys(agents)) assert.ok(names.has(n), `unknown agent in seed: ${n}`);
  const { agentSettings } = await buildMod();
  const out = agentSettings(seed, 'claude');
  assert.deepEqual(out.rejected, []);
  assert.equal(Object.keys(out.agents).length, Object.keys(agents).length);
  assert.deepEqual([seed.easy, seed.medium, seed.hard], ['', '', '']);
  assert.deepEqual([seed.claude.easy, seed.claude.medium, seed.claude.hard], [{ effort: 'low' }, { effort: 'medium' }, { effort: 'high', minModel: 'opus' }]);
  for (const c of ['codex', 'copilot', 'cursor']) assert.deepEqual(seed[c], { easy: '', medium: '', hard: '' }, c);
});

// ---------- Technical debt (064) ----------
test('TD-1 an agents entry that is not an object is listed as rejected', async () => {
  const { agentSettings } = await buildMod();
  const out = agentSettings(withAgents({ 'light-tester': 'sonnet', 'light-reviewer': { model: 'opus' } }), 'claude');
  assert.deepEqual(out.rejected, [{ agent: 'light-tester', key: 'entry', value: 'sonnet' }]);
  assert.deepEqual(out.agents, { 'light-reviewer': { model: 'opus' } }); // control: the valid entry is kept
});

test('TD-2 an agents entry naming no kit agent is reported as a warning and not counted', () => {
  const d = tmp();
  writeJson(d, '.light-kit/models.json', agentsCfg({ 'light-revewer': { model: 'opus' }, 'light-reviewer': { model: 'opus' } }));
  const r = install(d, ['claude'], { hooks: false, home: tmp() });
  assert.equal(r.models.agents, 1);
  assert.ok(r.warnings.some((w) => w.includes('light-revewer')), JSON.stringify(r.warnings));
  assert.ok(!r.warnings.some((w) => w.includes('"light-reviewer"')), JSON.stringify(r.warnings)); // control: a known agent is not flagged
  assert.match(cli(d, tmp()), /warning: .*light-revewer/);
});

test('TD-4 the skill and the docs say the per-call effort precedence is not verified yet', () => {
  const note = "That a per-call effort overrides an agent file's `effort` is the documented order, not yet verified.";
  for (const p of ['kit/skills/light-model-routing/SKILL.md', 'docs/model-routing.md']) assert.ok(doc(p).includes(note), p);
});

test('F-4.1 mergeModels and agentSettings ignore __proto__, constructor and prototype keys', async () => {
  const { mergeModels, agentSettings } = await buildMod();
  const higher = JSON.parse('{"__proto__": {"polluted": 1}, "constructor": {"x": 1}, "prototype": {"y": 1}, "easy": "e"}');
  const merged = mergeModels({}, higher);
  assert.equal(Object.getPrototypeOf(merged), Object.prototype);
  assert.equal(merged.polluted, undefined);
  assert.deepEqual(Object.keys(merged), ['easy']); // control: a normal key still merges
  const cfg = JSON.parse('{"claude": {"agents": {"__proto__": {"model": "opus"}, "constructor": {"model": "opus"}, "prototype": {"effort": "high"}, "light-tester": {"model": "sonnet"}}}}');
  const out = agentSettings(cfg, 'claude');
  assert.equal(Object.getPrototypeOf(out.agents), Object.prototype);
  assert.equal(out.agents.model, undefined);
  assert.deepEqual(Object.keys(out.agents), ['light-tester']);
});

test('F-1.6 agentSettings returns the names that are not known agents, and keeps them out of agents', async () => {
  const { agentSettings } = await buildMod();
  const out = agentSettings(withAgents({ 'light-revewer': { model: 'opus' }, 'light-reviewer': { model: 'opus' } }), 'claude', ['light-reviewer']);
  assert.deepEqual(out.unknown, ['light-revewer']);
  assert.deepEqual(out.agents, { 'light-reviewer': { model: 'opus' } });
  assert.deepEqual(agentSettings(withAgents({ 'light-revewer': { model: 'opus' } }), 'claude').unknown, []); // no known list: nothing judged unknown
});

test('F-4.2 agent names from the config are printed JSON-quoted, so control characters never reach the terminal', () => {
  const d = tmp();
  const ESC = String.fromCharCode(27);
  const evil = `light-x${ESC}[2Jy`;
  writeJson(d, '.light-kit/models.json', agentsCfg({ [evil]: { model: 'bad model' } }));
  const out = cli(d, tmp());
  assert.ok(!out.includes(ESC), 'raw ESC printed');
  assert.ok(out.includes(`warning: models.json: claude.agents names ${JSON.stringify(evil)}`), out);
  assert.ok(out.includes(`rejected (not written): ${JSON.stringify(evil)} model`), out);
});

test('F-1.1 a user file with an agents map governs a fresh project: the project seed is written without claude.agents', () => {
  const d = tmp(), h = tmp();
  writeJson(h, '.light-kit/models.json', agentsCfg({ 'light-tester': { model: 'haiku', effort: 'low' } }));
  const r = install(d, ['claude'], { hooks: false, home: h });
  assert.deepEqual([fmOf(d, 'light-tester').model, fmOf(d, 'light-tester').effort], ['"haiku"', '"low"']);
  assert.equal(fmOf(d, 'light-reviewer').model, undefined); // the seed's map does not apply under the user's
  const written = JSON.parse(read(d, '.light-kit/models.json'));
  assert.equal(written.claude.agents, undefined);
  assert.deepEqual(written.claude.hard, { effort: 'high', minModel: 'opus' }); // control: the rest of the seed is there
  assert.equal(r.models.agents, 1);
  const again = install(d, ['claude'], { hooks: false, home: h }); // idempotent
  assert.equal(again.written.length, 0);
  assert.deepEqual([fmOf(d, 'light-tester').model, fmOf(d, 'light-tester').effort], ['"haiku"', '"low"']);
  const empty = tmp(), he = tmp(); // an empty user map does not count: the seed is written as before
  writeJson(he, '.light-kit/models.json', agentsCfg({}));
  install(empty, ['claude'], { hooks: false, home: he });
  assert.ok(JSON.parse(read(empty, '.light-kit/models.json')).claude.agents['light-reviewer']);
  const existing = tmp(); // an existing project file is never touched
  const own = JSON.stringify({ claude: { easy: { effort: 'low' }, agents: { 'light-architect': { effort: 'high' } } } });
  writeJson(existing, '.light-kit/models.json', own);
  install(existing, ['claude'], { hooks: false, home: h });
  assert.equal(read(existing, '.light-kit/models.json'), own);
});
