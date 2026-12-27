import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Per-request counts of agent and skill calls. The JSON file is the source of truth; the Markdown
// table beside it is rendered from it, so a reader gets a table and a tool gets exact numbers.
// Readers are best-effort like `usage.mjs`: a missing or corrupt file starts empty, never throws.

export const JSON_FILE = 'agent-skill-usage.json';
export const MD_FILE = 'agent-skill-usage.md';
export const VERSION = 1;
export const NO_REQUEST = '(no request)';
// Enough recent call ids to absorb a client re-delivering the same event; no id ever repeats after that.
const RECENT_LIMIT = 200;
const FORK_LIMIT = 500;
// Names that would reach an object's prototype when used as a key; never counted (R-020).
const UNSAFE_NAMES = new Set(['__proto__', 'constructor', 'prototype']);

const normalize = (v) => String(v ?? '').toLowerCase().replace(/[^a-z]/g, '');
const AGENT_TOOLS = new Set(['task', 'agent', 'subagent', 'runsubagent', 'delegatetoagent', 'delegate']);
const SKILL_TOOLS = new Set(['skill', 'skills', 'invokeskill', 'runskill']);
const NAME_KEYS = {
  agent: ['subagent_type', 'subagentType', 'agent_name', 'agentName', 'agent', 'type', 'name'],
  skill: ['skill', 'skill_name', 'skillName', 'name'],
};

const cleanName = (value) => {
  const name = String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
  return name || 'unknown';
};

// Which agent or skill a tool call ran, if any. Claude Code uses `Agent` (older builds: `Task`) with
// `subagent_type`, and `Skill` with `skill`; other clients keep their own tool name, so the input
// shape is the fallback. Any other tool returns null.
export function callOf(tool, input) {
  const key = normalize(tool);
  let kind = AGENT_TOOLS.has(key) ? 'agent' : SKILL_TOOLS.has(key) ? 'skill' : '';
  if (!kind && input && typeof input === 'object') {
    if (typeof input.subagent_type === 'string' || typeof input.subagentType === 'string') kind = 'agent';
    else if (typeof input.skill === 'string' || typeof input.skill_name === 'string' || typeof input.skillName === 'string') kind = 'skill';
  }
  if (!kind) return null;
  const value = NAME_KEYS[kind].map((k) => input?.[k]).find((v) => typeof v === 'string' && v.trim());
  return { kind, name: cleanName(value) };
}

const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

// A row from an older or hand-edited file is repaired to this shape, so a stray value can never make
// recordCall or the renderer throw: an unreadable state restarts empty instead of failing every call.
const rowOf = (row) => isObject(row)
  ? {
    first: typeof row.first === 'string' ? row.first : '',
    last: typeof row.last === 'string' ? row.last : '',
    agents: isObject(row.agents) ? row.agents : {},
    skills: isObject(row.skills) ? row.skills : {},
    ...(isObject(row.session) && { session: row.session }),
    ...(isObject(row.unconfirmed) && { unconfirmed: row.unconfirmed }),
  }
  : null;

// Until this time, `agents` also counted roles an artifact header credited without a run; those counts
// cannot be split afterwards, so the tables say so (R-006). Null for a file that never held any.
const headerCountsUntil = (s, requests) => {
  if (s.headerCountsUntil === null) return null;
  if (typeof s.headerCountsUntil === 'string' && !Number.isNaN(Date.parse(s.headerCountsUntil))) return s.headerCountsUntil;
  return Object.keys(requests).length ? new Date().toISOString() : null;
};

