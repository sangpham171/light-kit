import { closeSync, existsSync, lstatSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { activeRequests, currentRequest, listProjectDirs, listRequests } from '../lib/specs.mjs';
import { runsOf } from '../lib/runs.mjs';
import { blocksPrompt } from './redact-prompt-secrets.mjs';
import { JSON_FILE, MD_FILE, NO_REQUEST, callOf, readStats, reconcileAgents, recordCall, recordFork, renderTable, saveRequestStats, saveStats, saveText } from '../lib/usage-stats.mjs';

// How often each agent and skill ran, per request. One count per agent or skill call, against the
// request the session is working on (a call before a request exists goes to `(no request)`).
// Writes `.light-kit/agent-skill-usage.json` (source of truth) and the rendered table beside it, plus
// the same pair inside the request's own `specs/<NNN-slug>/` folder for every real request.
//
// A tool call is not the only record of a use. An agent role the session performed itself leaves no
// call, but the artifact it writes credits it in its `runs:` header; a skill applied by reading its
// installed `SKILL.md` leaves that read (by a read tool or a shell command), and a `/light-<skill>`
// command the user types leaves only the prompt. Both are counted, and a count never falls, so a call or a
// manual `record-usage` already counted is not counted twice. On stop, every tracked or active
// request is reconciled once more, so a header written by a client the hook does not see is caught.
// A skill run as a fork on Claude Code leaves no call either: its agent is counted from the session's
// `subagents/*.meta.json` (see `countForks`), from the first scan on (`forksSince`); older forks and
// `backfill-usage` imports are not.
//
// Silent and never blocking, like `tool-log`; unmanaged projects are left untouched.

const ARTIFACT = /(^|\/)specs\/([^/]+)\/(\d\d-[^/]+\.md)$/;
const SKILL_FILE = /(^|\/)\.(?:claude|github|copilot|agents)\/skills\/(light-[a-z0-9-]+)\/SKILL\.md$/i;
const SPEC_REF = /specs\/([A-Za-z0-9][\w.-]*)/g;
// A command the user typed: `/light-<skill>` opening the prompt, or the tag a client writes when it
// expands the command. A mention inside a sentence is not a run.
const TYPED_COMMAND = /^\s*\/(light-[a-z0-9-]+)(?=\s|$)/;
const EXPANDED_COMMAND = /^\s*(?:<command-message>[^<]*<\/command-message>\s*)?<command-name>\/?(light-[a-z0-9-]+)<\/command-name>/;
const SKILL_DIRS = ['.claude', '.github', '.copilot', '.agents'];
// A shell read of an installed skill file: the path anywhere in a segment run by a reading command.
const SHELL_SKILL_FILE = /\.(?:claude|github|copilot|agents)\/skills\/(light-[a-z0-9-]+)\/SKILL\.md(?![\w.~-])/g;
// Commands that show a file's text. A search (`grep`, `rg`) finds a phrase; it does not apply the skill.
const READERS = new Set(['cat', 'sed', 'head', 'tail', 'less', 'more', 'bat', 'nl', 'awk', 'view']);

// Same working-request rule as `tool-log`: a statusless folder is a leftover, not a request.
const workingRequest = (ctx) => currentRequest(
  activeRequests(ctx.scope, ctx.root).filter((r) => existsSync(join(r.home, 'specs', r.name, 'status.md'))),
);

// The project folder that owns the stats: the active request's project when there is one, else the
// current scope. A user-level install in a project without `.light-kit` writes nothing.
const statsDir = (ctx, request) => {
  if (request?.home && existsSync(join(request.home, '.light-kit'))) return join(request.home, '.light-kit');
  return ctx.kitEnabled ? join(ctx.scope, '.light-kit') : '';
};

const real = (path) => { try { return realpathSync(path); } catch { return resolve(path); } };
const roots = (ctx) => {
  const seen = new Set();
  return [ctx.scope, ctx.root, ...listProjectDirs(ctx.root)].filter(Boolean).filter((path) => {
    const key = real(path);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const within = (home, path) => {
  const rel = relative(home, path);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
};

// A request the call itself names: agent and skill prompts usually write `specs/<NNN-slug>`. Only an
// active request qualifies, and the most frequently named one wins, so a passing reference cannot
// capture the call when the session is working on another request. Two workspace projects can share
// a slug, so the project that contains the working folder wins a tie, then the first root (scope).
const namedRequest = (ctx, input) => {
  const text = ['prompt', 'description', 'args'].map((k) => input?.[k]).filter((v) => typeof v === 'string').join('\n');
  if (!text) return null;
  const active = activeRequests(...roots(ctx));
  if (!active.length) return null;
  const counts = new Map();
  // A sentence-ending period is not part of the slug.
  for (const match of text.matchAll(SPEC_REF)) {
    const name = match[1].replace(/[.-]+$/, '');
    if (name) counts.set(name, (counts.get(name) || 0) + 1);
  }
  let best = null;
  let score = 0;
  for (const request of active) {
    const count = counts.get(request.name);
    if (!count) continue;
    const ranked = count * 2 + (within(request.home, ctx.cwd) ? 1 : 0);
    if (ranked > score) { best = { home: request.home, name: request.name }; score = ranked; }
  }
  return best;
};

// The request whose artifact a written path belongs to: `.../specs/<name>/NN-*.md`.
const requestOfFile = (ctx, file) => {
  const rel = ctx.rel(file).replace(/\\/g, '/');
  const match = rel.match(ARTIFACT);
  if (!match) return null;
  const abs = file.startsWith('/') ? file : resolve(ctx.cwd, file);
  const home = dirname(dirname(dirname(abs)));
  return existsSync(join(home, 'specs', match[2])) ? { home, name: match[2] } : null;
};

const writtenRequest = (ctx) => {
  for (const file of ctx.files) {
    const request = requestOfFile(ctx, file);
    if (request) return request;
  }
  return null;
};

// A skill applied by reading its installed file. The kit source (`kit/skills/`) does not count: it is
// edited, not applied.
const skillRead = (ctx) => {
  if (ctx.tool.kind !== 'read') return null;
  for (const file of ctx.files) {
    const match = ctx.rel(file).replace(/\\/g, '/').match(SKILL_FILE);
    if (match) return { kind: 'skill', name: match[2] };
  }
  return null;
};

// The skill a prompt runs, when the name is an installed skill (project or user level) and the
// prompt reaches the agent: a prompt the secret check blocks never runs its command.
const installed = (ctx, name) => [...new Set([ctx.root, ctx.scope, ctx.kitHome, homedir()].filter(Boolean))]
  .some((home) => SKILL_DIRS.some((dir) => existsSync(join(home, dir, 'skills', name, 'SKILL.md'))));

const promptCommand = (ctx, cfg) => {
  const prompt = typeof ctx.prompt === 'string' ? ctx.prompt : '';
  const name = (prompt.match(TYPED_COMMAND) ?? prompt.match(EXPANDED_COMMAND))?.[1];
  if (!name || blocksPrompt(ctx, cfg)) return null;
  return installed(ctx, name) ? { kind: 'skill', name } : null;
};

// The skills a shell command reads, each once. A segment counts when its command word is a reader
// (not `sed -i`); a redirect target is written, not read, so it is removed first.
const shellReads = (ctx) => {
  if (ctx.tool.kind !== 'shell' || !ctx.command) return [];
  const names = new Set();
  for (const segment of ctx.command.split(/&&|\|\||[;|\n]/)) {
    const words = segment.replace(/\d?>>?\s*\S+/g, ' ').trim().split(/\s+/);
    while (words.length && (/^[A-Za-z_][A-Za-z0-9_]*=/.test(words[0]) || words[0] === 'sudo')) words.shift();
    const command = (words[0] ?? '').split('/').pop();
    if (!READERS.has(command)) continue;
    if (command === 'sed' && words.some((w) => /^-[a-zA-Z]*i/.test(w) || w.startsWith('--in-place'))) continue;
    for (const match of words.join(' ').matchAll(SHELL_SKILL_FILE)) names.add(match[1]);
  }
  return [...names].filter((name) => installed(ctx, name)).map((name) => ({ kind: 'skill', name }));
};

const artifactFiles = (home, name) => {
  try { return readdirSync(join(home, 'specs', name)).filter((f) => /^\d\d-[^/]+\.md$/.test(f)); } catch { return []; }
};

// Parse only the header; the file is read once and `runsOf` stops at its first `usage:` line.
const runsIn = (home, name) => artifactFiles(home, name).flatMap((file) => {
  try { return runsOf(readFileSync(join(home, 'specs', name, file), 'utf8')); } catch { return []; }
});

const writeStats = (dir, stats) => {
  mkdirSync(dir, { recursive: true });
  saveStats(join(dir, JSON_FILE), stats);
  saveText(join(dir, MD_FILE), renderTable(stats));
};

const count = (ctx, call, request, at, id) => {
  const dir = statsDir(ctx, request);
  if (!dir) return;
  const stats = readStats(join(dir, JSON_FILE));
  if (!recordCall(stats, { ...call, request: request?.name ?? NO_REQUEST, at, id })) return;
  try { writeStats(dir, stats); } catch { /* best-effort: never reach the client */ }
  if (request) saveRequestStats(join(request.home, 'specs', request.name), stats, request.name);
};

// A skill run as a fork (`context: fork` in a Claude skill) leaves no `Agent` call: only a
// `<session>/subagents/agent-<id>.meta.json`. An `Agent`-tool spawn writes one too, but with its
// `toolUseId`, and is already counted by that call; a meta file without it is a fork. Counted once per
// agent id (kept in `forks`), against the request its prompt names, else the working request.
// Claude only; every path and value comes from the payload or the client's files, so each is checked
// and anything unexpected is skipped silently.
const META_FILE = /^agent-([A-Za-z0-9_-]+)\.meta\.json$/;
const AGENT_NAME = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$/;
const FIRST_LINE_BYTES = 64 * 1024;
const META_BYTES = 64 * 1024;

const subagentsDir = (ctx) => {
  const path = ctx.payload?.transcript_path;
  if (ctx.client !== 'claude' || typeof path !== 'string' || !isAbsolute(path) || !path.endsWith('.jsonl') || !existsSync(path)) return '';
  return join(path.slice(0, -'.jsonl'.length), 'subagents');
};

// The fork's task: the first line of its transcript, read no further than 64 KB.
const forkPrompt = (file) => {
  let fd;
  try {
    if (!lstatSync(file).isFile()) return '';
    fd = openSync(file, 'r');
    const buffer = Buffer.alloc(FIRST_LINE_BYTES);
    const text = buffer.toString('utf8', 0, readSync(fd, buffer, 0, FIRST_LINE_BYTES, 0));
    const content = JSON.parse(text.split('\n')[0])?.message?.content;
    if (typeof content === 'string') return content;
    return Array.isArray(content) ? content.map((b) => (typeof b?.text === 'string' ? b.text : '')).join('\n') : '';
  } catch { return ''; } finally { if (fd !== undefined) try { closeSync(fd); } catch { /* ignore */ } }
};

const forksOf = (ctx) => {
  const dir = subagentsDir(ctx);
  if (!dir) return [];
  let names = [];
  try { names = readdirSync(dir); } catch { return []; }
  const found = [];
  for (const name of names) {
    const id = name.match(META_FILE)?.[1];
    if (!id) continue;
    // A regular file of at most 64 KB: a symlink, a directory or a huge record is not read.
    let meta, mtime;
    try {
      const info = lstatSync(join(dir, name));
      if (!info.isFile() || info.size > META_BYTES) continue;
      mtime = info.mtimeMs;
      meta = JSON.parse(readFileSync(join(dir, name), 'utf8'));
    } catch { continue; }
    if (!meta || typeof meta !== 'object' || Array.isArray(meta) || 'toolUseId' in meta) continue;
    if (typeof meta.agentType !== 'string' || !AGENT_NAME.test(meta.agentType)) continue;
    found.push({ id, name: meta.agentType, mtime, file: join(dir, `agent-${id}.jsonl`) });
  }
  return found;
};

const countFork = (ctx, fork, at) => {
  const request = namedRequest(ctx, { prompt: forkPrompt(fork.file) }) ?? workingRequest(ctx);
  const dir = statsDir(ctx, request);
  if (!dir) return;
  try {
    const stats = readStats(join(dir, JSON_FILE));
    if (stats.forks.includes(fork.id)) return;
    // No baseline yet (first scan after install or reinstall): forks before now are history (R-006).
    const fresh = !stats.forksSince;
    if (fresh) stats.forksSince = at;
    const counted = fork.mtime >= Date.parse(stats.forksSince)
      && recordCall(stats, { kind: 'agent', name: fork.name, request: request?.name ?? NO_REQUEST, at, id: '' });
    if (counted) recordFork(stats, fork.id);
    if (!counted && !fresh) return;
    writeStats(dir, stats);
    if (counted && request) saveRequestStats(join(request.home, 'specs', request.name), stats, request.name);
  } catch { /* best-effort: never reach the client */ }
};

// Before any header is reconciled: a fork counted after a header crediting the same agent would add
// one on top of it, since counts never fall.
// The first scan records `forksSince` in the working request's stats even when no fork exists yet, so
// a fork in the first turn after install is counted at the next scan.
const baseline = (ctx, at) => {
  const dir = statsDir(ctx, workingRequest(ctx));
  if (!dir) return;
  try {
    const stats = readStats(join(dir, JSON_FILE));
    if (stats.forksSince) return;
    stats.forksSince = at;
    writeStats(dir, stats);
  } catch { /* best-effort: never reach the client */ }
};

const countForks = (ctx, at) => {
  if (!subagentsDir(ctx)) return;
  // A fork counted in any project's stats is skipped before its transcript is read: in a workspace the
  // request it resolves to can move to another project between stops.
  const known = new Set();
  for (const home of roots(ctx)) for (const id of readStats(join(home, '.light-kit', JSON_FILE)).forks) known.add(id);
  for (const fork of forksOf(ctx)) if (!known.has(fork.id)) countFork(ctx, fork, at);
  baseline(ctx, at);
};

const reconcile = (ctx, request, at) => {
  if (!request) return false;
  const dir = statsDir(ctx, request);
  if (!dir) return false;
  const runs = runsIn(request.home, request.name);
  if (!runs.length) return false;
  try {
    const stats = readStats(join(dir, JSON_FILE));
    if (!reconcileAgents(stats, request.name, runs, at)) return false;
    writeStats(dir, stats);
    saveRequestStats(join(request.home, 'specs', request.name), stats, request.name);
    return true;
  } catch { return false; } // best-effort: a failed write must never reach the client
};

// On stop, catch what no tool event reached: a header written by a client or subagent whose calls the
// hook did not see. Only requests already tracked or still active are reconciled, so the mechanism
// does not invent history for requests that predate it (R-006).
const reconcileAll = (ctx, at) => {
  for (const home of roots(ctx)) {
    const dir = join(home, '.light-kit');
    if (!existsSync(dir)) continue;
    try {
      const stats = readStats(join(dir, JSON_FILE));
      const changed = [];
      for (const request of listRequests(home)) {
        const tracked = Object.prototype.hasOwnProperty.call(stats.requests, request.name);
        const active = request.understood && request.state !== 'done'
          && existsSync(join(home, 'specs', request.name, 'status.md'));
        if (!tracked && !active) continue;
        if (reconcileAgents(stats, request.name, runsIn(home, request.name), at)) changed.push(request.name);
      }
      if (!changed.length) continue;
      writeStats(dir, stats);
      for (const name of changed) saveRequestStats(join(home, 'specs', name), stats, name);
    } catch { /* one unreadable or unwritable home must not stop the others */ }
  }
};

export default {
  id: 'agent-skill-usage',
  events: ['prompt', 'post-tool', 'stop'],
  run(ctx, cfg) {
    const at = new Date().toISOString();
    if (ctx.event === 'stop') { countForks(ctx, at); reconcileAll(ctx, at); return null; }
    if (ctx.event === 'prompt') {
      const call = promptCommand(ctx, cfg);
      // A prompt carries no tool-call id; the client fires the hook once per prompt.
      if (call) count(ctx, call, namedRequest(ctx, { prompt: ctx.prompt }) ?? workingRequest(ctx), at, '');
      return null;
    }

    const call = callOf(ctx.tool.name, ctx.input) ?? skillRead(ctx);
    const reads = call ? [] : shellReads(ctx);
    const request = call || reads.length ? namedRequest(ctx, ctx.input) ?? workingRequest(ctx) : null;
    const id = ctx.payload?.tool_use_id ?? ctx.payload?.toolUseId ?? '';
    if (call) count(ctx, call, request, at, id);
    // One shell call can read several skills: each gets its own id, so a re-delivery counts none twice.
    for (const read of reads) count(ctx, read, request, at, id && `${id}#${read.name}`);

    // Reconcile the request the call served and the request whose artifact was just written: a
    // subagent's header arrives with the `Agent` call, the session's own role with the artifact.
    const targets = [request, writtenRequest(ctx)].filter(Boolean);
    if (targets.length) countForks(ctx, at);
    const seen = new Set();
    for (const target of targets) {
      const key = `${target.home}\u0000${target.name}`;
      if (seen.has(key)) continue;
      seen.add(key);
      reconcile(ctx, target, at);
    }
    return null;
  },
};
