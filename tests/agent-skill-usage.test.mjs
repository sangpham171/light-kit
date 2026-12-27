import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { install } from '../tools/install.mjs';
import { CLIENT_NAMES } from '../tools/build.mjs';

function project(config) {
  const dir = mkdtempSync(join(tmpdir(), 'light-kit-agent-usage-'));
  install(dir, CLIENT_NAMES);
  if (config) writeFileSync(join(dir, '.light-kit/hooks.config.json'), JSON.stringify(config));
  return dir;
}
const withSpec = (dir, name = '001-x', step = 'implement') => {
  mkdirSync(join(dir, 'specs', name), { recursive: true });
  writeFileSync(join(dir, 'specs', name, '10-understanding.md'), '# u');
  writeFileSync(join(dir, 'specs', name, 'status.md'), `---\nworkflow: direct\nstep: ${step}\nstate: in-progress\n---\n`);
};
const run = (dir, payload, client = 'claude', event = 'post-tool', env = undefined) => spawnSync('node', [join(dir, '.light-kit/hooks/run.mjs'), '--client', client, '--event', event], {
  cwd: dir, input: JSON.stringify({ cwd: dir, ...payload }), encoding: 'utf8', ...(env ? { env: { ...process.env, ...env } } : {}),
});
// A home with no skills, so a skill installed for the real user cannot make a project-level test pass.
const emptyHome = () => { const h = mkdtempSync(join(tmpdir(), 'light-kit-home-')); return { HOME: h, USERPROFILE: h }; };
// The kit is installed in `installDir`; the action (and the request) lives in `cwd`.
const runIn = (installDir, cwd, payload) => spawnSync('node', [join(installDir, '.light-kit/hooks/run.mjs'), '--client', 'claude', '--event', 'post-tool'], {
  cwd, input: JSON.stringify({ cwd, ...payload }), encoding: 'utf8',
});
const agentCall = (name, id, prompt = 'p') => ({ tool_name: 'Agent', tool_input: { subagent_type: name, description: 'd', prompt }, tool_use_id: id });
const skillCall = (name, id) => ({ tool_name: 'Skill', tool_input: { skill: name }, tool_use_id: id });
const writeCall = (file) => ({ tool_name: 'Write', tool_input: { file_path: file, content: 'x' } });
const stop = (dir) => spawnSync('node', [join(dir, '.light-kit/hooks/run.mjs'), '--client', 'claude', '--event', 'stop'], {
  cwd: dir, input: JSON.stringify({ cwd: dir }), encoding: 'utf8',
});
const artifact = (dir, request, file, agents) => {
  const runs = agents
    .map((a) => (typeof a === 'string' ? { agent: a } : a))
    .map(({ agent, mode }) => `  - agent: ${agent}\n${mode ? `    mode: ${mode}\n` : ''}    part: work\n    model: m\n    thinking: unknown\n    level: medium`)
    .join('\n');
  const path = join(dir, 'specs', request, file);
  writeFileSync(path, `---\nstep: ${file.slice(0, 2)}-${file.slice(3, -3)}\nruns:\n${runs}\nusage:\n  tokens: unknown\n  time: unknown\n---\n\n# Work\n`);
  return path;
};
const statsOf = (dir) => JSON.parse(readFileSync(join(dir, '.light-kit/agent-skill-usage.json'), 'utf8'));
const tableOf = (dir) => readFileSync(join(dir, '.light-kit/agent-skill-usage.md'), 'utf8');
const requestStatsOf = (dir, name) => JSON.parse(readFileSync(join(dir, 'specs', name, 'agent-skill-usage.json'), 'utf8'));
const requestTableOf = (dir, name) => readFileSync(join(dir, 'specs', name, 'agent-skill-usage.md'), 'utf8');

test('counts agent and skill calls of the active request in JSON and in the table', () => {
  const d = project(); withSpec(d);
  assert.equal(run(d, agentCall('light-developer', 'a1')).status, 0);
  run(d, skillCall('light-triage', 's1'));
  run(d, agentCall('light-developer', 'a2'));

  const stats = statsOf(d);
  assert.equal(stats.version, 1);
  assert.deepEqual(stats.requests['001-x'].agents, { 'light-developer': 2 });
  assert.deepEqual(stats.requests['001-x'].skills, { 'light-triage': 1 });
  assert.match(stats.requests['001-x'].first, /^\d{4}-\d\d-\d\dT/);

  const table = tableOf(d);
  assert.match(table, /^\| Request \| A: light-developer \| S: light-triage \|$/m);
  assert.match(table, /^\| 001-x \| 2 \| 1 \|$/m);
  assert.match(table, /^\| \*\*All requests\*\* \| 2 \| 1 \|$/m);

  // The request folder carries the same counts, limited to that request.
  const own = requestStatsOf(d, '001-x');
  assert.deepEqual(Object.keys(own.requests), ['001-x']);
  assert.deepEqual(own.requests['001-x'].agents, { 'light-developer': 2 });
  assert.deepEqual(own.requests['001-x'].skills, { 'light-triage': 1 });
  const ownTable = requestTableOf(d, '001-x');
  assert.match(ownTable, /^\| 001-x \| 2 \| 1 \|$/m);
  assert.match(ownTable, /^\| \*\*Total\*\* \| 2 \| 1 \|$/m);
  assert.doesNotMatch(ownTable, /All requests/);
});

test('each request folder keeps its own usage, untouched by another request', () => {
  const d = project(); withSpec(d, '001-x');
  run(d, agentCall('light-developer', 'a1'));
  writeFileSync(join(d, 'specs/001-x/status.md'), '---\nstep: conclude\nstate: done\n---\n');
  withSpec(d, '002-y');
  run(d, skillCall('light-triage', 's1'));

  const first = requestStatsOf(d, '001-x');
  assert.deepEqual(Object.keys(first.requests), ['001-x']);
  assert.deepEqual(first.requests['001-x'].agents, { 'light-developer': 1 });
  assert.deepEqual(first.requests['001-x'].skills, {});
  const second = requestStatsOf(d, '002-y');
  assert.deepEqual(Object.keys(second.requests), ['002-y']);
  assert.deepEqual(second.requests['002-y'].skills, { 'light-triage': 1 });
  assert.deepEqual(second.requests['002-y'].agents, {});
  assert.doesNotMatch(requestTableOf(d, '001-x'), /light-triage/);
  assert.doesNotMatch(requestTableOf(d, '002-y'), /light-developer/);
});

