import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const SCRIPT = resolve('kit/hooks/record-usage.mjs');

const project = () => {
  const dir = mkdtempSync(join(tmpdir(), 'light-kit-record-'));
  mkdirSync(join(dir, '.light-kit'), { recursive: true });
  return dir;
};
const request = (root, name, state = 'in progress') => {
  mkdirSync(join(root, 'specs', name), { recursive: true });
  writeFileSync(join(root, 'specs', name, '00-request.md'), '# request');
  writeFileSync(join(root, 'specs', name, '10-understanding.md'), '# understanding');
  writeFileSync(join(root, 'specs', name, 'status.md'), `---\nworkflow: direct\nstep: implement\nstate: ${state}\n---\n`);
};
const run = (args, cwd) => spawnSync('node', [SCRIPT, ...args], { cwd, encoding: 'utf8' });
const statsOf = (root) => JSON.parse(readFileSync(join(root, '.light-kit/agent-skill-usage.json'), 'utf8'));
const tableOf = (root) => readFileSync(join(root, '.light-kit/agent-skill-usage.md'), 'utf8');
const requestStatsOf = (root, name) => JSON.parse(readFileSync(join(root, 'specs', name, 'agent-skill-usage.json'), 'utf8'));

test('records a skill and an agent under the working request, in JSON and in the table', () => {
  const root = project(); request(root, '001-demo');
  assert.equal(run(['skill', 'light-rules', '--root', root], root).status, 0);
  const agent = run(['agent', 'light-reviewer', '--root', root], root);
  assert.equal(agent.status, 0);
  assert.match(agent.stdout, /recorded agent light-reviewer for 001-demo/);
  const stats = statsOf(root);
  assert.deepEqual(stats.requests['001-demo'].skills, { 'light-rules': 1 });
  assert.deepEqual(stats.requests['001-demo'].agents, { 'light-reviewer': 1 });
  const table = tableOf(root);
  assert.match(table, /A: light-reviewer/);
  assert.match(table, /S: light-rules/);
  assert.match(table, /\| 001-demo \| 1 \| 1 \|/);
  // The request folder gets the same counts, limited to that request.
  const own = requestStatsOf(root, '001-demo');
  assert.deepEqual(Object.keys(own.requests), ['001-demo']);
  assert.deepEqual(own.requests['001-demo'].skills, { 'light-rules': 1 });
  assert.deepEqual(own.requests['001-demo'].agents, { 'light-reviewer': 1 });
});

test('a use with no active request is reported under (no request)', () => {
  const root = project();
  assert.equal(run(['skill', 'light-triage', '--root', root], root).status, 0);
  assert.deepEqual(statsOf(root).requests['(no request)'].skills, { 'light-triage': 1 });
  assert.equal(existsSync(join(root, 'specs')), false);
});

test('--request names the request even when the folder is not the working one', () => {
  const root = project(); request(root, '001-demo'); request(root, '002-done', 'done');
  const result = run(['agent', 'light-tester', '--root', root, '--request', '002-done'], root);
  assert.equal(result.status, 0);
  assert.deepEqual(statsOf(root).requests['002-done'].agents, { 'light-tester': 1 });
  assert.deepEqual(requestStatsOf(root, '002-done').requests['002-done'].agents, { 'light-tester': 1 });
  assert.equal(existsSync(join(root, 'specs/001-demo/agent-skill-usage.json')), false);
});

test('--id counts a use once, like the hook', () => {
  const root = project(); request(root, '001-demo');
  assert.equal(run(['agent', 'light-reviewer', '--root', root, '--id', 'call-1'], root).status, 0);
  const again = run(['agent', 'light-reviewer', '--root', root, '--id', 'call-1'], root);
  assert.equal(again.status, 0);
  assert.match(again.stdout, /already recorded/);
  assert.equal(statsOf(root).requests['001-demo'].agents['light-reviewer'], 1);
});

test('the nearest project is used when run from a subfolder', () => {
  const root = project(); request(root, '001-demo');
  const result = run(['skill', 'light-rules'], join(root, 'specs', '001-demo'));
  assert.equal(result.status, 0);
  assert.deepEqual(statsOf(root).requests['001-demo'].skills, { 'light-rules': 1 });
});

test('the project switch turns the command off', () => {
  const root = project(); request(root, '001-demo');
  writeFileSync(join(root, '.light-kit/hooks.config.json'), JSON.stringify({ hooks: { 'agent-skill-usage': 'off' } }));
  const r = run(['agent', 'light-reviewer', '--root', root], root);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /is off/);
  assert.equal(existsSync(join(root, '.light-kit/agent-skill-usage.json')), false);
  assert.equal(existsSync(join(root, 'specs/001-demo/agent-skill-usage.json')), false);
});

