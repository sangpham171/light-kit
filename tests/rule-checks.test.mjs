import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { install } from '../tools/install.mjs';
import { confirmedRules } from '../kit/hooks/lib/rule-checks.mjs';

const RULES = (rows) => `# Project rules\n\n| State | Meaning |\n|---|---|\n| \`confirmed\` | Mandatory |\n\n## Rules\n\n| ID | State | Count | Rule |\n|---|---|---|---|\n${rows.join('\n')}\n\nExample row:\n\n| R-900 | confirmed | 3 | Example only. |\n`;
const TODO_CHECK = `export const files = ['*.js'];
export function check({ text }) {
  return text.split('\\n').flatMap((l, i) => (l.includes('TODO') ? [{ line: i + 1, message: 'no TODO left in code' }] : []));
}
`;

const put = (dir, file, text) => { mkdirSync(dirname(join(dir, file)), { recursive: true }); writeFileSync(join(dir, file), text); };
const g = (dir, ...args) => spawnSync('git', args, { cwd: dir, encoding: 'utf8' });

// A project with the kit, a git repository with everything so far committed, and an active request.
function project({ rows = ['| R-001 | confirmed | 3 | No TODO in code. |'], checks = { 'R-001': TODO_CHECK }, config, before = {}, repo = true, base } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'light-kit-rules-'));
  install(dir, ['claude']);
  put(dir, '.light-kit/rules.md', RULES(rows));
  for (const [id, text] of Object.entries(checks)) put(dir, `.light-kit/rule-checks/${id}.mjs`, text);
  if (config) put(dir, '.light-kit/hooks.config.json', JSON.stringify(config));
  for (const [f, t] of Object.entries(before)) put(dir, f, t);
  if (repo) {
    g(dir, 'init', '-q'); g(dir, 'symbolic-ref', 'HEAD', 'refs/heads/work');
    g(dir, 'config', 'user.email', 'test@example.com'); g(dir, 'config', 'user.name', 'Test'); g(dir, 'config', 'commit.gpgsign', 'false');
    g(dir, 'add', '-A'); g(dir, 'commit', '-q', '-m', 'init');
    base ??= g(dir, 'rev-parse', 'HEAD').stdout.trim();
  }
  base ??= 'none';
  put(dir, 'specs/001-x/00-request.md', '# r');
  put(dir, 'specs/001-x/10-understanding.md', '# u');
  put(dir, 'specs/001-x/status.md', `---\nworkflow: direct\nbase_commit: ${base}\nstep: implement\nstate: in-progress\n---\n`);
  return dir;
}
const hook = (dir, event, payload = {}, client = 'claude') => {
  const r = spawnSync('node', [join(dir, '.light-kit/hooks/run.mjs'), '--client', client, '--event', event], {
    cwd: dir, input: JSON.stringify({ cwd: dir, session_id: 's1', ...payload }), encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: '' },
  });
  return { code: r.status, out: r.stdout, err: r.stderr };
};
const stop = (dir, active = false) => hook(dir, 'stop', { stop_hook_active: active });
const blocked = (r) => { try { return JSON.parse(r.out).decision === 'block' ? JSON.parse(r.out).reason : ''; } catch { return ''; } };
const cli = (dir, ...args) => spawnSync('node', [join(dir, '.light-kit/hooks/check-rules.mjs'), ...args], { cwd: dir, encoding: 'utf8' });

test('confirmed rules are read from the rules table only, by column name', () => {
  const dir = mkdtempSync(join(tmpdir(), 'light-kit-rules-'));
  put(dir, '.light-kit/rules.md', RULES([
    '| R-001 | confirmed | 3 | Uses a \\| pipe. |',
    '| R-002 | pending | 1 | Not yet. |',
    '| R-003 | `confirmed` | 4 | Backticked state. |',
  ]));
  assert.deepEqual(confirmedRules(dir), ['R-001', 'R-003']); // R-900 sits in a table without a header: an example, not a rule
  put(dir, '.light-kit/rules.md', '| not | a | table');
  assert.deepEqual(confirmedRules(dir), []);
  assert.deepEqual(confirmedRules(join(dir, 'missing')), []);
});

