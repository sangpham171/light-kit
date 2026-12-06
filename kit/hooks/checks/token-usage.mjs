import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, isAbsolute, join } from 'node:path';
import { subagentRecord, writerOf } from '../lib/subagents.mjs';
import { wroteRange } from '../lib/runs.mjs';
import { deltaUsage, formatCount, formatDuration, formatUsage, parseDuration, parseUsage, totalUsage, usageFromCopilot, usageFromTranscript } from '../lib/usage.mjs';

// Request artifacts carry a `usage:` entry in their header. After an artifact is written, read how much
// the client processed in this session and fill the step's entry in place, so the agent has nothing to
// copy. An artifact without a `usage:` entry still gets the old informational message.
// Clients with a readable session record (Claude Code, Copilot in VS Code) are counted; Cursor and
// Codex keep `unknown`.

const ARTIFACT = /(?:^|\/)specs\/([^/]+)\/(\d\d-[^/]+)\.md$/;
// A brainstorm map carries the same header; its `usage:` list has one `round-N` row per round plus `total`.
const MAP = /(?:^|\/)brainstorms\/(\d{4}-\d\d-\d\d-[^/]+)\.md$/;
const MAP_SLUG = /^\d{4}-\d\d-\d\d-[^/]+$/;
const STATE = '.light-kit/usage.json';
// User-level install in a project that has not run `init`: keep the state in the kit folder, one file per
// project, so reporting never creates `.light-kit/` in the project (which would look like an `init`).
const USER_STATE = '.light-kit/state';
const ZERO = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, calls: 0, timeMs: 0 };
// Bumped when the counting changes. A file from an older version restarts: comparing figures on
// different scales (each response counted twice, or input that folded in cache reads) would attribute
// a whole step to the wrong bucket. Version 3 splits cache reads and writes out of input.
const STATE_VERSION = 3;

const abs = (ctx, file) => (isAbsolute(file) ? file : join(ctx.cwd, file));

const statePath = (ctx) => {
  if (ctx.kitEnabled) return join(ctx.scope, STATE);
  const key = createHash('sha1').update(ctx.root).digest('hex').slice(0, 12);
  return join(ctx.kitHome, USER_STATE, `usage-${basename(ctx.root)}-${key}.json`);
};

