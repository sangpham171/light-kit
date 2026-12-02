// Executable checks for confirmed project rules.
// Each `confirmed` row of `.light-kit/rules.md` must have `.light-kit/rule-checks/<id>.mjs`, which exports either
//   files: string[]                                  globs the check applies to (default: every file), and
//   check({ path, text }) => [{ line, message }]     the violations found in one file (may be async), or
//   manual: '<reason>'                               why no file content can reveal the rule (reviewers check it).
// The checks run on the files the current task changed, so old code is not pulled into the task.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { matchesAny } from './glob.mjs';
import { realish } from './paths.mjs';
import { activeRequests, currentRequest } from './specs.mjs';

export const RULES_FILE = '.light-kit/rules.md';
export const CHECKS_DIR = '.light-kit/rule-checks';
// The checks themselves quote what they look for, and the installed kit is not the project's code.
const NEVER_CHECKED = ['.light-kit/rule-checks/**', '.light-kit/hooks/**', '**/.git/**', '**/node_modules/**'];

const cellsOf = (line) => line.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/`/g, ''));

// Ids of the confirmed rules, read from every table whose header has `ID` and `State` columns.
// A missing or malformed file yields no rule: a broken table must never crash a hook.
export function confirmedRules(dir) {
  let text = '';
  try { text = readFileSync(join(dir, RULES_FILE), 'utf8'); } catch { return []; }
  const ids = new Set();
  let cols = null;
  for (const line of text.split('\n')) {
    if (!line.trim().startsWith('|')) { cols = null; continue; }
    const cells = cellsOf(line);
    if (!cols) {
      const id = cells.findIndex((c) => /^id$/i.test(c)), state = cells.findIndex((c) => /^state$/i.test(c));
      if (id >= 0 && state >= 0) cols = { id, state };
      continue;
    }
    if (/^R-\d+$/.test(cells[cols.id] ?? '') && /^confirmed$/i.test(cells[cols.state] ?? '')) ids.add(cells[cols.id]);
  }
  return [...ids];
}

export const checkFile = (dir, id) => join(dir, CHECKS_DIR, `${id}.mjs`);
export const missingChecks = (dir) => confirmedRules(dir).filter((id) => !existsSync(checkFile(dir, id)));

const git = (dir, ...args) => spawnSync('git', args, { cwd: dir, encoding: 'utf8', timeout: 10000, maxBuffer: 64 * 1024 * 1024 });
// NUL-separated output, so names with spaces, quotes or non-ASCII characters come back as they are.
const paths = (r) => (r.status === 0 ? r.stdout.split('\0').filter(Boolean) : []);

// Files the task changed, relative to `dir`: everything that differs from the active request's
// `base_commit` (committed, staged or not) plus untracked files; without a request, from HEAD.
// `note` says when the request's base could not be used. null when `dir` is not a git repository.
export function changedFiles(dir) {
  if (git(dir, 'rev-parse', '--is-inside-work-tree').status !== 0) return null;
  const req = currentRequest(activeRequests(dir));
  const verify = (rev) => git(dir, 'rev-parse', '-q', '--verify', `${rev}^{commit}`).status === 0;
  const declared = req?.base_commit && req.base_commit !== 'none' ? req.base_commit : '';
  const usable = /^[0-9a-f]{7,40}$/i.test(declared) && verify(declared);
  const base = usable ? declared : verify('HEAD') ? 'HEAD' : '';
  const note = declared && !usable ? `base_commit ${declared} of request ${req.name} is not a commit here; checked only uncommitted changes.` : '';
  const files = new Set(paths(git(dir, 'ls-files', '-z', '--others', '--exclude-standard')));
  const tracked = base ? git(dir, 'diff', '-z', '--name-only', '--relative', base) : git(dir, 'ls-files', '-z', '--cached');
  for (const f of paths(tracked)) files.add(f);
  return { files: [...files].filter((f) => existsSync(join(dir, f))), note };
}

// Every file of the project: the repository's files, or a walk that skips hidden and dependency folders.
export function allFiles(dir) {
  const r = git(dir, 'ls-files', '-z', '--cached', '--others', '--exclude-standard');
  if (r.status === 0) return paths(r).filter((f) => existsSync(join(dir, f)));
  const out = [];
  const walk = (d) => {
    let entries = [];
    try { entries = readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (e.name.startsWith('.') || e.name === 'node_modules') continue;
      const full = join(d, e.name);
      if (e.isDirectory()) walk(full);
      else if (e.isFile()) out.push(relative(dir, full).split(sep).join('/'));
    }
  };
  walk(dir);
  return out;
}

// A path given on the command line or by a hook, as a project-relative path; '' when outside the project.
export function projectPath(dir, file, cwd = dir) {
  const rel = relative(realish(dir), realish(resolve(cwd, file)));
  return rel.startsWith('..') || resolve(rel) === rel ? '' : rel.split(sep).join('/');
}

const readText = (file) => {
  try {
    if (!statSync(file).isFile()) return null;
    const text = readFileSync(file, 'utf8');
    return text.includes('\0') ? null : text; // binary
  } catch { return null; }
};

// Run the confirmed rules' checks on `files` (project-relative). Never throws: a check that fails to
// load, has the wrong shape or throws is reported as a problem of its own rule.
export async function runChecks(dir, files) {
  const rules = confirmedRules(dir);
  const missing = [], manual = [], problems = [];
  let checked = 0;
  for (const id of rules) {
    const file = checkFile(dir, id);
    const self = `${CHECKS_DIR}/${id}.mjs`;
    if (!existsSync(file)) { missing.push(id); continue; }
    let mod;
    try { mod = await import(pathToFileURL(file).href); } catch (e) { problems.push({ rule: id, path: self, line: 0, message: `check does not load: ${e.message}` }); continue; }
    if (typeof mod.manual === 'string' && mod.manual.trim()) { manual.push(id); continue; }
    if (typeof mod.check !== 'function') { problems.push({ rule: id, path: self, line: 0, message: 'exports neither check() nor a manual reason' }); continue; }
    const globs = Array.isArray(mod.files) && mod.files.some((g) => typeof g === 'string' && g) ? mod.files.filter((g) => typeof g === 'string' && g) : ['**'];
    for (const path of files) {
      if (!matchesAny(globs, path) || matchesAny(NEVER_CHECKED, path)) continue;
      const text = readText(join(dir, path));
      if (text === null) continue;
      checked += 1;
      let found;
      try { found = await mod.check({ path, text }); } catch (e) { problems.push({ rule: id, path, line: 0, message: `check threw: ${e?.message ?? e}` }); continue; }
      for (const p of Array.isArray(found) ? found : []) {
        const message = String(p?.message ?? p ?? '').trim() || 'violation';
        problems.push({ rule: id, path, line: Math.max(0, Math.trunc(Number(p?.line)) || 0), message });
      }
    }
  }
  return { rules, missing, manual, problems, checked };
}

export const formatReport = ({ missing = [], problems = [] }) => [
  ...missing.map((id) => `${id} is confirmed but has no check: write ${CHECKS_DIR}/${id}.mjs (see the light-rules skill)`),
  ...problems.map((p) => `${p.rule} ${p.path}${p.line ? `:${p.line}` : ''} ${p.message}`),
].join('\n');