test('a corrupt per-request file is replaced by the aggregate view instead of failing', () => {
  const d = project(); withSpec(d);
  run(d, agentCall('light-reviewer', 'a1'));
  run(d, agentCall('light-reviewer', 'a2'));
  writeFileSync(join(d, 'specs/001-x/agent-skill-usage.json'), 'not json');
  const r = run(d, agentCall('light-developer', 'a3'));
  assert.equal(r.status, 0);
  assert.doesNotMatch(r.stderr, /agent-skill-usage errored/);
  assert.deepEqual(requestStatsOf(d, '001-x').requests['001-x'].agents, { 'light-reviewer': 2, 'light-developer': 1 });
});

test('a re-delivered event id is counted once', () => {
  const d = project(); withSpec(d);
  run(d, agentCall('light-developer', 'same'));
  run(d, agentCall('light-developer', 'same'));
  run(d, agentCall('light-developer', 'other'));
  assert.deepEqual(statsOf(d).requests['001-x'].agents, { 'light-developer': 2 });
});

test('a call made before a request exists is reported under "(no request)"', () => {
  const d = project();
  run(d, skillCall('light-triage', 's1'));
  assert.deepEqual(statsOf(d).requests['(no request)'].skills, { 'light-triage': 1 });
  assert.match(tableOf(d), /^\| \(no request\) \| 1 \|$/m);
  assert.equal(existsSync(join(d, 'specs', '(no request)')), false);
  assert.equal(existsSync(join(d, 'specs/agent-skill-usage.json')), false);
});

test('tool-name aliases and the input shape both identify a call', () => {
  const d = project(); withSpec(d);
  run(d, { tool_name: 'Task', tool_input: { subagent_type: 'light-reviewer' }, tool_use_id: 't1' });
  run(d, { toolName: 'runSubagent', toolArgs: { agent: 'light-tester' }, toolUseId: 't2' }, 'copilot');
  run(d, { tool_name: 'Review', tool_input: { skill: 'light-review-cycle' }, tool_use_id: 't3' }); // unknown tool, skill input
  run(d, { tool_name: 'Skill', tool_input: {}, tool_use_id: 't4' }); // no name to read
  const row = statsOf(d).requests['001-x'];
  assert.deepEqual(row.agents, { 'light-reviewer': 1, 'light-tester': 1 });
  assert.deepEqual(row.skills, { 'light-review-cycle': 1, unknown: 1 });
});

test('other tools write no statistics', () => {
  const d = project();
  run(d, { tool_name: 'Bash', tool_input: { command: 'ls' } });
  run(d, { tool_name: 'Read', tool_input: { file_path: 'a.txt' } });
  run(d, { tool_name: 'Write', tool_input: { file_path: 'a.txt', content: 'x' } });
  assert.equal(existsSync(join(d, '.light-kit/agent-skill-usage.json')), false);
  assert.equal(existsSync(join(d, '.light-kit/agent-skill-usage.md')), false);
});

test('a corrupt or unknown-version state restarts empty instead of failing', () => {
  for (const content of ['not json', '{"version":0,"requests":{}}']) {
    const d = project(); withSpec(d);
    writeFileSync(join(d, '.light-kit/agent-skill-usage.json'), content);
    const r = run(d, agentCall('light-developer', 'a1'));
    assert.equal(r.status, 0);
    assert.doesNotMatch(r.stderr, /agent-skill-usage errored/);
    assert.deepEqual(statsOf(d).requests['001-x'].agents, { 'light-developer': 1 });
  }
  // A malformed row is dropped; the readable rows survive.
  const d = project(); withSpec(d);
  writeFileSync(join(d, '.light-kit/agent-skill-usage.json'), '{"version":1,"requests":{"001-x":42,"002-y":{"agents":{"light-reviewer":3}}}}');
  const r = run(d, agentCall('light-developer', 'a1'));
  assert.equal(r.status, 0);
  assert.doesNotMatch(r.stderr, /agent-skill-usage errored/);
  const stats = statsOf(d);
  assert.deepEqual(stats.requests['001-x'].agents, { 'light-developer': 1 });
  assert.deepEqual(stats.requests['002-y'].agents, { 'light-reviewer': 3 });
});

test('a nested project keeps its usage in its own .light-kit and request folder', () => {
  const d = project();
  const proj = join(d, 'proj');
  mkdirSync(join(proj, '.light-kit'), { recursive: true });
  withSpec(proj);
  assert.equal(runIn(d, proj, agentCall('light-developer', 'a1')).status, 0);

  assert.deepEqual(JSON.parse(readFileSync(join(proj, '.light-kit/agent-skill-usage.json'), 'utf8')).requests['001-x'].agents, { 'light-developer': 1 });
  assert.equal(existsSync(join(d, '.light-kit/agent-skill-usage.json')), false);
  assert.deepEqual(requestStatsOf(proj, '001-x').requests['001-x'].agents, { 'light-developer': 1 });

  // No request in a second project: the aggregate is written there, but nothing under specs/.
  const other = join(d, 'other');
  mkdirSync(join(other, '.light-kit'), { recursive: true });
  assert.equal(runIn(d, other, skillCall('light-rules', 's1')).status, 0);
  assert.deepEqual(JSON.parse(readFileSync(join(other, '.light-kit/agent-skill-usage.json'), 'utf8')).requests['(no request)'].skills, { 'light-rules': 1 });
  assert.equal(existsSync(join(other, 'specs/agent-skill-usage.json')), false);
});

test('a user-level install in a project without .light-kit creates nothing', () => {
  const home = mkdtempSync(join(tmpdir(), 'light-kit-user-'));
  install(home, ['claude'], { level: 'user' });
  const proj = join(home, 'proj');
  mkdirSync(join(proj, '.git'), { recursive: true });
  withSpec(proj);
  spawnSync('node', [join(home, '.light-kit/hooks/run.mjs'), '--client', 'claude', '--event', 'post-tool'], {
    cwd: proj, input: JSON.stringify({ cwd: proj, ...agentCall('light-developer', 'a1') }), encoding: 'utf8',
  });
  assert.equal(existsSync(join(proj, '.light-kit')), false);
});