test('a confirmed rule without a check file blocks the stop, naming the file to write', () => {
  const dir = project({ checks: {} });
  const reason = blocked(stop(dir));
  assert.match(reason, /R-001 is confirmed but has no check: write \.light-kit\/rule-checks\/R-001\.mjs/);
  put(dir, '.light-kit/rule-checks/R-001.mjs', TODO_CHECK);
  assert.equal(stop(dir).out, '');
});

test('a violation in a changed file blocks the stop until it is fixed', () => {
  const dir = project();
  put(dir, 'src/a.js', 'const a = 1;\n// TODO remove\n');
  assert.match(blocked(stop(dir)), /R-001 src\/a\.js:2 no TODO left in code/);
  put(dir, 'src/a.js', 'const a = 1;\n');
  assert.equal(stop(dir).out, '');
  // committed after the request's base still counts as this task's change
  put(dir, 'src/b.js', '// TODO\n');
  g(dir, 'add', 'src/b.js'); g(dir, 'commit', '-q', '-m', 'b');
  assert.match(blocked(stop(dir)), /R-001 src\/b\.js:1/);
});

test('old code outside the task does not block; --all reports it', () => {
  const dir = project({ before: { 'old.js': '// TODO legacy\n' } });
  assert.equal(stop(dir).out, '');
  const all = cli(dir, '--all');
  assert.equal(all.status, 1);
  assert.match(all.stdout, /R-001 old\.js:1 no TODO left in code/);
  const changed = cli(dir);
  assert.equal(changed.status, 0, changed.stdout);
  assert.match(changed.stdout, /1 confirmed rule\(s\)/);
});

test('only confirmed rules are enforced, and a manual check counts as a check', () => {
  const always = 'export function check() { return [{ line: 1, message: \'always\' }]; }\n';
  const dir = project({
    rows: ['| R-001 | confirmed | 3 | Judged by review. |', '| R-002 | pending | 2 | Not yet. |'],
    checks: { 'R-001': "export const manual = 'about commit timing, not file content';\n", 'R-002': always },
  });
  put(dir, 'src/a.js', 'x\n');
  assert.equal(stop(dir).out, '');
  // the same check under a confirmed rule does block: the fixture can fail
  put(dir, '.light-kit/rules.md', RULES(['| R-002 | confirmed | 3 | Now confirmed. |']));
  assert.match(blocked(stop(dir)), /R-002 src\/a\.js:1 always/);
});

test('a broken check is reported against its rule instead of crashing the hook', () => {
  const dir = project({ checks: { 'R-001': "export function check() { throw new Error('boom'); }\n" } });
  put(dir, 'src/a.js', 'x\n');
  assert.match(blocked(stop(dir)), /R-001 src\/a\.js check threw: boom/);
  put(dir, '.light-kit/rule-checks/R-001.mjs', 'export const nothing = 1;\n');
  assert.match(blocked(stop(dir)), /R-001 \.light-kit\/rule-checks\/R-001\.mjs exports neither check\(\) nor a manual reason/);
  put(dir, '.light-kit/rule-checks/R-001.mjs', 'export const = ;\n');
  assert.match(blocked(stop(dir)), /R-001 \.light-kit\/rule-checks\/R-001\.mjs check does not load/);
});

test('the stop is blocked at most maxStopBlocks times in a row, then released', () => {
  const dir = project({ config: { ruleChecks: { maxStopBlocks: 2 } } });
  put(dir, 'src/a.js', '// TODO\n');
  assert.match(blocked(stop(dir)), /block 1 of 2/);
  const second = blocked(stop(dir, true));
  assert.match(second, /block 2 of 2/);
  assert.match(second, /last block/);
  assert.equal(stop(dir, true).out, ''); // released
  // a new turn starts a new chain
  assert.match(blocked(stop(dir)), /block 1 of 2/);
});

test('hooks.rule-checks off silences the hook and the command', () => {
  const dir = project({ config: { hooks: { 'rule-checks': 'off' } }, checks: {} });
  put(dir, 'src/a.js', '// TODO\n');
  assert.equal(stop(dir).out, '');
  const r = cli(dir, '--all');
  assert.equal(r.status, 0);
  assert.match(r.stdout, /off/);
});