export function readStats(file) {
  try {
    const s = JSON.parse(readFileSync(file, 'utf8'));
    if (s?.version !== VERSION || !isObject(s.requests)) throw new Error('unknown version');
    const requests = {};
    for (const [name, row] of Object.entries(s.requests)) {
      const repaired = rowOf(row);
      if (repaired) requests[name] = repaired;
    }
    const recent = Array.isArray(s.recent) ? s.recent.filter((id) => typeof id === 'string') : [];
    const forks = Array.isArray(s.forks) ? s.forks.filter((id) => typeof id === 'string') : [];
    // When fork counting began for this file: forks whose record is older are not counted.
    const since = typeof s.forksSince === 'string' && !Number.isNaN(Date.parse(s.forksSince)) ? s.forksSince : '';
    return { version: VERSION, recent: recent.slice(-RECENT_LIMIT), forks: forks.slice(-FORK_LIMIT), ...(since && { forksSince: since }), headerCountsUntil: headerCountsUntil(s, requests), requests };
  } catch {
    return { version: VERSION, recent: [], forks: [], headerCountsUntil: null, requests: {} };
  }
}

// Temp file plus rename: an interrupted write leaves the previous file intact, never a half file.
export function saveText(file, text) {
  const temp = `${file}.tmp-${process.pid}`;
  writeFileSync(temp, text);
  renameSync(temp, file);
}

export const saveStats = (file, stats) => saveText(file, `${JSON.stringify(stats, null, 2)}\n`);

// The same stats limited to one request, written into that request's folder: the folder carries the
// usage it caused, beside the project-wide aggregate. A derived view, so it is best-effort — a
// missing folder or a failed write is skipped, never thrown, and the aggregate stays the truth.
export function saveRequestStats(requestDir, stats, request) {
  const row = stats.requests?.[request];
  if (!row || !existsSync(requestDir)) return false;
  const view = { version: VERSION, headerCountsUntil: stats.headerCountsUntil ?? null, requests: { [request]: row } };
  try {
    saveStats(join(requestDir, JSON_FILE), view);
    saveText(join(requestDir, MD_FILE), renderTable(view, { request }));
    return true;
  } catch {
    return false;
  }
}

// Add one call. Returns false when the same tool call was already counted, so a client that delivers
// an event twice does not inflate the numbers, or when the agent, skill or request name is unsafe.
export function recordCall(stats, { kind, name, request, at, id }) {
  if (UNSAFE_NAMES.has(name) || UNSAFE_NAMES.has(request)) return false;
  if (id) {
    if (stats.recent.includes(id)) return false;
    stats.recent.push(id);
    if (stats.recent.length > RECENT_LIMIT) stats.recent.splice(0, stats.recent.length - RECENT_LIMIT);
  }
  const row = (stats.requests[request] ??= { first: at, last: at, agents: {}, skills: {} });
  row.first ||= at;
  row.last = at;
  const bag = kind === 'agent' ? (row.agents ??= {}) : (row.skills ??= {});
  bag[name] = (Number(bag[name]) || 0) + 1;
  return true;
}

// Slash-command forks already counted, by agent id. Kept apart from `recent`, which every call shares
// and which is short: a fork id that aged out of it would be counted again on a later stop.
export function recordFork(stats, id) {
  if (typeof id !== 'string' || !id) return false;
  if (!Array.isArray(stats.forks)) stats.forks = [];
  if (stats.forks.includes(id)) return false;
  stats.forks.push(id);
  if (stats.forks.length > FORK_LIMIT) stats.forks.splice(0, stats.forks.length - FORK_LIMIT);
  return true;
}

const setBag = (row, field, bag) => {
  if (JSON.stringify(row[field] ?? {}) === JSON.stringify(bag)) return false;
  if (Object.keys(bag).length) row[field] = bag; else delete row[field];
  return true;
};

// The credits in the request's artifact headers, kept apart from the observed runs in `agents`:
// `session` counts the entries whose `mode:` says the main session did the role itself; `unconfirmed`
// counts the other entries beyond the runs a call, a fork or a manual record shows for that agent.
// Both are derived from the headers each time, not accumulated, so a mode filled later or a call
// recorded after its header moves the credit. Returns whether anything changed.
export function reconcileRuns(stats, request, runs, at) {
  const session = {};
  const other = {};
  for (const run of runs) {
    if (!run?.agent || UNSAFE_NAMES.has(run.agent)) continue;
    const bag = run.mode === 'session' ? session : other;
    bag[run.agent] = (Number(bag[run.agent]) || 0) + 1; // Number: an inherited name such as `toString` reads as a function
  }
  if (UNSAFE_NAMES.has(request) || !Object.keys({ ...session, ...other }).length) return false;
  const row = stats.requests[request] ?? { first: at, last: at, agents: {}, skills: {} };
  const unconfirmed = {};
  for (const [agent, credited] of Object.entries(other)) {
    const missing = credited - (Number(row.agents?.[agent]) || 0);
    if (missing > 0) unconfirmed[agent] = missing;
  }
  const changed = [setBag(row, 'session', session), setBag(row, 'unconfirmed', unconfirmed)].some(Boolean);
  if (!changed) return false;
  row.first ||= at;
  row.last = at;
  stats.requests[request] = row;
  return true;
}

