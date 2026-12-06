import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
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
  put(root, 'specs/004-d/status.md', '---\nworkflow: standard\n---\n');
  put(root, 'specs/004-d/60-conclusion.md', ['---', 'step: 60-conclusion', 'usage:', '  - step: 60-conclusion', `    ${block(0, 0, 0, 10)}`, '    time: 1s',
    '  - step: total', `    ${block(999, 999, 999, 999)}`, '    time: 1s', '---', ''].join('\n'));
  put(root, 'specs/004-d/00-request.md', `---\nstep: 00-request\nusage:\n  ${block(5, 0, 0, 0)}\n  time: 1s\n---\n`); // a step the conclusion does not list
  for (const slug of ['005-e', '006-f', '007-g']) {
    put(root, `specs/${slug}/status.md`, '---\nworkflow: full\n---\n');
    put(root, `specs/${slug}/10-understanding.md`, `---\nstep: 10-understanding\nusage:\n  ${block(0, 0, 0, 1)}\n  time: 1s\n---\n`);
  }
  put(root, 'specs/008-h/00-request.md', '---\nstep: 00-request\nusage:\n  tokens: 30 input · 5 output · 35 total\n  time: 1s\n---\n'); // older format
  put(root, 'specs/003-c/00-request.md', '---\nstep: 00-request\nusage:\n  tokens: unknown\n  time: unknown\n---\n');
  put(root, '.light-kit/usage.json', JSON.stringify({ version: 3, sessions: {}, requests: {
    '001-a': { steps: { '00-request': { input: 10, cacheRead: 1000, cacheWrite: 100, output: 20, calls: 2 }, '50-implementation': { input: 0, cacheRead: 9000, cacheWrite: 0, output: 80, calls: 3 } } },
    '002-b': { steps: 'x' }, // malformed row: reported without calls, never a crash
    '005-e': { steps: { '10-understanding': { output: 1 } } }, // recorded before calls were counted
    '006-f': { steps: { '10-understanding': null } },
    '007-g': { steps: { '10-understanding': { output: 1, calls: 2, callsUnknown: true } } }, // began before calls were counted
  }, callsSince: '2026-12-02' }));
  return root;
}

const snapshot = (dir) => readdirSync(dir, { recursive: true }).sort().map((f) => `${f}:${statSync(join(dir, f)).mtimeMs}`).join('\n');

test('usage-report: totals, weighted cost, shares, medians and calls from a fixture project', () => {
  const root = fixture();
  const before = snapshot(root);
  const r = run('--root', root);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Requests with recorded usage: 6 of 8\./);
  assert.match(r.stdout, /Usage rows in an older format, not counted: 1\./);
  assert.match(r.stdout, /\| 10,328 \| 1,805 \| 115 \| 10,000 \| 100 \| 113 \|/); // the conclusions' total rows are not counted
  assert.match(r.stdout, /\| direct \| 1 \| 100 \| 100 \|/);
  assert.match(r.stdout, /\| standard \| 2 \| 5,113 \| 845 \|/); // even count: mean of the two middle values
  assert.match(r.stdout, /\| full \| 3 \| 1 \| 5 \|/);
  assert.match(r.stdout, /\| 00-request \| 1,135 \| 19 % \|/); // 004-d's own header fills the step its conclusion omits
  assert.match(r.stdout, /\| 60-conclusion \| 10 \| 3 % \|/);
  assert.match(r.stdout, /Median calls per request: 5; median context per call: 2,022 tokens\./);
  assert.match(r.stdout, /hook since 2026-12-02;/);
  assert.match(r.stdout, /\| 001-a \| standard \| 10,210 \| 1,635 \| 5 \| 2,022 \|/);
  assert.match(r.stdout, /\| 004-d \| standard \| 15 \| 55 \| — \| — \|/);
  for (const slug of ['002-b', '005-e', '006-f', '007-g']) assert.match(r.stdout, new RegExp(`\\| ${slug} \\| [^|]+ \\| [^|]+ \\| [^|]+ \\| — \\| — \\|`));
  assert.doesNotMatch(r.stdout, /003-c|008-h/);
  assert.equal(snapshot(root), before); // read-only
});