test('after a write: violations in that file are reported, and a new confirmed rule asks for its check', () => {
  const dir = project();
  put(dir, 'src/a.js', '// TODO\n');
  const r = hook(dir, 'post-tool', { tool_name: 'Write', tool_input: { file_path: join(dir, 'src/a.js'), content: '// TODO\n' } });
  const ctx = JSON.parse(r.out).hookSpecificOutput.additionalContext;
  assert.match(ctx, /R-001 src\/a\.js:1 no TODO left in code/);
  // the other changed file is not reported here
  put(dir, 'src/b.js', '// TODO\n');
  const one = hook(dir, 'post-tool', { tool_name: 'Write', tool_input: { file_path: 'src/a.js', content: '' } });
  assert.doesNotMatch(one.out, /src\/b\.js/);
  // a clean file is silent
  put(dir, 'src/c.js', 'ok\n');
  assert.equal(hook(dir, 'post-tool', { tool_name: 'Write', tool_input: { file_path: 'src/c.js', content: 'ok' } }).out, '');
  // promoting a rule
  put(dir, '.light-kit/rules.md', RULES(['| R-001 | confirmed | 3 | No TODO. |', '| R-004 | confirmed | 3 | New. |']));
  const promoted = hook(dir, 'post-tool', { tool_name: 'Edit', tool_input: { file_path: '.light-kit/rules.md' } });
  assert.match(JSON.parse(promoted.out).hookSpecificOutput.additionalContext, /R-004 need an executable check.*\.light-kit\/rule-checks\/R-004\.mjs/);
  assert.match(JSON.parse(promoted.out).hookSpecificOutput.additionalContext, /confirmed rule\(s\) R-004 need/); // exactly the one without a check
});

test('a project without confirmed rules is never blocked', () => {
  const dir = project({ rows: ['| R-001 | pending | 1 | Not yet. |'], checks: {} });
  put(dir, 'src/a.js', '// TODO\n');
  assert.equal(stop(dir).out, '');
});

test('a crashing or hanging check makes the run fail loudly, never pass silently', () => {
  const dir = project({ checks: { 'R-001': "export function check() { Promise.reject(new Error('late')); return []; }\n" } });
  put(dir, 'src/a.js', 'x\n');
  assert.match(blocked(stop(dir)), /rule checks could not run \(exit 2\).*late/s);
  put(dir, '.light-kit/rule-checks/R-001.mjs', 'export function check() { for (;;) {} }\n');
  put(dir, '.light-kit/hooks.config.json', JSON.stringify({ ruleChecks: { timeoutSec: 1 } }));
  assert.match(blocked(stop(dir)), /rule checks could not run \(stopped after 1s\)/);
});

test('file names with spaces or non-ASCII characters are checked', () => {
  const dir = project();
  put(dir, 'src/café x.js', '// TODO\n');
  assert.match(blocked(stop(dir)), /R-001 src\/café x\.js:1/);
});

test('an unusable base commit falls back to the uncommitted changes and says so', () => {
  const dir = project({ base: 'deadbeef' });
  put(dir, 'src/a.js', '// TODO\n');
  const reason = blocked(stop(dir));
  assert.match(reason, /R-001 src\/a\.js:1/);
  assert.match(reason, /base_commit deadbeef of request 001-x is not a commit here/);
});

test('outside a git repository: a missing check still blocks, files are checked only when named', () => {
  const dir = project({ repo: false, checks: {} });
  put(dir, 'src/a.js', '// TODO\n');
  assert.match(blocked(stop(dir)), /R-001 is confirmed but has no check/);
  put(dir, '.light-kit/rule-checks/R-001.mjs', TODO_CHECK);
  assert.equal(stop(dir).out, '');
  const named = cli(dir, 'src/a.js');
  assert.equal(named.status, 1);
  assert.match(named.stdout, /R-001 src\/a\.js:1/);
  assert.match(cli(dir).stdout, /not a git repository/);
  const none = cli(dir, 'nope.js');
  assert.equal(none.status, 2);
});

test('warn mode reports without blocking or counting', () => {
  const dir = project({ config: { hooks: { 'rule-checks': 'warn' } } });
  put(dir, 'src/a.js', '// TODO\n');
  const r = stop(dir);
  assert.equal(blocked(r), '');
  assert.match(r.out, /confirmed project rules are not satisfied/);
  assert.doesNotMatch(r.out, /block \d of/);
});