test('the hook can be switched off', () => {
  const d = project({ hooks: { 'agent-skill-usage': 'off' } }); withSpec(d);
  run(d, agentCall('light-developer', 'a1'));
  assert.equal(existsSync(join(d, '.light-kit/agent-skill-usage.json')), false);
  assert.equal(existsSync(join(d, 'specs/001-x/agent-skill-usage.json')), false);
});

test('the table keeps a column for every used name and shows a zero where a request has none', () => {
  const d = project(); withSpec(d, '001-x');
  run(d, agentCall('light-reviewer', 'a1'));
  run(d, skillCall('light-review', 's1'));
  writeFileSync(join(d, 'specs/001-x/status.md'), '---\nstep: conclude\nstate: done\n---\n');
  withSpec(d, '002-y');
  run(d, skillCall('light-triage', 's2'));

  const table = tableOf(d);
  assert.match(table, /^\| Request \| A: light-reviewer \| S: light-review \| S: light-triage \|$/m);
  assert.match(table, /^\| 001-x \| 1 \| 1 \| 0 \|$/m);
  assert.match(table, /^\| 002-y \| 0 \| 0 \| 1 \|$/m);
  assert.match(table, /^\| \*\*All requests\*\* \| 1 \| 1 \| 1 \|$/m);
});

test('the last table row totals every request', () => {
  const d = project(); withSpec(d, '001-x');
  run(d, agentCall('light-developer', 'a1'));
  writeFileSync(join(d, 'specs/001-x/status.md'), '---\nstep: conclude\nstate: done\n---\n');
  withSpec(d, '002-y');
  run(d, agentCall('light-developer', 'a2'));
  run(d, skillCall('light-review', 's1'));

  const table = tableOf(d);
  assert.match(table, /^\| 001-x \| 1 \| 0 \|$/m);
  assert.match(table, /^\| 002-y \| 1 \| 1 \|$/m);
  assert.match(table, /^\| \*\*All requests\*\* \| 2 \| 1 \|$/m);
});

test('an install ships the record command and tells the agent to use it', () => {
  const d = project();
  assert.ok(existsSync(join(d, '.light-kit/hooks/record-usage.mjs')));
  const instructions = readFileSync(join(d, 'CLAUDE.md'), 'utf8');
  assert.match(instructions, /hooks\/record-usage\.mjs <agent\|skill> <name>/);
  assert.match(instructions, /do not run it for a use the hook already derived/);
  // the installed copy runs as installed: generation must not break its first line
  const call = spawnSync('node', [join(d, '.light-kit/hooks/record-usage.mjs'), 'skill', 'light-rules'], { cwd: d, encoding: 'utf8' });
  assert.equal(call.status, 0, call.stderr);
  assert.deepEqual(statsOf(d).requests['(no request)'].skills, { 'light-rules': 1 });
});

test('the generated Claude hooks watch the agent and skill tools', () => {
  const d = project();
  const settings = JSON.parse(readFileSync(join(d, '.claude/settings.json'), 'utf8'));
  const post = settings.hooks.PostToolUse.flatMap((entry) => (entry.matcher ? entry.matcher.split('|') : []));
  for (const tool of ['Task', 'Agent', 'Skill']) assert.ok(post.includes(tool), tool);
});

test('a header credit no call confirms is counted as unconfirmed, never as an agent run', () => {
  const d = project(); withSpec(d);
  const file = artifact(d, '001-x', '50-implementation.md', ['light-developer']);
  const r = run(d, writeCall(file));
  assert.equal(r.status, 0);
  for (const row of [statsOf(d).requests['001-x'], requestStatsOf(d, '001-x').requests['001-x']]) {
    assert.deepEqual(row.agents, {});
    assert.deepEqual(row.unconfirmed, { 'light-developer': 1 });
    assert.equal(row.session, undefined);
  }
  assert.match(requestTableOf(d, '001-x'), /^\| Request \| \?: light-developer \|$/m);
});

test('a header run already counted by an Agent call is not counted twice', () => {
  const d = project(); withSpec(d);
  run(d, agentCall('light-developer', 'a1'));
  const file = artifact(d, '001-x', '50-implementation.md', ['light-developer']);
  run(d, writeCall(file));
  assert.equal(statsOf(d).requests['001-x'].agents['light-developer'], 1);
});

test('a manual record and the matching header count once', () => {
  const d = project(); withSpec(d);
  spawnSync('node', [join(d, '.light-kit/hooks/record-usage.mjs'), 'agent', 'light-developer', '--request', '001-x'], { cwd: d });
  const file = artifact(d, '001-x', '50-implementation.md', ['light-developer']);
  run(d, writeCall(file));
  assert.equal(statsOf(d).requests['001-x'].agents['light-developer'], 1);
});

test('one count per header run, including repeated agents', () => {
  const d = project(); withSpec(d);
  const file = artifact(d, '001-x', '50-implementation.md', ['light-developer', 'light-developer']);
  run(d, writeCall(file));
  assert.equal(statsOf(d).requests['001-x'].unconfirmed['light-developer'], 2);
  // One observed call confirms one of the two.
  run(d, agentCall('light-developer', 'a1'));
  assert.deepEqual(statsOf(d).requests['001-x'].agents, { 'light-developer': 1 });
  assert.deepEqual(statsOf(d).requests['001-x'].unconfirmed, { 'light-developer': 1 });
});

test('a call is attributed to the request its prompt names, not the most recently touched one', () => {
  const d = project(); withSpec(d, '001-x'); withSpec(d, '002-y');
  const later = new Date(Date.now() + 5000);
  utimesSync(join(d, 'specs/001-x'), later, later); // the old fallback would pick 001-x
  run(d, agentCall('light-reviewer', 'r1', 'Review request specs/002-y (standard workflow).'));
  const stats = statsOf(d);
  assert.deepEqual(stats.requests['002-y'].agents, { 'light-reviewer': 1 });
  assert.equal(stats.requests['001-x'], undefined);
});

