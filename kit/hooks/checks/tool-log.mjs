import { appendFileSync, existsSync, lstatSync, mkdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { loadConfig } from '../lib/config.mjs';
import { commitPaths, currentBranch, isProtectedBranch, isUnmerged, statusEntries } from '../lib/git.mjs';
import { resultOf } from '../lib/result.mjs';
import { redact } from '../lib/secrets.mjs';
import { activeRequests, currentRequest, listProjectDirs } from '../lib/specs.mjs';

// One append-only Markdown log per project: `specs/tool-log.md` collects the calls made before a
// request folder exists, then moves into `specs/<NNN-slug>/tool-log.md` on the call that creates the
// folder. From then on the request folder holds the whole trail. On stop, whatever log is still
// uncommitted is committed, so the log never lingers in the working tree. A row is written when a call
// ends, or when the runner blocks it. Silent by design: it writes
// or commits and never changes the agent's exit code. Tool output is never stored, shell commands are
// redacted, and a call that writes a log itself adds no row.
const FILE = 'tool-log.md';
const COMMIT_MESSAGE = 'chore(spec): record tool-call logs';
const LOG_PATH = /(^|\/)specs\/(?:[^/]+\/)?tool-log\.md$/;
const TABLE = '| Time | Client | Tool | Kind | Target | Result |\n|---|---|---|---|---|---|\n';
const HEADER = [
  '# Tool call log',
  '',
  'Appended by the light-kit `tool-log` hook: one row per tool call the client reports or a safety hook',
  'blocks, newest last. A call that is refused, or cancelled while it runs, may leave no row.',
  'Calls made before a request folder exists stay in `specs/tool-log.md` and move into the request',
  'folder when it is created. Targets are the edited files, or the shell command with recognised secret',
  'formats redacted. Tool output is not stored. `Result` is what the client reported: `ok` means the tool succeeded, not that the work is',
  'right. Safe to delete.',
  '',
  TABLE,
].join('\n');
// Opens the second table of a log whose rows began before results were recorded.
const RESULTS_BEGIN = [
  'Results are recorded from here on; the rows above have none. `Result` is what the client reported:',
  '`ok` means the tool succeeded, not that the work is right.',
].join('\n');
const CELL = 200;
const COMMAND = 4000;
const ROW = /^\| \d{4}-\d\d-\d\dT/;

const same = (a, b) => resolve(a) === resolve(b);
const sharedLog = (home) => join(home, 'specs', FILE);
const requestLog = (r) => join(r.home, 'specs', r.name, FILE);
const hasStatus = (r) => existsSync(join(r.home, 'specs', r.name, 'status.md'));

// The request folder a written path belongs to: `specs/<name>/...` -> { home, name }.
const folderOf = (ctx, file) => {
  for (let dir = dirname(resolve(ctx.cwd, file)); dirname(dir) !== dir; dir = dirname(dir)) {
    if (basename(dirname(dir)) === 'specs') return { home: dirname(dirname(dir)), name: basename(dir) };
  }
  return null;
};

const stamp = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
const cell = (value) => String(value ?? '')
  .replace(/\s+/g, ' ')
  .replace(/\|/g, '\\|')
  .trim()
  .slice(0, CELL);

// A log from before the `Result` column gets a second table under its old one. Appending it, instead of
// editing the old header, cannot lose a row that another call writes at the same moment.
const appendRows = (file, rows) => {
  if (!existsSync(file)) {
    mkdirSync(dirname(file), { recursive: true });
    appendFileSync(file, HEADER);
  }
  const current = readFileSync(file, 'utf8');
  const newline = !current || current.endsWith('\n') ? '' : '\n';
  appendFileSync(file, `${newline}${current.includes(TABLE.split('\n')[0]) ? '' : `\n${RESULTS_BEGIN}\n\n${TABLE}`}${rows.join('\n')}\n`);
};

// The shared log moves into the request folder on its first row, merging if that folder already logged.
const moveShared = (from, to) => {
  if (!existsSync(from)) return;
  if (!existsSync(to)) {
    mkdirSync(dirname(to), { recursive: true });
    renameSync(from, to);
    return;
  }
  const rows = readFileSync(from, 'utf8').split('\n').filter((l) => ROW.test(l));
  if (rows.length) appendRows(to, rows);
  rmSync(from);
};

const commitsDisabled = (dir) => {
  try { return /^Mode:\s*off\b/im.test(readFileSync(join(dir, '.light-kit', 'project-profile.md'), 'utf8')); } catch { return false; }
};

// On stop, commit the tool logs still uncommitted in the project and in each workspace project.
// Only log paths are committed; a failure stays silent so the agent is never blocked.
const commitLogs = (ctx, cfg) => {
  const seen = new Set();
  for (const dir of new Set([ctx.root, ...listProjectDirs(ctx.root)])) {
    if (!existsSync(join(dir, 'specs'))) continue;
    if (commitsDisabled(dir) || (dir !== ctx.root && commitsDisabled(ctx.root))) continue;
    const { root, entries } = statusEntries(dir);
    if (!root || seen.has(root)) continue; // not a repository, or an earlier project covered it
    seen.add(root);
    // An unresolved merge or rebase owns the index: leave it untouched.
    if (entries.some((e) => isUnmerged(e.code))) continue;
    const logs = [...new Set(entries.map((e) => e.path))].filter((p) => LOG_PATH.test(p));
    if (!logs.length) continue;
    const branch = currentBranch(root);
    if (!branch) continue; // no commit yet, or a detached HEAD
    const dirCfg = dir === ctx.root ? cfg : loadConfig(ctx.layersFor(dir));
    if (isProtectedBranch(root, branch, dirCfg.protectedBranches)) continue;
    commitPaths(root, logs, COMMIT_MESSAGE);
  }
};

// Only the start of a command is kept, so redaction reads a bounded part of it. The word at the cut is
// dropped, because half a secret is no longer recognised as one.
const shown = (command, patterns) => redact(command.length > COMMAND ? command.slice(0, COMMAND).replace(/\S*$/, '') : command, patterns);

// A pipe or a link in the log's place could block the hook forever.
const writable = (file) => { const s = lstatSync(file, { throwIfNoEntry: false }); return !s || s.isFile(); };

const record = (ctx, cfg, result) => {
  // Only a write that happened can open a request folder.
  const written = ctx.event === 'post-tool' ? ctx.files.map((f) => folderOf(ctx, f)).find(Boolean) : undefined;
  // A statusless folder is a leftover, not a request being worked on: it must not capture the shared log.
  const active = currentRequest(activeRequests(ctx.scope, ctx.root).filter(hasStatus));
  const request = written ?? active;
  const logs = [sharedLog(ctx.scope), request ? requestLog(request) : '']
    .concat(request && request.home !== ctx.scope ? sharedLog(request.home) : [])
    .filter(Boolean);
  if (ctx.files.some((f) => logs.some((l) => same(resolve(ctx.cwd, f), l)))) return;
  if (!logs.every(writable)) return;
  const target = ctx.files.length ? ctx.files.map((f) => ctx.rel(f)).join(', ') : shown(ctx.command, cfg.extraSecretPatterns);
  const line = `| ${stamp()} | ${cell(ctx.client)} | ${cell(ctx.tool.name) || '-'} | ${ctx.tool.kind} | ${cell(target) || '-'} | ${result} |`;
  if (request) {
    moveShared(sharedLog(request.home), requestLog(request));
    appendRows(requestLog(request), [line]);
    return;
  }
  // At user level an unmanaged project gets no `specs/` folder invented for it.
  if (!ctx.kitEnabled && !existsSync(join(ctx.scope, 'specs'))) return;
  appendRows(sharedLog(ctx.scope), [line]);
};

export default {
  id: 'tool-log',
  events: ['post-tool', 'post-tool-failure', 'stop'],
  run(ctx, cfg) {
    if (ctx.event === 'stop') { commitLogs(ctx, cfg); return null; }
    const result = resultOf(ctx);
    if (result) record(ctx, cfg, result);
    return null;
  },
  // Called by the runner once it has refused a call: that call never runs, so no later event reports it.
  onBlocked(ctx, cfg, checks) { record(ctx, cfg, `blocked (${checks.join(', ')})`); },
};
