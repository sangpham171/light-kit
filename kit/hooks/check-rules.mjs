// Run the checks of the project's confirmed rules (see lib/rule-checks.mjs).
// node .light-kit/hooks/check-rules.mjs [--root <dir>] [--all] [--skip-missing] [file ...]
//
// Without files it checks what the current task changed: the difference from the active request's
// base commit plus untracked files. --all checks every file. Exit 0 when clean, 1 when a check reports a
// problem or a confirmed rule has no check file (unless --skip-missing), 2 when the command itself fails.
// The `rule-checks` hook runs this same command and reads the same config layers, so
// `hooks.rule-checks: "off"` at any level turns both off.
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { installRootOf, loadConfig, locate } from './lib/config.mjs';
import { allFiles, changedFiles, formatReport, projectPath, runChecks } from './lib/rule-checks.mjs';

const fail = (message) => { console.error(`check-rules: ${message}`); process.exit(2); };
process.on('unhandledRejection', (e) => fail(`internal error: ${e?.message ?? e}`));

const args = process.argv.slice(2);
const value = (name) => { const i = args.indexOf(name); return i === -1 ? '' : args[i + 1] ?? ''; };
const flags = new Set(['--all', '--skip-missing', '--root']);
const files = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--root');

const nearestProject = (start) => {
  for (let dir = resolve(start); ; dir = dirname(dir)) {
    if (existsSync(join(dir, '.light-kit'))) return dir;
    if (dirname(dir) === dir) return '';
  }
};

try {
  const unknown = args.filter((a) => a.startsWith('--') && !flags.has(a));
  if (unknown.length) fail(`unknown option ${unknown.join(' ')}`);
  const root = value('--root') ? resolve(value('--root')) : nearestProject(process.cwd());
  if (!root || !existsSync(join(root, '.light-kit'))) { console.log('check-rules: no .light-kit folder found; nothing to check.'); process.exit(0); }
  // Same layers as the hook: the install folder (workspace or ~/.light-kit) down to the project.
  if (loadConfig(locate(installRootOf(import.meta.url), root).layers).modes['rule-checks'] === 'off') {
    console.log('check-rules: hooks.rule-checks is off; nothing checked.');
    process.exit(0);
  }

  let targets, note = '';
  if (files.length) {
    targets = files.map((f) => projectPath(root, f, process.cwd())).filter((p) => p && existsSync(join(root, p)));
    const ignored = files.length - targets.length;
    if (!targets.length) fail(`none of the given files exists inside ${root}`);
    if (ignored) note = `${ignored} given file(s) ignored: missing or outside ${root}.`;
  } else if (args.includes('--all')) targets = allFiles(root);
  else {
    const changed = changedFiles(root);
    targets = changed?.files ?? [];
    note = changed ? changed.note : 'not a git repository: no changes to check; pass files or --all.';
  }

  const result = await runChecks(root, targets);
  if (args.includes('--skip-missing')) result.missing = [];
  const report = formatReport(result);
  if (report) {
    console.log(note ? `${report}\n(${note})` : report);
    process.exitCode = 1;
  } else {
    console.log(`check-rules: ${result.rules.length} confirmed rule(s), ${result.checked} file check(s), no problem.${note ? ` (${note})` : ''}`);
  }
} catch (e) {
  fail(`internal error: ${e?.message ?? e}`);
}