test('reading an installed skill file counts as a skill use', () => {
  const d = project(); withSpec(d);
  const file = join(d, '.claude/skills/light-commit/SKILL.md');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, '# skill\n');
  run(d, { tool_name: 'Read', tool_input: { file_path: file }, tool_use_id: 'read-1' });
  assert.deepEqual(statsOf(d).requests['001-x'].skills, { 'light-commit': 1 });
});

test('the kit source layout is not an installed skill file', () => {
  const d = project(); withSpec(d);
  const file = join(d, 'kit/skills/light-commit/SKILL.md');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, '# source\n');
  run(d, { tool_name: 'Read', tool_input: { file_path: file }, tool_use_id: 'read-2' });
  assert.equal(existsSync(join(d, '.light-kit/agent-skill-usage.json')), false);
});

test('an artifact with no runs header writes no statistics', () => {
  const d = project(); withSpec(d);
  const file = join(d, 'specs/001-x/50-implementation.md');
  writeFileSync(file, '---\nstep: 50-implementation\n---\n\n# Work\n');
  run(d, writeCall(file));
  assert.equal(existsSync(join(d, '.light-kit/agent-skill-usage.json')), false);
});

test('stop reconciles tracked and active requests but does not invent history for finished ones', () => {
  const d = project();
  withSpec(d, '002-tracked');
  run(d, agentCall('light-reviewer', 'r1'));
  artifact(d, '002-tracked', '50-implementation.md', ['light-developer']);
  writeFileSync(join(d, 'specs/002-tracked/status.md'), '---\nstep: conclude\nstate: done\n---\n');

  withSpec(d, '001-active');
  artifact(d, '001-active', '30-design.md', ['light-architect']);

  withSpec(d, '003-done');
  artifact(d, '003-done', '50-implementation.md', ['light-tester']);
  writeFileSync(join(d, 'specs/003-done/status.md'), '---\nstep: conclude\nstate: done\n---\n');

  assert.equal(stop(d).status, 0);
  const stats = statsOf(d);
  assert.deepEqual(stats.requests['002-tracked'].agents, { 'light-reviewer': 1 });
  assert.deepEqual(stats.requests['002-tracked'].unconfirmed, { 'light-developer': 1 });
  assert.deepEqual(stats.requests['001-active'].unconfirmed, { 'light-architect': 1 });
  assert.equal(stats.requests['003-done'], undefined);
  assert.deepEqual(requestStatsOf(d, '002-tracked').requests['002-tracked'].unconfirmed, { 'light-developer': 1 });
  assert.deepEqual(requestStatsOf(d, '001-active').requests['001-active'].unconfirmed, { 'light-architect': 1 });
});

test('the stop reconciliation is switched off with the rest of the hook', () => {
  const d = project({ hooks: { 'agent-skill-usage': 'off' } }); withSpec(d);
  artifact(d, '001-x', '50-implementation.md', ['light-developer']);
  stop(d);
  assert.equal(existsSync(join(d, '.light-kit/agent-skill-usage.json')), false);
});

test('stop reconciles a nested project on its own stats file', () => {
  const d = project();
  const proj = join(d, 'proj');
  mkdirSync(join(proj, '.light-kit'), { recursive: true });
  withSpec(proj, '001-x');
  artifact(proj, '001-x', '30-design.md', ['light-architect']);

  assert.equal(stop(d).status, 0);
  assert.deepEqual(JSON.parse(readFileSync(join(proj, '.light-kit/agent-skill-usage.json'), 'utf8')).requests['001-x'].unconfirmed, { 'light-architect': 1 });
  assert.equal(existsSync(join(d, '.light-kit/agent-skill-usage.json')), false);
  assert.equal(existsSync(join(proj, 'specs/001-x/agent-skill-usage.json')), true);
});

test('stop leaves an untracked folder with no status file alone', () => {
  const d = project();
  mkdirSync(join(d, 'specs/001-leftover'), { recursive: true });
  writeFileSync(join(d, 'specs/001-leftover/10-understanding.md'), '# u');
  artifact(d, '001-leftover', '50-implementation.md', ['light-developer']);

  assert.equal(stop(d).status, 0);
  assert.equal(existsSync(join(d, '.light-kit/agent-skill-usage.json')), false);
});

test('stop reconciles a tracked request even when its understanding file is gone', () => {
  const d = project(); withSpec(d);
  run(d, agentCall('light-reviewer', 'r1'));
  artifact(d, '001-x', '50-implementation.md', ['light-developer']);
  rmSync(join(d, 'specs/001-x/10-understanding.md'));

  assert.equal(stop(d).status, 0);
  assert.deepEqual(statsOf(d).requests['001-x'].unconfirmed, { 'light-developer': 1 });
});

test('the most frequently named request wins when a prompt names two', () => {
  const d = project(); withSpec(d, '001-x'); withSpec(d, '002-y');
  const later = new Date(Date.now() + 5000);
  utimesSync(join(d, 'specs/001-x'), later, later); // the old fallback would pick 001-x

  run(d, agentCall('light-reviewer', 'r1', 'Read specs/001-x for context, then review specs/002-y. Re-check specs/002-y.'));
  const stats = statsOf(d);
  assert.deepEqual(stats.requests['002-y'].agents, { 'light-reviewer': 1 });
  assert.equal(stats.requests['001-x'], undefined);
});

test('a done request named in a prompt does not capture the call', () => {
  const d = project(); withSpec(d, '001-x'); withSpec(d, '002-done');
  writeFileSync(join(d, 'specs/002-done/status.md'), '---\nstep: conclude\nstate: done\n---\n');

  run(d, agentCall('light-reviewer', 'r1', 'Review request specs/002-done.'));
  assert.deepEqual(statsOf(d).requests['001-x'].agents, { 'light-reviewer': 1 });
  assert.equal(statsOf(d).requests['002-done'], undefined);
});

test('the project that contains the working folder wins a shared slug', () => {
  const d = project();
  withSpec(d, '001-x');
  const proj = join(d, 'proj');
  mkdirSync(join(proj, '.light-kit'), { recursive: true });
  withSpec(proj, '001-x');

  run(d, agentCall('light-reviewer', 'r1', 'Review request specs/001-x.'));
  assert.deepEqual(statsOf(d).requests['001-x'].agents, { 'light-reviewer': 1 });
  assert.equal(existsSync(join(proj, '.light-kit/agent-skill-usage.json')), false);
});


