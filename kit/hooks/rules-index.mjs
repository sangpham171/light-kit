// Print the project's rules as a compact table: ID, State, Count, Rule and Check before.
// node .light-kit/hooks/rules-index.mjs [--root <dir>]
//
// Agents read this before a task instead of the whole `.light-kit/rules.md`: the Prevents, Last violated and
// Evidence columns are needed only when a rule changes, and whatever a session reads stays in its context
// for every later model call. Columns are found by their header name; a row with too few cells is skipped
// and counted. Read-only. Exit 0, or 2 when the command itself fails.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const fail = (message) => { console.error(`rules-index: ${message}`); process.exit(2); };
const args = process.argv.slice(2);
const unknown = args.filter((a, i) => a.startsWith('--') && a !== '--root');
if (unknown.length) fail(`unknown option ${unknown.join(' ')}`);
const at = args.indexOf('--root');
if (at !== -1 && (args[at + 1] === undefined || args[at + 1].startsWith('--'))) fail('--root needs a value');

const nearestProject = (start) => {
  for (let dir = resolve(start); ; dir = dirname(dir)) {
    if (existsSync(join(dir, '.light-kit'))) return dir;
    if (dirname(dir) === dir) return '';
  }
};
const root = at !== -1 ? resolve(args[at + 1]) : nearestProject(process.cwd());
const file = root ? join(root, '.light-kit/rules.md') : '';
if (!file || !existsSync(file)) { console.log('rules-index: no .light-kit/rules.md found; no rules apply.'); process.exit(0); }

let text;
try { text = readFileSync(file, 'utf8').replace(/\r\n/g, '\n'); } catch (e) { fail(`cannot read ${file}: ${e.message}`); }

const KEEP = ['ID', 'State', 'Count', 'Rule', 'Check before'];
// Split a Markdown table row on unescaped pipes; `\|` inside a cell stays part of it.
const cells = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim());
const lines = text.split('\n');
const headerAt = lines.findIndex((l) => /^\|/.test(l.trim()) && KEEP.every((name) => cells(l).includes(name)));
if (headerAt === -1) { console.log('rules-index: .light-kit/rules.md has no rules table; read the file itself.'); process.exit(0); }
const header = cells(lines[headerAt]);
const index = KEEP.map((name) => header.indexOf(name));

const rows = [];
let skipped = 0;
let end = headerAt + 2;
for (; end < lines.length; end += 1) {
  const line = lines[end];
  if (!/^\|/.test(line.trim())) break; // the table ends at the first line that is not a row
  const row = cells(line);
  // Too few or too many cells (an unescaped `|` in a cell) would shift every later column: not shown.
  if (row.length !== header.length || !/^R-\d+$/.test(row[index[0]])) { skipped += 1; continue; }
  rows.push(`| ${index.map((i) => row[i]).join(' | ')} |`);
}
// A rule row left after a blank line, before the next heading, is not in the table: count it, never hide it.
for (const line of lines.slice(end)) {
  if (/^#/.test(line.trim())) break;
  if (/^\|?\s*R-\d+\s*\|/.test(line.trim())) skipped += 1;
}

const out = [
  `Rules from .light-kit/rules.md (${rows.length}). Read the file itself for Prevents and Evidence, and to record a change.`,
  '',
  `| ${KEEP.join(' | ')} |`,
  `|${KEEP.map(() => '---').join('|')}|`,
  ...rows,
];
if (skipped) out.push('', `Rows not shown (malformed or outside the table): ${skipped}. Read the file itself.`);
console.log(out.join('\n'));
