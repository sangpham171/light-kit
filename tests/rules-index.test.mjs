import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SCRIPT = new URL('../kit/hooks/rules-index.mjs', import.meta.url).pathname;
const run = (...args) => spawnSync('node', [SCRIPT, ...args], { encoding: 'utf8' });
const project = (rules) => {
  const root = mkdtempSync(join(tmpdir(), 'rules-index-'));
  mkdirSync(join(root, '.light-kit'));
  if (rules !== undefined) writeFileSync(join(root, '.light-kit/rules.md'), rules);
  return root;
};
const TABLE = [
  '# Project rules', '', '## Rules', '',
  '| ID | State | Count | Rule | Prevents | Check before | Last violated | Evidence |',
  '|---|---|---|---|---|---|---|---|',
  '| R-001 | pending | 1 | Check the status before parsing. | A crash on 500. | Before parsing a response. | 2026-01-01 | specs/001 |',
  '| R-002 | confirmed | 3 | Quote \\| pipes in cells. | Broken tables. | Before writing a table. | 2026-01-02 | specs/002 |',
  '| R-003 | pending | 1 | too few cells |',
  '| R-004 | pending | 1 | Use `a|b` here. | x | Before y. | 2026-01-04 | z |', // unescaped pipe: one cell too many
  '',
  '| R-005 | pending | 1 | Left after a blank line. | x | Before z. | 2026-01-05 | z |',
  '', '## Writing a rule', '', 'Example row:', '',
  '| R-009 | pending | 1 | Example only. | x | y | 2026-01-03 | z |',
  '',
].join('\n');

test('rules-index: prints ID, State, Count, Rule and Check before, and nothing else', () => {
  const r = run('--root', project(TABLE));
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^Rules from \.light-kit\/rules\.md \(2\)\./);
  assert.match(r.stdout, /\| ID \| State \| Count \| Rule \| Check before \|\n\|---\|---\|---\|---\|---\|/);
  assert.match(r.stdout, /\| R-001 \| pending \| 1 \| Check the status before parsing\. \| Before parsing a response\. \|/);
  assert.match(r.stdout, /\| R-002 \| confirmed \| 3 \| Quote \\\| pipes in cells\. \| Before writing a table\. \|/); // an escaped pipe stays in its cell
  assert.doesNotMatch(r.stdout, /A crash on 500|specs\/001|2026-01-01/); // Prevents, Last violated and Evidence are left out
  assert.doesNotMatch(r.stdout, /R-009/); // the table ends before the example row
  assert.doesNotMatch(r.stdout, /R-004|R-005/);
  assert.match(r.stdout, /Rows not shown \(malformed or outside the table\): 3\./); // R-003, R-004 and R-005; not the example after the heading
});

test('rules-index: columns are found by name, whatever their order', () => {
  const swapped = TABLE.replace('| ID | State | Count | Rule | Prevents | Check before | Last violated | Evidence |', '| ID | Count | State | Rule | Prevents | Check before | Last violated | Evidence |');
  const r = run('--root', project(swapped));
  assert.match(r.stdout, /\| R-001 \| 1 \| pending \|/); // read from the header: Count is now the second column of the file
});

test('rules-index: no rules file, no table, bad options', () => {
  assert.match(run('--root', project()).stdout, /no \.light-kit\/rules\.md found/);
  assert.match(run('--root', project('# Project rules\n\nNo table yet.\n')).stdout, /no rules table/);
  assert.equal(run('--root').status, 2);
  assert.equal(run('--nope').status, 2);
});

test('rules-index: the kit template parses, and the compact view is much smaller than the file', () => {
  const template = readFileSync(new URL('../kit/templates/rules.md', import.meta.url), 'utf8');
  const r = run('--root', project(template));
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Rules from \.light-kit\/rules\.md \(0\)\./); // the template's example row is not a rule
  const full = TABLE.length;
  const compact = run('--root', project(TABLE)).stdout.length;
  assert.ok(compact < full, `${compact} < ${full}`);
});