// Request 062: a user-typed command runs a skill without any tool call.
const prompt = (dir, text, env = emptyHome()) => run(dir, { prompt: text, session_id: 's1' }, 'claude', 'prompt', env);
const skillsOf = (dir, request = '001-x') => (existsSync(join(dir, '.light-kit/agent-skill-usage.json')) ? statsOf(dir).requests[request]?.skills : undefined);

test('a prompt that runs a /light-<skill> command counts that skill', () => {
  const d = project(); withSpec(d);
  const res = prompt(d, '/light-plan 001-x');
  assert.equal(res.stdout, '');
  assert.deepEqual(skillsOf(d), { 'light-plan': 1 });
});

test('a client that sends the expanded command tag counts the skill', () => {
  const d = project(); withSpec(d);
  prompt(d, '<command-message>light-review</command-message>\n<command-name>/light-review</command-name>\n<command-args></command-args>');
  assert.deepEqual(skillsOf(d), { 'light-review': 1 });
});

test('a command mentioned inside a sentence is not a run', () => {
  const d = project(); withSpec(d);
  prompt(d, 'please explain what /light-plan does');
  assert.equal(skillsOf(d), undefined);
  prompt(d, '/light-plan');
  assert.deepEqual(skillsOf(d), { 'light-plan': 1 });
});

test('a command that names no installed skill counts nothing', () => {
  const d = project(); withSpec(d);
  prompt(d, '/light-not-a-skill-062 now');
  assert.equal(skillsOf(d), undefined);
  prompt(d, '/light-status');
  assert.deepEqual(skillsOf(d), { 'light-status': 1 });
});

test('a command that names an active request is counted under it', () => {
  const d = project(); withSpec(d, '001-x'); withSpec(d, '002-y');
  prompt(d, '/light-implement specs/002-y');
  assert.deepEqual(skillsOf(d, '002-y'), { 'light-implement': 1 });
  assert.equal(skillsOf(d, '001-x'), undefined);
});

test('a prompt the secret check blocks is not counted', () => {
  const d = project(); withSpec(d);
  const res = prompt(d, '/light-plan with key\n-----BEGIN RSA ' + 'PRIVATE KEY-----\nabc');
  assert.notEqual(res.status, 0);
  assert.equal(skillsOf(d), undefined);
  const off = project({ hooks: { 'redact-prompt-secrets': 'off' } }); withSpec(off);
  prompt(off, '/light-plan with key\n-----BEGIN RSA ' + 'PRIVATE KEY-----\nabc');
  assert.deepEqual(skillsOf(off), { 'light-plan': 1 });
});

test('a command run before any request is counted under (no request)', () => {
  const d = project();
  prompt(d, '/light-request add a page');
  assert.deepEqual(statsOf(d).requests['(no request)'].skills, { 'light-request': 1 });
});


// Request 062: a skill file read through the shell is a skill use like a Read of it.
const shell = (dir, command, id, env = emptyHome()) => run(dir, { tool_name: 'Bash', tool_input: { command }, tool_use_id: id }, 'claude', 'post-tool', env);

test('a shell command that reads an installed skill file counts the skill', () => {
  const d = project(); withSpec(d);
  shell(d, `sed -n 1,80p ${join(d, '.claude/skills/light-triage/SKILL.md')} 2>/dev/null || find . -name SKILL.md`, 'b1');
  shell(d, 'cd /tmp && cat ~/.claude/skills/light-rules/SKILL.md | head -40', 'b2', { HOME: d, USERPROFILE: d });
  assert.deepEqual(skillsOf(d), { 'light-triage': 1, 'light-rules': 1 });
});

test('a shell read of the kit source is not a skill use', () => {
  const d = project(); withSpec(d);
  shell(d, 'sed -n 1,60p kit/skills/light-triage/SKILL.md', 'b1');
  assert.equal(skillsOf(d), undefined);
});

test('a shell command that writes a skill file is not a read', () => {
  const d = project(); withSpec(d);
  const file = join(d, '.claude/skills/light-commit/SKILL.md');
  shell(d, `echo x > ${file}`, 'b1');
  shell(d, `sed -i '' s/a/b/ ${file}`, 'b2');
  shell(d, `cat notes.md > ${file}`, 'b3');
  shell(d, `cp ${file} /tmp/copy.md`, 'b4');
  assert.equal(skillsOf(d), undefined);
  shell(d, `cat ${file}`, 'b5');
  assert.deepEqual(skillsOf(d), { 'light-commit': 1 });
});

test('one shell command counts each skill it reads once', () => {
  const d = project(); withSpec(d);
  shell(d, 'cat .claude/skills/light-plan/SKILL.md .github/skills/light-review/SKILL.md; head .claude/skills/light-plan/SKILL.md', 'b1');
  assert.deepEqual(skillsOf(d), { 'light-plan': 1, 'light-review': 1 });
  shell(d, 'cat .claude/skills/light-plan/SKILL.md .github/skills/light-review/SKILL.md', 'b1');
  assert.deepEqual(skillsOf(d), { 'light-plan': 1, 'light-review': 1 });
});


// Request 062: the same channel list in every carrier (R-012), and the table says how command skills count.
const S1 = 'a read of an installed `light-*` `SKILL.md` by a read tool or a shell command, and a prompt that runs a `/light-<skill>` command';
const S2 = 'A command skill counts when it is run; a workflow step that does the same work counts under its agent.';

test('both usage tables say how a command skill counts', () => {
  const d = project(); withSpec(d);
  run(d, skillCall('light-commit', 'k1'));
  assert.ok(readFileSync(join(d, '.light-kit/agent-skill-usage.md'), 'utf8').includes(S2));
  assert.ok(readFileSync(join(d, 'specs/001-x/agent-skill-usage.md'), 'utf8').includes(S2));
});