test('Cursor gets a follow-up only for a completed run; Codex gets a block', () => {
  const dir = mkdtempSync(join(tmpdir(), 'light-kit-rules-'));
  install(dir, ['cursor', 'codex']);
  put(dir, '.light-kit/rules.md', RULES(['| R-001 | confirmed | 3 | No TODO. |']));
  assert.equal(hook(dir, 'stop', { status: 'aborted' }, 'cursor').out, '');
  assert.match(JSON.parse(hook(dir, 'stop', { status: 'completed' }, 'cursor').out).followup_message, /R-001 is confirmed but has no check/);
  assert.equal(JSON.parse(hook(dir, 'stop', {}, 'codex').out).decision, 'block');
});

test('workspace: only the session project and changed projects are checked; off in a parent layer stops the command too', () => {
  const ws = mkdtempSync(join(tmpdir(), 'light-kit-rules-ws-'));
  for (const p of ['api', 'web']) { mkdirSync(join(ws, p)); g(join(ws, p), 'init', '-q'); }
  install(ws, ['claude'], { level: 'workspace', projects: [{ path: 'api', repo: true }, { path: 'web', repo: true }] });
  for (const p of ['api', 'web']) {
    put(join(ws, p), '.light-kit/rules.md', RULES(['| R-001 | confirmed | 3 | No TODO. |']));
    const pg = (...a) => g(join(ws, p), '-c', 'user.email=t@t', '-c', 'user.name=t', ...a);
    pg('add', '-A'); pg('commit', '-q', '-m', 'init');
  }
  put(join(ws, 'api'), '.light-kit/rule-checks/R-001.mjs', TODO_CHECK);
  put(join(ws, 'api'), 'src/a.js', '// TODO\n'); // api changed; web is untouched and lacks its check file
  const reason = blocked(hook(ws, 'stop'));
  assert.match(reason, /in api:\nR-001 src\/a\.js:1/);
  assert.doesNotMatch(reason, /web/);
  put(join(ws, 'web'), 'b.txt', 'changed\n'); // once web changes, its missing check counts
  assert.match(blocked(hook(ws, 'stop')), /in web:\nR-001 is confirmed but has no check/);
  const runner = (...a) => spawnSync('node', [join(ws, '.light-kit/hooks/check-rules.mjs'), '--root', join(ws, 'api'), ...a], { cwd: ws, encoding: 'utf8' });
  assert.equal(runner().status, 1);
  put(ws, '.light-kit/hooks.config.json', JSON.stringify({ hooks: { 'rule-checks': 'off' } }));
  const off = runner();
  assert.equal(off.status, 0);
  assert.match(off.stdout, /off/);
  assert.equal(hook(ws, 'stop').out, '');
});

test('user-level install: enforced in a project with its own rules, switched off from the home config', () => {
  const home = mkdtempSync(join(tmpdir(), 'light-kit-rules-user-'));
  install(home, ['claude'], { level: 'user' });
  const proj = join(home, 'proj');
  put(proj, '.light-kit/rules.md', RULES(['| R-001 | confirmed | 3 | No TODO. |']));
  g(proj, 'init', '-q');
  const userStop = () => spawnSync('node', [join(home, '.light-kit/hooks/run.mjs'), '--client', 'claude', '--event', 'stop'], { cwd: proj, input: JSON.stringify({ cwd: proj }), encoding: 'utf8' });
  assert.match(blocked({ out: userStop().stdout }), /R-001 is confirmed but has no check/);
  const runner = () => spawnSync('node', [join(home, '.light-kit/hooks/check-rules.mjs')], { cwd: proj, encoding: 'utf8' });
  assert.equal(runner().status, 1);
  const cfgFile = join(home, '.light-kit/hooks.config.json');
  put(home, '.light-kit/hooks.config.json', JSON.stringify({ ...JSON.parse(readFileSync(cfgFile, 'utf8')), hooks: { 'rule-checks': 'off' } }));
  assert.equal(userStop().stdout, '');
  assert.equal(runner().status, 0);
});