test('bad arguments change nothing and exit non-zero', () => {
  const root = project(); request(root, '001-demo');
  assert.equal(run(['tool', 'x', '--root', root], root).status, 1);
  assert.equal(run(['agent', '--root', root], root).status, 1);
  assert.equal(run(['agent', 'x', '--root', root, '--nope'], root).status, 1);
  assert.equal(run(['agent', 'x', '--root', root, '--request', '999-missing'], root).status, 1);
  assert.equal(existsSync(join(root, '.light-kit/agent-skill-usage.json')), false);
  const outside = mkdtempSync(join(tmpdir(), 'light-kit-outside-'));
  const none = run(['agent', 'x'], outside);
  assert.equal(none.status, 1);
  assert.match(none.stderr, /not in a light-kit project/);
});

import { readStats as readUsageStats, recordCall, recordFork } from '../kit/hooks/lib/usage-stats.mjs';

// Request 065: counted fork ids are kept in their own list, sanitised on read (R-002).
test('readStats keeps forks as strings only, the last 500, and [] for a non-array', () => {
  const root = project();
  const file = join(root, '.light-kit/agent-skill-usage.json');
  writeFileSync(file, JSON.stringify({ version: 1, recent: [], forks: ['a', 3, {}, null], requests: {} }));
  assert.deepEqual(readUsageStats(file).forks, ['a']);
  writeFileSync(file, JSON.stringify({ version: 1, recent: [], forks: Array.from({ length: 510 }, (_, i) => `f${i}`), requests: {} }));
  const kept = readUsageStats(file).forks;
  assert.equal(kept.length, 500);
  assert.deepEqual([kept[0], kept[499]], ['f10', 'f509']);
  writeFileSync(file, JSON.stringify({ version: 1, recent: [], forks: { a: 1 }, requests: {} }));
  assert.deepEqual(readUsageStats(file).forks, []);
});

// F-1.2: the fork baseline survives a read, and only a valid time is kept.
test('readStats keeps a valid forksSince and drops any other value', () => {
  const root = project();
  const file = join(root, '.light-kit/agent-skill-usage.json');
  const at = '2026-01-01T00:00:00.000Z';
  writeFileSync(file, JSON.stringify({ version: 1, recent: [], forks: [], forksSince: at, requests: {} }));
  assert.equal(readUsageStats(file).forksSince, at);
  for (const bad of ['yesterday', 42, null, {}]) {
    writeFileSync(file, JSON.stringify({ version: 1, recent: [], forks: [], forksSince: bad, requests: {} }));
    assert.equal('forksSince' in readUsageStats(file), false, String(bad));
  }
});

test('recordFork adds a fork id once', () => {
  const stats = { version: 1, recent: [], forks: [], requests: {} };
  assert.equal(recordFork(stats, 'agent-1'), true);
  assert.equal(recordFork(stats, 'agent-1'), false);
  assert.deepEqual(stats.forks, ['agent-1']);
});

test('record-usage keeps the counted forks of the file it rewrites', () => {
  const root = project(); request(root, '001-demo');
  writeFileSync(join(root, '.light-kit/agent-skill-usage.json'), JSON.stringify({ version: 1, recent: [], forks: ['a'], forksSince: '2026-01-01T00:00:00.000Z', requests: {} }));
  assert.equal(run(['skill', 'light-rules', '--root', root], root).status, 0);
  assert.deepEqual(statsOf(root).forks, ['a']);
  assert.equal(statsOf(root).forksSince, '2026-01-01T00:00:00.000Z');
  assert.deepEqual(statsOf(root).requests['001-demo'].skills, { 'light-rules': 1 });
});

test('recordCall refuses a name that would reach the prototype (R-020)', () => {
  for (const name of ['__proto__', 'constructor', 'prototype']) {
    const stats = { version: 1, recent: [], forks: [], requests: {} };
    assert.equal(recordCall(stats, { kind: 'agent', name, request: '001-x', at: 't', id: '' }), false, name);
    const row = stats.requests['001-x'];
    if (row) {
      assert.equal(Object.getPrototypeOf(row.agents), Object.prototype, name);
      assert.equal(Object.hasOwn(row.agents, name), false, name);
    }
  }
  const unsafeRequest = { version: 1, recent: [], forks: [], requests: {} };
  assert.equal(recordCall(unsafeRequest, { kind: 'agent', name: 'light-x', request: '__proto__', at: 't', id: '' }), false);
  assert.equal(Object.getPrototypeOf(unsafeRequest.requests), Object.prototype);
  // Control: a plain name is still counted by the same call.
  const stats = { version: 1, recent: [], forks: [], requests: {} };
  assert.equal(recordCall(stats, { kind: 'agent', name: 'light-x', request: '001-x', at: 't', id: '' }), true);
});
