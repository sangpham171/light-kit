import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SCRIPT = new URL('../kit/hooks/usage-report.mjs', import.meta.url).pathname;
const run = (...args) => spawnSync('node', [SCRIPT, ...args], { encoding: 'utf8' });
const put = (root, rel, text) => { mkdirSync(join(root, rel, '..'), { recursive: true }); writeFileSync(join(root, rel), text); };
const block = (i, r, w, o) => `tokens: ${i} input · ${r} cache read · ${w} cache write · ${o} output · 0 total`;

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'usage-report-'));
  put(root, 'specs/001-a/status.md', '---\nworkflow: standard\nstate: done\n---\n');
  put(root, 'specs/001-a/60-conclusion.md', [
    '---', 'step: 60-conclusion', 'usage:',
    '  - step: 00-request', `    ${block(10, '1,000', 100, 20)}`, '    time: 1s',
    '  - step: 50-implementation', `    ${block(0, '9,000', 0, 80)}`, '    time: 1s',
    '  - step: total', `    ${block(999, 999, 999, 999)}`, '    time: 1s', // ignored: totals are recomputed
    '---', '', '# Conclusion', '',
  ].join('\n'));
  put(root, 'specs/002-b/status.md', '---\nworkflow: direct\n---\n');
  put(root, 'specs/002-b/10-understanding.md', `---\nstep: 10-understanding\nusage:\n  ${block(100, 0, 0, 0)}\n  time: 1s\n---\n`);
  put(root, 'specs/003-c/00-request.md', '---\nstep: 00-request\nusage:\n  tokens: unknown\n  time: unknown\n---\n');
  put(root, '.light-kit/usage.json', JSON.stringify({ version: 3, sessions: {}, requests: {
    '001-a': { steps: { '00-request': { input: 10, cacheRead: 1000, cacheWrite: 100, output: 20, calls: 2 }, '50-implementation': { input: 0, cacheRead: 9000, cacheWrite: 0, output: 80, calls: 3 } } },
    '002-b': { steps: 'x' }, // malformed row: reported without calls, never a crash
  } }));
  return root;
}

const snapshot = (dir) => readdirSync(dir, { recursive: true }).sort().map((f) => `${f}:${statSync(join(dir, f)).mtimeMs}`).join('\n');

test('usage-report: totals, weighted cost, shares, medians and calls from a fixture project', () => {
  const root = fixture();
  const before = snapshot(root);
  const r = run('--root', root);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Requests with recorded usage: 2 of 3\./);
  assert.match(r.stdout, /\| 10,310 \| 1,735 \| 110 \| 10,000 \| 100 \| 100 \|/); // the conclusion's total row is not counted
  assert.match(r.stdout, /\| direct \| 1 \| 100 \| 100 \|/);
  assert.match(r.stdout, /\| standard \| 1 \| 10,210 \| 1,635 \|/);
  assert.match(r.stdout, /\| 00-request \| 1,130 \| 19 % \|/);
  assert.match(r.stdout, /Median calls per request: 5; median context per call: 2,022 tokens\./);
  assert.match(r.stdout, /\| 001-a \| standard \| 10,210 \| 1,635 \| 5 \| 2,022 \|/);
  assert.match(r.stdout, /\| 002-b \| direct \| 100 \| 100 \| — \| — \|/);
  assert.doesNotMatch(r.stdout, /003-c/);
  assert.equal(snapshot(root), before); // read-only
});

test('usage-report: --weights changes the weighted cost; a bad value fails with exit 2', () => {
  const root = fixture();
  assert.match(run('--root', root, '--weights', '1,1,1,1').stdout, /\| 001-a \| standard \| 10,210 \| 10,210 \|/);
  const bad = run('--root', root, '--weights', '1,2');
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /four numbers/);
  assert.equal(run('--root', root, '--nope').status, 2);
});

test('usage-report: a project without specs reports nothing', () => {
  const root = mkdtempSync(join(tmpdir(), 'usage-report-empty-'));
  const r = run('--root', root);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /nothing to report/);
});
