import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { install } from '../tools/install.mjs';
import { loadKit, lint, build, CLIENT_NAMES } from '../tools/build.mjs';

const tmp = () => mkdtempSync(join(tmpdir(), 'light-kit-models-'));
const read = (d, p) => readFileSync(join(d, p), 'utf8');

test('an empty models.json is seeded once and the user\'s table is never overwritten', () => {
  const d = tmp();
  install(d, CLIENT_NAMES);
  const cfg = JSON.parse(read(d, '.light-kit/models.json'));
  assert.deepEqual([cfg.easy, cfg.medium, cfg.hard], ['', '', '']);
  assert.deepEqual(Object.keys(cfg.claude), ['easy', 'medium', 'hard']);
  assert.deepEqual([cfg.claude.easy, cfg.claude.medium, cfg.claude.hard], ['sonnet', '', '']); // easy steps on a cheaper model; medium and hard keep the session's
  writeFileSync(join(d, '.light-kit/models.json'), JSON.stringify({ easy: 'small', medium: 'mid', hard: 'big' }));
  install(d, CLIENT_NAMES);
  assert.deepEqual(JSON.parse(read(d, '.light-kit/models.json')), { easy: 'small', medium: 'mid', hard: 'big' });
  assert.ok(existsSync(join(d, '.light-kit/templates/models.json')));
});

test('agents carry no model and no level, whatever the table says: routing happens per call', () => {
  const d = tmp();
  install(d, CLIENT_NAMES);
  writeFileSync(join(d, '.light-kit/models.json'), JSON.stringify({ easy: 'small', medium: 'mid', hard: 'big', claude: { hard: 'c-big' } }));
  install(d, CLIENT_NAMES);
  for (const f of ['.claude/agents/light-developer.md', '.claude/agents/light-architect.md', '.github/agents/light-reviewer.agent.md', '.cursor/rules/light-developer.mdc'])
    assert.doesNotMatch(read(d, f), /^(model|level):/m, f);
  for (const a of ['developer', 'architect', 'reviewer']) assert.doesNotMatch(read(d, `.codex/agents/light-${a}.toml`), /^(model|level) ?=/m, a);
  for (const a of loadKit().agents) assert.equal(a.meta.level, undefined, `${a.file} must not define a level`);
  assert.equal(install(d, CLIENT_NAMES).written.length, 0);
});

test('user level: the table lives in ~/.light-kit', () => {
  const h = tmp();
  install(h, ['claude'], { level: 'user' });
  assert.ok(existsSync(join(h, '.light-kit/models.json')));
  assert.doesNotMatch(read(h, '.claude/agents/light-reviewer.md'), /^model:/m);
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

test('the routing skill, plan template, tech-lead and orchestrator describe per-task routing', () => {
  const d = tmp();
  install(d, ['claude']);
  const skill = read(d, '.claude/skills/light-model-routing/SKILL.md');
  assert.match(skill, /\.light-kit\/models\.json/);
  assert.match(skill, /agents and workflow steps carry no tier/);
  assert.match(skill, /Rate dynamically, from the request/);
  assert.match(skill, /rate \*\*every step of the chosen workflow for this request\*\*/);
  assert.match(skill, /`## Routing` section in `10-understanding\.md`/);
  assert.match(skill, /A driving score of 2 points to hard, 1 to medium, all 0 to easy/);
  assert.match(skill, /Re-rate when facts change/);
  assert.match(skill, /You may lower a step rating you made yourself/);
  assert.match(skill, /model parameter of the subagent call/);
  assert.match(skill, /never lower one the tech-lead set/);
  assert.match(skill, /one tier higher/);
  assert.match(skill, /Never go down on a retry/);
    assert.match(skill, /main session/);
  assert.match(skill, /say so once/);
  assert.match(skill, /Empty tier: do not pass a model/);
  assert.match(read(d, '.light-kit/templates/40-plan.md'), /level: easy\|medium\|hard/);
  assert.match(read(d, '.claude/agents/light-tech-lead.md'), /`level`/);
  const orch = read(d, '.claude/agents/light-orchestrator.md');
  assert.match(orch, /same agent can run on a different model for each task/);
  assert.match(orch, /rate every step of the chosen workflow for this request/);
  assert.match(orch, /`light-model-routing` skill/);
  assert.match(read(d, '.claude/skills/light-init/SKILL.md'), /models\.json/);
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
  assert.deepEqual(agentSettings(models, 'claude'), { agents: { 'light-reviewer': { model: 'opus', effort: 'high' } }, rejected: [] });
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