test('every carrier lists the same skill-use channels', () => {
  const repo = join(dirname(new URL(import.meta.url).pathname), '..');
  for (const f of ['kit/hooks/README.md', 'kit/instructions/core.md', 'docs/safety-hooks.md']) {
    assert.ok(readFileSync(join(repo, f), 'utf8').includes(S1), f);
  }
  const d = project();
  for (const f of ['CLAUDE.md', 'AGENTS.md', '.github/copilot-instructions.md', '.cursor/rules/light-kit-core.mdc', '.light-kit/hooks/README.md']) {
    assert.ok(readFileSync(join(d, f), 'utf8').includes(S1), f);
  }
});


// Review round 1 of 062.
test('a skill installed only for the user counts, a skill installed nowhere does not', () => {
  const d = project(); withSpec(d);
  const home = emptyHome();
  const file = join(home.HOME, '.claude/skills/light-user-only-062/SKILL.md');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, '# skill\n');
  prompt(d, '/light-user-only-062', emptyHome());
  assert.equal(skillsOf(d), undefined);
  prompt(d, '/light-user-only-062', home);
  shell(d, 'cat ~/.claude/skills/light-user-only-062/SKILL.md', 'u1', home);
  shell(d, 'cat .claude/skills/light-nope-062/SKILL.md', 'u2', home);
  assert.deepEqual(skillsOf(d), { 'light-user-only-062': 2 });
});

test('a prompt the secret check only warns about is still counted', () => {
  const d = project({ hooks: { 'redact-prompt-secrets': 'warn' } }); withSpec(d);
  const res = prompt(d, '/light-plan with key\n-----BEGIN RSA ' + 'PRIVATE KEY-----\nabc');
  assert.equal(res.status, 0);
  assert.deepEqual(skillsOf(d), { 'light-plan': 1 });
});

test('punctuation glued to the command name is not that command', () => {
  const d = project(); withSpec(d);
  prompt(d, '/light-plan.');
  prompt(d, '/light-plan, then');
  assert.equal(skillsOf(d), undefined);
});

test('a command tag pasted inside a longer prompt is not a run', () => {
  const d = project(); withSpec(d);
  prompt(d, 'look at this log: <command-name>/light-plan</command-name>');
  assert.equal(skillsOf(d), undefined);
});

test('a search, a backup copy and an in-place edit of a skill file are not reads', () => {
  const d = project(); withSpec(d);
  shell(d, 'grep -n phrase .claude/skills/light-plan/SKILL.md', 'g1');
  shell(d, 'rg phrase .claude/skills/light-plan/SKILL.md', 'g2');
  shell(d, 'cat .claude/skills/light-plan/SKILL.md.orig', 'g3');
  shell(d, 'sed --in-place=.bak s/a/b/ .claude/skills/light-plan/SKILL.md', 'g4');
  assert.equal(skillsOf(d), undefined);
});


// Request 065: a slash-command fork leaves no Agent call, only a subagents/*.meta.json without toolUseId.
const FORK_META = { agentType: 'light-brainstormer', isBuiltIn: false, requestShape: 'foreground', requestNonInteractive: true, model: 'm' };
const session = (dir) => {
  const base = mkdtempSync(join(tmpdir(), 'light-kit-session-'));
  const transcript = join(base, 'sess.jsonl');
  writeFileSync(transcript, '');
  mkdirSync(join(base, 'sess', 'subagents'), { recursive: true });
  return { transcript, subagents: join(base, 'sess', 'subagents') };
};
const fork = (s, id, meta = FORK_META, prompt = 'Base directory for this skill: x\n\nBrainstorm.') => {
  writeFileSync(join(s.subagents, `agent-${id}.meta.json`), typeof meta === 'string' ? meta : JSON.stringify(meta));
  writeFileSync(join(s.subagents, `agent-${id}.jsonl`), `${JSON.stringify({ type: 'user', isSidechain: true, agentId: id, message: { role: 'user', content: prompt } })}\n`);
};
const stopWith = (dir, payload, client = 'claude') => run(dir, payload, client, 'stop');
// The first scan records the baseline (`forksSince`); forks written after it count.
const begin = (dir, s) => stopWith(dir, { transcript_path: s.transcript });
const agentsOf = (dir, name) => statsOf(dir).requests[name]?.agents ?? {};

test('a slash-command fork counts its agent once, in the working request and its copy', () => {
  const d = project(); withSpec(d);
  const s = session(d); begin(d, s); fork(s, 'f1');
  const res = stopWith(d, { transcript_path: s.transcript });
  assert.equal(res.status, 0);
  assert.equal(res.stderr, '');
  assert.deepEqual(agentsOf(d, '001-x'), { 'light-brainstormer': 1 });
  assert.deepEqual(requestStatsOf(d, '001-x').requests['001-x'].agents, { 'light-brainstormer': 1 });
});

test('an Agent-tool spawn beside a fork is not counted again', () => {
  const d = project(); withSpec(d);
  const s = session(d); begin(d, s); fork(s, 'f1');
  fork(s, 'spawn1', { ...FORK_META, toolUseId: 'toolu_1', description: 'd' });
  stopWith(d, { transcript_path: s.transcript });
  assert.deepEqual(agentsOf(d, '001-x'), { 'light-brainstormer': 1 });
});

test('a fork is counted once across stops, even after the shared recent-call list has turned over', () => {
  const d = project(); withSpec(d);
  const s = session(d); begin(d, s); fork(s, 'f1');
  stopWith(d, { transcript_path: s.transcript });
  stopWith(d, { transcript_path: s.transcript });
  assert.deepEqual(agentsOf(d, '001-x'), { 'light-brainstormer': 1 });
  // 250 later calls push every older id out of `recent` (bounded to 200); written directly to keep the test fast.
  const file = join(d, '.light-kit/agent-skill-usage.json');
  const stats = statsOf(d);
  stats.recent = Array.from({ length: 250 }, (_, i) => `later-${i}`);
  writeFileSync(file, JSON.stringify(stats));
  stopWith(d, { transcript_path: s.transcript });
  assert.deepEqual(agentsOf(d, '001-x'), { 'light-brainstormer': 1 });
});

