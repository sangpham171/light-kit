// Run the checks of the project's confirmed rules (see lib/rule-checks.mjs).
// node .light-kit/hooks/check-rules.mjs [--root <dir>] [--all] [--skip-missing] [file ...]
//
// Without files it checks what the current task changed: the difference from the active request's
// base commit plus untracked files. --all checks every file. Exit 1 when a check reports a problem or a
// confirmed rule has no check file (unless --skip-missing), 0 otherwise. The `rule-checks` hook runs
// this same command, and `hooks.rule-checks: "off"` turns both off.
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { loadConfig } from './lib/config.mjs';
import { allFiles, changedFiles, formatReport, projectPath, runChecks } from './lib/rule-checks.mjs';

const args = process.argv.slice(2);
const value = (name) => { const i = args.indexOf(name); return i === -1 ? '' : args[i + 1] ?? ''; };
const flags = new Set(['--all', '--skip-missing']);
const files = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--root');

const nearestProject = (start) => {
  for (let dir = resolve(start); ; dir = dirname(dir)) {
    if (existsSync(join(dir, '.light-kit'))) return dir;
    if (dirname(dir) === dir) return '';
  }
};

const unknown = args.filter((a) => a.startsWith('--') && !flags.has(a) && a !== '--root');
if (unknown.length) { console.error(`check-rules: unknown option ${unknown.join(' ')}`); process.exit(2); }

const root = value('--root') ? resolve(value('--root')) : nearestProject(process.cwd());
if (!root || !existsSync(join(root, '.light-kit'))) { console.log('check-rules: no .light-kit folder found; nothing to check.'); process.exit(0); }
if (loadConfig([root]).modes['rule-checks'] === 'off') { console.log('check-rules: hooks.rule-checks is off; nothing checked.'); process.exit(0); }

let targets;
if (files.length) targets = files.map((f) => projectPath(root, f, process.cwd())).filter(Boolean);
else if (args.includes('--all')) targets = allFiles(root);
else targets = changedFiles(root) ?? [];

const result = await runChecks(root, targets);
if (args.includes('--skip-missing')) result.missing = [];
const report = formatReport(result);
if (report) { console.log(report); process.exit(1); }
console.log(`check-rules: ${result.rules.length} confirmed rule(s), ${result.checked} file check(s), no problem.`);