test('usage-report: a Brainstorms section lists each dated map; rounds already counted in a request are not added to the totals', () => {
  const root = fixture();
  assert.doesNotMatch(run('--root', root).stdout, /## Brainstorms/); // no brainstorms/ folder: no section
  put(root, 'brainstorms/2026-12-01-a.md', ['---', 'step: brainstorm', 'usage:',
    '  - step: round-1', `    ${block(100, 0, 0, 0)}`, '    time: 1s',
    '  - step: round-2', '    request: 001-a', `    ${block(0, 0, 0, 10)}`, '    time: 1s',
    '  - step: total', `    ${block(999, 999, 999, 999)}`, '    time: 2s', // ignored: recomputed from the rounds
    '---', '', '# Brainstorm — a', ''].join('\n'));
  put(root, 'brainstorms/notes.md', ['---', 'usage:', '  - step: round-1', `    ${block(7, 0, 0, 0)}`, '---', ''].join('\n')); // not a map
  put(root, 'brainstorms/2026-12-02-b.md', '# Brainstorm — b, written before maps had a header\n');
  const before = snapshot(root);
  const r = run('--root', root);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /## Brainstorms\n\n.*counted in that request's `brainstorm` step and in the totals above, once.*\n\n\| Map \| Rounds \| Tokens \| Weighted \| In a request \|/);
  assert.match(r.stdout, /\| 2026-12-01-a \| 2 \| 110 \| 150 \| 10 \|/);
  assert.doesNotMatch(r.stdout, /\| notes|2026-12-02-b/);
  // Round 2 ran for 001-a, whose conclusion has no brainstorm row: it joins 001-a's totals; round 1 stays out (review F-1.2).
  assert.match(r.stdout, /\| 10,338 \| 1,855 \| 115 \| 10,000 \| 100 \| 123 \|/);
  assert.match(r.stdout, /\| 001-a \| standard \| 10,220 \| 1,685 \|/);
  assert.match(r.stdout, /\| brainstorm \| 10 \|/);
  assert.equal(snapshot(root), before); // read-only
  // Once the conclusion lists the brainstorm step, the round is not added a second time.
  const conclusion = join(root, 'specs/001-a/60-conclusion.md');
  writeFileSync(conclusion, readFileSync(conclusion, 'utf8').replace('  - step: total', `  - step: brainstorm\n    ${block(0, 0, 0, 10)}\n    time: 1s\n  - step: total`));
  assert.match(run('--root', root).stdout, /\| 10,338 \| 1,855 \| 115 \| 10,000 \| 100 \| 123 \|/);
});


test('usage-report: --weights changes the weighted cost; a bad value fails with exit 2', () => {
  const root = fixture();
  assert.match(run('--root', root, '--weights', '1,1,1,1').stdout, /\| 001-a \| standard \| 10,210 \| 10,210 \|/);
  const bad = run('--root', root, '--weights', '1,2');
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /four numbers/);
  assert.equal(run('--root', root, '--nope').status, 2);
  assert.equal(run('--root').status, 2); // an option without its value
});

test('usage-report: says why no calls are reported when the project has no state file', () => {
  const root = mkdtempSync(join(tmpdir(), 'usage-report-nostate-'));
  put(root, 'specs/001-a/10-understanding.md', `---\r\nstep: 10-understanding\r\nusage:\r\n  ${block(1, 0, 0, 0)}\r\n  time: 1s\r\n---\r\n`); // CRLF
  const r = run('--root', root);
  assert.match(r.stdout, /Requests with recorded usage: 1 of 1\./);
  assert.match(r.stdout, /does not exist in this project/);
});

test('usage-report: a project without specs reports nothing', () => {
  const root = mkdtempSync(join(tmpdir(), 'usage-report-empty-'));
  const r = run('--root', root);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /nothing to report/);
});