test('a fork whose prompt names another active request is counted there', () => {
  const d = project(); withSpec(d, '001-x', 'implement'); withSpec(d, '002-y', 'plan');
  const s = session(d); begin(d, s); fork(s, 'f1', FORK_META, 'Brainstorm for specs/002-y please.');
  stopWith(d, { transcript_path: s.transcript });
  assert.deepEqual(agentsOf(d, '002-y'), { 'light-brainstormer': 1 });
  assert.deepEqual(agentsOf(d, '001-x'), {});
});

test('invalid fork records and transcript paths count nothing and stay silent', () => {
  const d = project(); withSpec(d);
  const s = session(d);
  for (const transcript_path of [join(s.subagents, '..', '..', 'missing.jsonl'), 'sess.jsonl', s.transcript.replace(/\.jsonl$/, '.txt'), 42]) {
    const res = stopWith(d, { transcript_path });
    assert.equal(res.status, 0, String(transcript_path));
    assert.equal(res.stderr, '', String(transcript_path));
  }
  assert.equal(existsSync(join(d, '.light-kit/agent-skill-usage.json')), false);
  begin(d, s);
  fork(s, 'f1');
  fork(s, 'bad1', '{not json');
  fork(s, 'bad2', { ...FORK_META, agentType: undefined });
  fork(s, 'bad3', { ...FORK_META, agentType: 42 });
  fork(s, 'bad4', { ...FORK_META, agentType: '__proto__' });
  fork(s, 'bad5', { ...FORK_META, agentType: 'light-x\n| injected' });
  writeFileSync(join(s.subagents, 'agent-bad.6.meta.json'), JSON.stringify({ ...FORK_META, agentType: 'light-wrong-name' }));
  writeFileSync(join(s.subagents, 'other.meta.json'), JSON.stringify({ ...FORK_META, agentType: 'light-wrong-name' }));
  // Control: the valid fork beside the bad ones is counted, so "nothing counted" above could fail.
  const res = stopWith(d, { transcript_path: s.transcript });
  assert.equal(res.status, 0);
  assert.equal(res.stderr, '');
  assert.deepEqual(agentsOf(d, '001-x'), { 'light-brainstormer': 1 });
  assert.equal(Object.getPrototypeOf(statsOf(d).requests['001-x'].agents), Object.prototype);
});

test('a header written in the same turn as the fork does not count it twice', () => {
  const d = project(); withSpec(d);
  const s = session(d); begin(d, s); fork(s, 'f1');
  const path = artifact(d, '001-x', '20-discovery.md', ['light-brainstormer']);
  run(d, { ...writeCall(path), transcript_path: s.transcript });
  // The fork itself was counted (not only the header), before the header was reconciled.
  assert.deepEqual(statsOf(d).forks, ['f1']);
  stopWith(d, { transcript_path: s.transcript });
  assert.deepEqual(agentsOf(d, '001-x'), { 'light-brainstormer': 1 });
});

test('fork records are read for Claude only', () => {
  const d = project(); withSpec(d);
  const s = session(d); begin(d, s); fork(s, 'f1');
  stopWith(d, { transcript_path: s.transcript }, 'codex');
  assert.deepEqual(agentsOf(d, '001-x'), {});
  stopWith(d, { transcript_path: s.transcript });
  assert.deepEqual(agentsOf(d, '001-x'), { 'light-brainstormer': 1 });
});

test('a switched-off hook counts no fork', () => {
  const d = project({ hooks: { 'agent-skill-usage': 'off' } }); withSpec(d);
  const s = session(d); begin(d, s); fork(s, 'f1');
  stopWith(d, { transcript_path: s.transcript });
  assert.equal(existsSync(join(d, '.light-kit/agent-skill-usage.json')), false);
});

// F-1.2 (R-006): a fork that ran before the first scan, such as one before a reinstall, is not counted.
test('the first scan records forksSince and does not count a fork that ran before it', () => {
  const d = project(); withSpec(d);
  const s = session(d); fork(s, 'old1');
  const before = Date.now();
  stopWith(d, { transcript_path: s.transcript });
  const since = Date.parse(statsOf(d).forksSince);
  assert.ok(since >= before - 1000 && since <= Date.now(), statsOf(d).forksSince);
  assert.deepEqual(agentsOf(d, '001-x'), {});
  // Control: a fork after the baseline is counted.
  fork(s, 'new1');
  stopWith(d, { transcript_path: s.transcript });
  assert.deepEqual(agentsOf(d, '001-x'), { 'light-brainstormer': 1 });
});

test('a fork record older than forksSince is not counted, even when first seen after it', () => {
  const d = project(); withSpec(d);
  const s = session(d); begin(d, s);
  fork(s, 'old1');
  const old = new Date('2020-01-01T00:00:00Z');
  utimesSync(join(s.subagents, 'agent-old1.meta.json'), old, old);
  fork(s, 'new1');
  stopWith(d, { transcript_path: s.transcript });
  assert.deepEqual(agentsOf(d, '001-x'), { 'light-brainstormer': 1 });
  assert.deepEqual(statsOf(d).forks, ['new1']);
});

// F-1.3: a fork counted in one workspace project's stats is not counted again in another's.
test('a fork id already in any project stats is not counted again', () => {
  const d = project(); withSpec(d);
  mkdirSync(join(d, 'api/.light-kit'), { recursive: true });
  writeFileSync(join(d, 'api/.light-kit/agent-skill-usage.json'), JSON.stringify({ version: 1, recent: [], forks: ['f1'], forksSince: '2020-01-01T00:00:00.000Z', requests: {} }));
  const s = session(d); begin(d, s);
  fork(s, 'f1'); fork(s, 'f2');
  stopWith(d, { transcript_path: s.transcript });
  assert.deepEqual(agentsOf(d, '001-x'), { 'light-brainstormer': 1 });
  assert.deepEqual(statsOf(d).forks, ['f2']);
});

// F-1.5: a meta record that is not a regular file, or is larger than 64 KB, is not read.
test('an oversize or symlinked fork record is skipped', () => {
  const d = project(); withSpec(d);
  const s = session(d); begin(d, s);
  fork(s, 'big1', { ...FORK_META, pad: 'x'.repeat(70 * 1024) });
  const target = join(s.subagents, '..', 'elsewhere.json');
  writeFileSync(target, JSON.stringify(FORK_META));
  symlinkSync(target, join(s.subagents, 'agent-link1.meta.json'));
  fork(s, 'f1');
  stopWith(d, { transcript_path: s.transcript });
  assert.deepEqual(statsOf(d).forks, ['f1']);
  assert.deepEqual(agentsOf(d, '001-x'), { 'light-brainstormer': 1 });
});

