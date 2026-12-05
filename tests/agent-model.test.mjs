import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, existsSync, realpathSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { install } from '../tools/install.mjs';
import { loadKit, build } from '../tools/build.mjs';

// light-tester's model comes from the models.json `claude.agents` map, not from its kit source (request 064).
// See brainstorms/2026-12-05-agent-model-frontmatter.md for the spike this test repeats.
const AGENT = 'light-tester';
const tmp = () => realpathSync(mkdtempSync(join(tmpdir(), 'light-kit-agent-model-')));
const frontmatter = (text) => (text.match(/^---\n([\s\S]*?)\n---/) ?? [])[1] ?? '';

test('G1.6 the generated Claude Code light-tester carries model: "sonnet" when the config sets it', () => {
  const models = { claude: { agents: { [AGENT]: { model: 'sonnet' } } } };
  const out = build(loadKit(), ['claude'], { hooks: false, models }).find((f) => f.path === `.claude/agents/${AGENT}.md`);
  const lines = frontmatter(out.content).split('\n');
  assert.deepEqual(lines.map((l) => l.split(':')[0]), ['name', 'description', 'tools', 'model']);
  assert.ok(lines.includes('model: "sonnet"'), lines.join('\n'));
});

test('G3.1 a fresh install writes no config of its own yet gives light-tester model: "sonnet" from the seed', () => {
  const d = tmp();
  install(d, ['claude'], { hooks: false, home: tmp() });
  assert.match(frontmatter(readFileSync(join(d, `.claude/agents/${AGENT}.md`), 'utf8')), /^model: "sonnet"$/m);
});

// Live: spends a few thousand tokens and needs the `claude` CLI logged in. Agent files are read at
// session start, so the check runs in a fresh `claude -p` session inside a fresh install.
test('live: light-tester called with no model runs on a Sonnet model', {
  skip: process.env.LIGHT_KIT_LIVE !== '1' && 'set LIGHT_KIT_LIVE=1 to run against the claude CLI',
  timeout: 300_000,
}, () => {
  const d = tmp();
  install(d, ['claude'], { hooks: false });
  const prompt = `Call the Agent tool exactly once with subagent_type "${AGENT}", description "model check", `
    + 'prompt "Reply with the single word OK. Do not use any tool.", and do NOT pass a model parameter. Then reply DONE.';
  const out = JSON.parse(execFileSync('claude', ['-p', prompt, '--output-format', 'json'], { cwd: d, encoding: 'utf8', timeout: 280_000 }));
  assert.ok(out.session_id, 'claude -p returned no session_id');

  // The subagent record: ~/.claude/projects/<encoded cwd>/<session>/subagents/agent-*.meta.json
  const projects = join(homedir(), '.claude/projects');
  const dirs = readdirSync(projects).map((p) => join(projects, p, out.session_id, 'subagents')).filter(existsSync);
  const metas = dirs.flatMap((s) => readdirSync(s).filter((f) => f.endsWith('.meta.json')).map((f) => JSON.parse(readFileSync(join(s, f), 'utf8'))));
  const runs = metas.filter((m) => m.agentType === AGENT);
  assert.equal(runs.length, 1, `expected one ${AGENT} run, got: ${JSON.stringify(metas.map((m) => m.agentType))}`);
  assert.ok(!runs[0].launchedOnNamedModel, 'the call passed a model parameter; the check needs a call without one');
  assert.match(runs[0].model ?? '', /sonnet/, `${AGENT} ran on ${runs[0].model}`);
});