// The artifact header carries a `usage:` entry: a single block with the step's `tokens` and `time`,
// or, in the conclusion which covers every step, one `- step:` row per step.
// Artifacts written before the move carry a trailing `## Token usage` section instead.
const headerOf = (text) => text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
const usageRows = (text) => {
  const lines = headerOf(text).split('\n');
  const start = lines.findIndex((line) => /^usage:\s*$/.test(line));
  if (start === -1) return [];
  const body = lines.slice(start + 1);
  const first = body.find((line) => line.trim());
  if (!first?.startsWith('- ')) return [body.join('\n')]; // one block: the artifact's own step
  return body.join('\n').split(/\n(?=\s*- )/).filter((b) => /^\s*- /.test(b));
};
const section = (text) => text.split(/^## /m).find((p) => p.startsWith('Token usage')) ?? '';
// Both fields must be present: a duration when the transcript carries timestamps, `unknown` when it does not.
const filledTime = (value, timeKnown) => /^\d/.test(value) || (!timeKnown && /^unknown\b/i.test(value));
const legacyTokensFilled = (body) => /\bTokens?:\s*\d/i.test(body) || /\|\s*\d[\d,]*\s*\|/.test(body);
const legacyTimeFilled = (body, timeKnown) => {
  const line = body.match(/^Time:\s*(.+)$/im);
  if (line) return filledTime(line[1].trim(), timeKnown);
  // Read the Time column from the header: a table without one is unfilled, even when its last cell is
  // a number. Rows are matched to the header's width, so 5-column and 7-column tables both work.
  const table = [...body.matchAll(/^\|(.+)\|\s*$/gm)].map(([, r]) => r.split('|').map((c) => c.trim()));
  const header = table.find((cells) => cells.some((c) => /^time$/i.test(c)));
  if (!header) return false;
  const index = header.findIndex((c) => /^time$/i.test(c));
  return table.some((cells) => cells.length === header.length && filledTime(cells[index], timeKnown));
};
// Only artifacts without a header `usage:` entry reach this: the header path is rewritten above.
const legacyFilled = (text, timeKnown) => {
  const body = section(text);
  return legacyTokensFilled(body) && legacyTimeFilled(body, timeKnown);
};
const timeOf = (u) => (u.timed ? formatDuration(u.timeMs) : 'unknown');

const headerUsage = (text) => headerOf(text).split('\n').some((line) => /^usage:\s*$/.test(line));

// The header lines of the `usage:` entry: from its line to the next unindented key or the end, without the
// blank lines before that key. A list item at column 0 belongs to the entry; only a mapping key ends it.
function usageSpan(lines) {
  const start = lines.findIndex((line) => /^usage:\s*$/.test(line));
  if (start === -1) return null;
  const isKey = (line) => /^\S/.test(line) && !/^-\s/.test(line);
  let end = start + 1;
  while (end < lines.length && !isKey(lines[end])) end++;
  while (end > start + 1 && !lines[end - 1].trim()) end--;
  return { start, end };
}

// Replace the header's `usage:` entry, from its line to the next unindented key or the closing `---`,
// and leave every other header line and the body exactly as they were. Blank lines before the next key
// stay where they are, so only the entry itself changes.
const rewriteUsage = (text, block) => {
  const match = text.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return null;
  const header = match[1].split('\n');
  const span = usageSpan(header);
  if (!span) return null;
  const { start, end } = span;
  const at = match.index + 4;
  return text.slice(0, at)
    + [...header.slice(0, start), ...block, ...header.slice(end)].join('\n')
    + text.slice(at + match[1].length);
};

// The file is user-editable: every brainstorm row is rebuilt from known fields, and a key that is not a map
// slug or a round number (`__proto__` included) is dropped, so a malformed value never throws or pollutes.
const FIELDS = ['input', 'output', 'cacheRead', 'cacheWrite', 'calls', 'timeMs'];
const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const cleanRow = (row) => {
  if (!isObject(row)) return null;
  const out = {};
  for (const k of FIELDS) out[k] = Number.isFinite(Number(row[k])) ? Number(row[k]) : 0;
  out.timed = row.timed === true;
  if (row.callsUnknown === true) out.callsUnknown = true;
  return out;
};
const cleanBrainstorms = (value) => {
  const out = {};
  if (!isObject(value)) return out;
  for (const [slug, map] of Object.entries(value)) {
    if (!MAP_SLUG.test(slug) || !isObject(map)) continue;
    const rounds = {};
    for (const [n, row] of Object.entries(isObject(map.rounds) ? map.rounds : {})) {
      const clean = /^\d+$/.test(n) ? cleanRow(row) : null;
      if (clean) rounds[n] = clean;
    }
    out[slug] = { rounds };
  }
  return out;
};

// Requests: an entry that is not an object, or a name that reaches the prototype, is dropped; its steps are
// kept only when they are objects, so adding a delta can never write into a number or a string (F-1.3).
const UNSAFE = new Set(['__proto__', 'constructor', 'prototype']);
const cleanRequests = (value) => {
  const out = {};
  if (!isObject(value)) return out;
  for (const [name, entry] of Object.entries(value)) {
    if (UNSAFE.has(name) || !isObject(entry)) continue;
    const steps = {};
    for (const [step, row] of Object.entries(isObject(entry.steps) ? entry.steps : {})) if (!UNSAFE.has(step) && isObject(row)) steps[step] = row;
    out[name] = { ...entry, steps };
  }
  return out;
};

const readState = (file) => {
  try {
    const s = JSON.parse(readFileSync(file, 'utf8'));
    if (s.version !== STATE_VERSION) return { sessions: {}, requests: {}, brainstorms: {} };
    return { sessions: isObject(s.sessions) ? s.sessions : {}, requests: cleanRequests(s.requests), brainstorms: cleanBrainstorms(s.brainstorms), ...(typeof s.callsSince === 'string' ? { callsSince: s.callsSince } : {}) };
  } catch { return { sessions: {}, requests: {}, brainstorms: {} }; }
};

const saveState = (file, state) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({ version: STATE_VERSION, ...state }, null, 2) + '\n');
};

const yamlRow = (id, u, time) => `  - step: ${id}\n    tokens: ${formatUsage(u)}\n    time: ${time}`;
const yamlBlock = (u, time) => `  tokens: ${formatUsage(u)}\n  time: ${time}`;
const rows = (steps) => Object.entries(steps)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([id, u]) => yamlRow(id, u, timeOf(u)))
  .join('\n');