test('a symlinked fork transcript is not read, so its prompt names no request', () => {
  const d = project(); withSpec(d, '001-x', 'implement'); withSpec(d, '002-y', 'plan');
  const s = session(d); begin(d, s);
  fork(s, 'f1');
  const target = join(s.subagents, '..', 'elsewhere.jsonl');
  writeFileSync(target, `${JSON.stringify({ type: 'user', message: { role: 'user', content: 'Brainstorm for specs/002-y please.' } })}\n`);
  rmSync(join(s.subagents, 'agent-f1.jsonl'));
  symlinkSync(target, join(s.subagents, 'agent-f1.jsonl'));
  stopWith(d, { transcript_path: s.transcript });
  assert.deepEqual(agentsOf(d, '002-y'), {});
  assert.deepEqual(agentsOf(d, '001-x'), { 'light-brainstormer': 1 });
});

// Request 068: a role the session did itself is not a subagent run.
test('a role done in the session is counted under session, apart from agent runs and unconfirmed credits', () => {
  const d = project(); withSpec(d);
  run(d, agentCall('light-reviewer', 'r1'));
  const file = artifact(d, '001-x', '50-implementation.md', [
    { agent: 'light-developer', mode: 'session' }, { agent: 'light-developer', mode: 'session' },
    { agent: 'light-reviewer', mode: 'subagent' }, { agent: 'light-tester', mode: 'subagent' },
  ]);
  run(d, writeCall(file));
  const row = statsOf(d).requests['001-x'];
  assert.deepEqual(row.agents, { 'light-reviewer': 1 });
  assert.deepEqual(row.session, { 'light-developer': 2 });
  assert.deepEqual(row.unconfirmed, { 'light-tester': 1 });
  assert.match(tableOf(d), /^\| Request \| A: light-reviewer \| R: light-developer \| \?: light-tester \|$/m);
  assert.match(tableOf(d), /^\| 001-x \| 1 \| 2 \| 1 \|$/m);
  assert.match(tableOf(d), /^\| \*\*All requests\*\* \| 1 \| 2 \| 1 \|$/m);
});

test('session and unconfirmed follow the headers: a mode filled later moves the credit', () => {
  const d = project(); withSpec(d);
  run(d, writeCall(artifact(d, '001-x', '40-plan.md', ['light-tech-lead'])));
  assert.deepEqual(statsOf(d).requests['001-x'].unconfirmed, { 'light-tech-lead': 1 });
  run(d, writeCall(artifact(d, '001-x', '40-plan.md', [{ agent: 'light-tech-lead', mode: 'session' }])));
  const row = statsOf(d).requests['001-x'];
  assert.deepEqual(row.session, { 'light-tech-lead': 1 });
  assert.equal(row.unconfirmed, undefined);
});

test('a header agent named like an object prototype key counts nothing', () => {
  const d = project(); withSpec(d);
  run(d, writeCall(artifact(d, '001-x', '40-plan.md', ['__proto__', 'constructor', { agent: 'prototype', mode: 'session' }, 'light-tech-lead'])));
  const row = statsOf(d).requests['001-x'];
  assert.deepEqual(Object.keys(row.unconfirmed), ['light-tech-lead']); // control: the valid one is counted
  assert.equal(row.session, undefined);
});

test('a header agent named like an inherited object method is counted as a number (review F-1.5)', () => {
  const d = project(); withSpec(d);
  run(d, writeCall(artifact(d, '001-x', '40-plan.md', ['toString', { agent: 'valueOf', mode: 'session' }])));
  const row = statsOf(d).requests['001-x'];
  assert.deepEqual(row.unconfirmed, { toString: 1 });
  assert.deepEqual(row.session, { valueOf: 1 });
});

const OLD_COUNTS = /Before \d{4}-\d\d-\d\d an `A:` count also included roles an artifact credited without a run\./;
test('a stats file from before session counting says its older agent counts include header credits; a new one does not', () => {
  const old = project(); withSpec(old);
  const first = '2026-01-01T00:00:00.000Z';
  writeFileSync(join(old, '.light-kit/agent-skill-usage.json'), JSON.stringify({ version: 1, recent: [], requests: { '001-x': { first, last: first, agents: { 'light-developer': 3 }, skills: {} } } }));
  run(old, skillCall('light-triage', 's1'));
  assert.match(tableOf(old), OLD_COUNTS);
  assert.match(requestTableOf(old, '001-x'), OLD_COUNTS);
  const until = statsOf(old).headerCountsUntil;
  run(old, skillCall('light-triage', 's2'));
  assert.equal(statsOf(old).headerCountsUntil, until); // set once
  assert.deepEqual(statsOf(old).requests['001-x'].agents, { 'light-developer': 3 }); // kept, not rebuilt

  const fresh = project(); withSpec(fresh);
  run(fresh, skillCall('light-triage', 's1'));
  run(fresh, skillCall('light-triage', 's2'));
  assert.doesNotMatch(tableOf(fresh), OLD_COUNTS);
  assert.doesNotMatch(requestTableOf(fresh, '001-x'), OLD_COUNTS);
});

test('a malformed session or unconfirmed value in the stats file is dropped, never thrown on', () => {
  const d = project(); withSpec(d);
  const at = '2026-01-01T00:00:00.000Z';
  writeFileSync(join(d, '.light-kit/agent-skill-usage.json'), JSON.stringify({ version: 1, recent: [], headerCountsUntil: 42, requests: { '001-x': { first: at, last: at, agents: {}, skills: {}, session: 'x', unconfirmed: [1] } } }));
  const r = run(d, skillCall('light-triage', 's1'));
  assert.equal(r.status, 0);
  assert.equal(r.stderr, '');
  const row = statsOf(d).requests['001-x'];
  assert.deepEqual(row.skills, { 'light-triage': 1 });
  assert.equal('session' in row || 'unconfirmed' in row, false);
});