const namesOf = (requests, field) => {
  const found = new Set();
  for (const row of Object.values(requests)) for (const name of Object.keys(row?.[field] ?? {})) found.add(name);
  return [...found].sort((a, b) => a.localeCompare(b));
};

const FIELDS = [['agents', 'A'], ['session', 'R'], ['unconfirmed', '?'], ['skills', 'S']];
const count = (row, field, name) => Number(row?.[field]?.[name]) || 0;
const cell = (s) => String(s).replace(/\|/g, '\\|');

const COLUMNS = '`A:` ran as a subagent · `R:` role the main session did itself · `?:` credited by an artifact, not confirmed by a call · `S:` skill.';

const TABLE_HEAD = [
  '# Agent and skill usage',
  '',
  'How often each agent and skill ran, per request. Written by the light-kit `agent-skill-usage` hook;',
  '`agent-skill-usage.json` holds the same data in machine-readable form and is the source of truth.',
  'Safe to delete.',
  COLUMNS,
  'A command skill counts when it is run; a workflow step that does the same work counts under its agent.',
  '',
].join('\n');

// A request folder's copy is derived from the project-wide file, not the truth, and its single row
// gets a `Total` footer instead of the aggregate's `All requests`.
const requestHead = (request) => [
  '# Agent and skill usage',
  '',
  `How often each agent and skill ran for ${request}. Written by the light-kit`,
  '`agent-skill-usage` hook from `.light-kit/agent-skill-usage.json`, which is the source of truth.',
  'Safe to delete.',
  COLUMNS,
  'A command skill counts when it is run; a workflow step that does the same work counts under its agent.',
  '',
].join('\n');

const oldCountsNote = (stats) => {
  const until = stats.headerCountsUntil;
  if (!until || !Object.values(stats.requests).some((row) => row?.first && row.first < until)) return '';
  return `Before ${until.slice(0, 10)} an \`A:\` count also included roles an artifact credited without a run.\n`;
};

// The table the request asks for: one row per request, the last row the total over all requests.
// A call made before any request was active is reported as `(no request)`, not dropped.
export function renderTable(stats, { request = '' } = {}) {
  const head = `${(request ? requestHead(request) : TABLE_HEAD).trimEnd()}\n${oldCountsNote(stats)}`;
  const columns = FIELDS.flatMap(([field, label]) => namesOf(stats.requests, field).map((name) => ({ field, name, title: `${label}: ${cell(name)}` })));
  if (!columns.length) return `${head}No agent or skill calls recorded yet.\n`;
  const header = `| Request | ${columns.map((c) => c.title).join(' | ')} |`;
  const rule = `|---|${Array(columns.length).fill('---:').join('|')}|`;
  const order = Object.keys(stats.requests).filter((r) => r !== NO_REQUEST).sort((a, b) => a.localeCompare(b));
  if (NO_REQUEST in stats.requests) order.push(NO_REQUEST);
  const body = order.map((name) => `| ${cell(name)} | ${columns.map((c) => count(stats.requests[name], c.field, c.name)).join(' | ')} |`);
  const totals = columns.map((c) => Object.values(stats.requests).reduce((total, row) => total + count(row, c.field, c.name), 0));
  return [head, header, rule, ...body, `| ${request ? '**Total**' : '**All requests**'} | ${totals.join(' | ')} |`, ''].join('\n');
}