// Add one write's delta to a step's (or a round's) running totals.
function addDelta(totals, delta, callsMissing) {
  totals.input = (Number(totals.input) || 0) + delta.input;
  totals.output = (Number(totals.output) || 0) + delta.output;
  totals.cacheRead = (Number(totals.cacheRead) || 0) + delta.cacheRead;
  totals.cacheWrite = (Number(totals.cacheWrite) || 0) + delta.cacheWrite;
  // Model calls explain a step's cost: many calls, or few calls each re-reading a large context.
  // Kept in the state file only, so the artifact header keeps the format other tools parse.
  // A step that already held tokens without a call count started before calls were counted: its count
  // stays incomplete, and the report shows no calls for it rather than too few.
  if (callsMissing || totals.calls === undefined) totals.callsUnknown = true;
  totals.calls = (Number(totals.calls) || 0) + delta.calls;
  if (delta.timeKnown) {
    totals.timeMs = (Number(totals.timeMs) || 0) + delta.timeMs;
    totals.timed = true;
  }
  return totals;
}

// ---------- brainstorm maps ----------
// The round a write belongs to: the last `## Round N` heading of the body (the header is skipped); none → 1.
const bodyOf = (text) => text.replace(/^---\n[\s\S]*?\n---/, '');
// Offsets of the last round's section in the whole text: from its heading to the next `## ` heading or the
// end; a body without round headings is all round 1.
const lastRoundSpan = (text) => {
  const body = bodyOf(text);
  const base = text.length - body.length;
  const heads = [...body.matchAll(/^## Round \d+\b.*$/gm)];
  const from = heads.length ? heads.at(-1).index : 0;
  const after = body.slice(from + (heads.length ? heads.at(-1)[0].length : 0)).search(/^## /m);
  return { start: base + from, end: after < 0 ? text.length : base + from + (heads.length ? heads.at(-1)[0].length : 0) + after };
};
const roundOf = (text) => {
  const all = [...bodyOf(text).matchAll(/^## Round (\d+)\b/gm)];
  return all.length ? Number(all.at(-1)[1]) : 1;
};
// The request the current round was run for: its `Request: specs/<slug>` line, inside the last round's
// section, naming a folder that exists next to `brainstorms/`. `none`, no line, a slug with a path in it or
// a missing folder: the round belongs to the map alone.
const requestOf = (text, mapPath) => {
  const body = bodyOf(text);
  const heads = [...body.matchAll(/^## Round \d+\b.*$/gm)];
  if (!heads.length) return '';
  const rest = body.slice(heads.at(-1).index + heads.at(-1)[0].length);
  const section = rest.split(/^## /m)[0];
  const slug = section.match(/^Request:[ \t]*specs\/(\S+?)\/?[ \t]*$/m)?.[1] ?? '';
  if (!/^[\w.-]+$/.test(slug) || /^\.+$/.test(slug)) return '';
  return existsSync(join(dirname(dirname(mapPath)), 'specs', slug)) ? slug : '';
};
const fieldOf = (block, key) => block.match(new RegExp(`^\\s*(?:-\\s+)?${key}:[ \\t]*(.*)$`, 'm'))?.[1]?.trim() ?? '';
// The header's `usage:` rows as written, one text block each with its `step:` id; null when the header
// has no `usage:` entry. A single unnamed block (the step form) holds no round and yields no rows.
function mapRows(text) {
  const lines = headerOf(text).split('\n');
  const span = usageSpan(lines);
  if (!span) return null;
  const { start, end } = span;
  const blocks = [];
  for (const line of lines.slice(start + 1, end)) {
    if (/^\s*- /.test(line)) blocks.push([line]);
    else if (blocks.length) blocks[blocks.length - 1].push(line);
  }
  return blocks.map((b) => b.join('\n')).map((block) => ({ id: fieldOf(block, 'step'), text: block }));
}
const roundNumber = (id) => Number(id.match(/^round-(\d+)$/)?.[1] ?? NaN);
// The new list: every row kept as written except the current round's, rounds in numeric order, other rows
// after them, and `total` recomputed from the rows' own figures (a row without figures adds nothing).
function mapList(rows, round, row) {
  const id = `round-${round}`;
  const kept = rows.filter((r) => r.id !== id && r.id !== 'total');
  const rounds = [...kept.filter((r) => Number.isFinite(roundNumber(r.id))), { id, text: row }]
    .sort((a, b) => roundNumber(a.id) - roundNumber(b.id));
  const others = kept.filter((r) => !Number.isFinite(roundNumber(r.id)));
  const listed = [...rounds, ...others];
  const sum = { ...ZERO };
  let timed = false;
  for (const r of listed) {
    const u = parseUsage(fieldOf(r.text, 'tokens'));
    if (u) for (const k of ['input', 'cacheRead', 'cacheWrite', 'output']) sum[k] += u[k];
    const ms = parseDuration(fieldOf(r.text, 'time'));
    if (ms !== null) { sum.timeMs += ms; timed = true; }
  }
  return [...listed.map((r) => r.text), yamlRow('total', sum, timed ? formatDuration(sum.timeMs) : 'unknown')].join('\n');
}

function mapWrite({ ctx, hit, text, state, stateFile, delta, callsMissing }) {
  // Charge the round only for a write that landed in it (R-024): a typo fix in the preamble or an earlier
  // round charges nothing, and the state is not saved, so the session baseline stays and the use goes to
  // the next artifact written.
  const span = lastRoundSpan(text);
  if (!wroteRange(ctx.input, text, span.start, span.end)) return null;
  const slug = hit.map[1];
  const round = roundOf(text);
  const rows = mapRows(text);
  const id = `round-${round}`;
  const map = (state.brainstorms[slug] ??= { rounds: {} });
  if (!map.rounds[round]) {
    // No record of this round (a new round, or the state was reset): start from the figures its row already
    // holds, so a reset never drops what the header recorded.
    const seed = rows?.find((r) => r.id === id);
    const u = seed ? parseUsage(fieldOf(seed.text, 'tokens')) : null;
    const ms = seed ? parseDuration(fieldOf(seed.text, 'time')) : null;
    map.rounds[round] = { ...ZERO, ...(u ?? {}), timeMs: ms ?? 0, timed: ms !== null, ...(u ? { callsUnknown: true } : {}) };
  }
  const totals = addDelta(map.rounds[round], delta, callsMissing);
  // A round run for a request is part of that request's work: its delta also goes to the request's
  // `brainstorm` step, so the conclusion lists it. A malformed request record is left alone.
  const request = requestOf(text, hit.path);
  const entry = request ? (state.requests[request] ??= { steps: {} }) : null;
  const attributed = isObject(entry) && isObject(entry.steps);
  if (attributed) addDelta((entry.steps.brainstorm ??= { ...ZERO, timed: false }), delta, callsMissing);
  saveState(stateFile, state);
  const row = yamlRow(id, totals, timeOf(totals)).replace('\n', attributed ? `\n    request: ${request}\n` : '\n');
  const message = () => ({
    message: [
      `Token usage — brainstorm ${slug}, ${id}`,
      `This write: ${formatUsage(delta)} · time ${delta.timeKnown ? formatDuration(delta.timeMs) : 'unknown'}`,
      `Add a \`usage:\` list to the header of ${hit.rel}, one row per round plus the total:`,
      `usage:\n${mapList(rows ?? [], round, row)}`,
      'Write `unknown` when the client exposes no usage or time.',
    ].join('\n'),
  });
  if (!rows) return message();
  const next = rewriteUsage(text, ['usage:', ...mapList(rows, round, row).split('\n')]);
  if (next === null) return message();
  try {
    if (next !== text) writeFileSync(hit.path, next);
  } catch { return message(); }
  return null;
}

export default {
  id: 'token-usage',
  events: ['post-tool'],
  run(ctx, cfg = {}) {
    if (ctx.tool.kind !== 'write') return null; // a spec artifact is enough: no `init` needed
    if (ctx.client !== 'claude' && ctx.client !== 'copilot') return null;
    const hit = ctx.files.map((f) => ({ path: abs(ctx, f), rel: ctx.rel(f).replace(/\\/g, '/') }))
      .map((f) => ({ ...f, match: f.rel.match(ARTIFACT), map: f.rel.match(MAP) }))
      .find((f) => f.match || f.map);
    if (!hit) return null;

    const payload = ctx.payload ?? {};
    const session = payload.session_id ?? payload.sessionId ?? '';
    const transcript = payload.transcript_path ?? payload.transcriptPath ?? '';
    // Inside a subagent Claude Code names it (agent_id): the write is charged from that subagent's own record,
    // never the main one. An id that is invalid or has no record leaves the header unfilled.
    const { subagent } = writerOf(ctx); // agent_type without agent_id: a main-session write
    let current;
    if (subagent) {
      const record = subagentRecord(ctx);
      if (!record) return null;
      current = usageFromTranscript(record);
    } else if (ctx.client === 'claude') {
      if (!transcript) return null;
      current = usageFromTranscript(transcript);
    } else {
      if (!session) return null;
      // VS Code sends its own Copilot transcript path, which holds no token figures; the usage lives in
      // the session's own record, found by session id.
      const stamp = typeof payload.timestamp === 'string' ? Date.parse(payload.timestamp) : Number(payload.timestamp);
      current = usageFromCopilot(session, { now: Number.isFinite(stamp) ? stamp : Date.now() });
      if (!current) return null;
    }
    if (!current.calls) return null;

    let text = '';
    try { text = readFileSync(hit.path, 'utf8'); } catch { return null; }

    // One baseline per session, and one per subagent of it (`<session>:<agent id>`): everything since the
    // previous snapshot belongs to this step. Copilot sessions share an id space with nothing else, so their
    // key is namespaced. A subagent's first baseline is zero: its record starts with its own run.
    const stateFile = statePath(ctx);
    const state = readState(stateFile);
    const sessionKey = ctx.client === 'copilot' ? `copilot:${session}` : subagent ? `${session || transcript}:${ctx.agentId}` : (session || transcript);
    const baseline = state.sessions[sessionKey] ?? ZERO;
    const delta = deltaUsage(current, baseline);
    // A baseline saved before calls were counted has none: its session's earlier calls are not this step's,
    // and the step's count is incomplete from then on.
    const callsMissing = baseline.calls === undefined;
    if (callsMissing) delta.calls = 0;
    state.callsSince ??= new Date().toISOString().slice(0, 10);
    state.sessions[sessionKey] = {
      input: current.input, output: current.output,
      cacheRead: current.cacheRead, cacheWrite: current.cacheWrite,
      calls: current.calls, timeMs: current.timeMs,
    };

    if (hit.map) return mapWrite({ ctx, hit, text, state, stateFile, delta, callsMissing });

    const [, request, step] = hit.match;
    // Every model call re-reads the whole session. A request that starts in a session already carrying a
    // large context pays for it on each of its calls, so its first artifact gets one note.
    const threshold = Number.isFinite(cfg.freshSessionContext) ? cfg.freshSessionContext : 100_000;
    const freshSession = !state.requests[request] && threshold > 0 && Number(current.lastContext) >= threshold
      ? `Token use: this session already carries ${formatCount(current.lastContext)} tokens of context, and every model call of request ${request} re-reads it. Once the request's artifacts hold what the earlier conversation established, suggest to the user to continue in a fresh session (\`/clear\` or a new chat).`
      : '';
    state.requests[request] ??= { steps: {} };
    const totals = addDelta((state.requests[request].steps[step] ??= { ...ZERO, timed: false }), delta, callsMissing);
    saveState(stateFile, state);

    const steps = state.requests[request].steps;
    const stepList = Object.values(steps);
    const requestTotal = stepList.reduce((a, u) => ({
      input: a.input + (Number(u.input) || 0),
      output: a.output + (Number(u.output) || 0),
      cacheRead: a.cacheRead + (Number(u.cacheRead) || 0),
      cacheWrite: a.cacheWrite + (Number(u.cacheWrite) || 0),
    }), { ...ZERO });
    const requestTimed = stepList.some((u) => u.timed);
    const requestTimeMs = stepList.reduce((a, u) => a + (u.timed ? Number(u.timeMs) || 0 : 0), 0);
    const where = usageRows(text).length
      ? `In ${hit.rel}, set the \`usage:\` block`
      : `Add a \`usage:\` block to the header of ${hit.rel}`;
    const requestTime = requestTimed ? formatDuration(requestTimeMs) : 'unknown';
    // The conclusion holds every step, so the single-step suggestion would be wrong there.
    const conclusion = step === '60-conclusion';
    const message = () => ({
      message: [
        ...(freshSession ? [freshSession] : []),
        `Token usage — ${request}, step ${step}`,
        `This write: ${formatUsage(delta)} · time ${delta.timeKnown ? formatDuration(delta.timeMs) : 'unknown'}`,
        `Step total: ${formatUsage(totals)} · time ${timeOf(totals)}`,
        `Request total: ${formatUsage(requestTotal)} · time ${requestTime}`,
        conclusion
          ? `In ${hit.rel}, fill the \`usage:\` list with the rows below.`
          : `${where}:\n${yamlBlock(totals, timeOf(totals))}`,
        conclusion ? 'Use one row per step plus the total row:' : 'Rows for 60-conclusion.md, one per step plus the total row:',
        rows(steps),
        yamlRow('total', requestTotal, requestTime),
        'Write `unknown` when the client exposes no usage or time.',
      ].join('\n'),
    });

    if (headerUsage(text)) {
      const block = conclusion
        // The conclusion holds every recorded step, so it gets one row each plus the request total.
        ? ['usage:', ...rows(steps).split('\n'), ...yamlRow('total', requestTotal, requestTime).split('\n')]
        : ['usage:', ...yamlBlock(totals, timeOf(totals)).split('\n')];
      const next = rewriteUsage(text, block);
      if (next === null) return message();
      try {
        if (next !== text) writeFileSync(hit.path, next);
      } catch { return message(); }
      return freshSession ? { message: freshSession } : null;
    }

    if (legacyFilled(text, delta.timeKnown)) return freshSession ? { message: freshSession } : null;
    return message();
  },
};
