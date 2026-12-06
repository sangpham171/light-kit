// Report a project's recorded token usage, read-only.
// node .light-kit/hooks/usage-report.mjs [--root <dir>] [--weights <input>,<cache read>,<cache write>,<output>]
//
// Reads each request's `usage:` rows (the conclusion's list, else every artifact's own block), its
// workflow from `status.md`, and the model calls per step that the `token-usage` hook keeps in
// `.light-kit/usage.json` (only the project's own state: a user-level install that keeps it under
// `~/.light-kit/state/` reports no calls). A step's model calls are the calls the client recorded since the
// previous artifact write in the session; context per call is (input + cache read + cache write) ÷ calls.
// Brainstorm maps (`brainstorms/<date>-<slug>.md`) get their own section from their `round-N` rows; a round
// run for a request is already in that request's `brainstorm` step, so the totals count requests only.
// Prints Markdown on stdout and writes nothing. The weighted cost is in
// input-token equivalents: by default input 1, cache read 0.1, cache write 1.25, output 5 (Anthropic
// list-price ratios); a client with other prices passes its own with --weights.
// Exit 0 on a report, 2 when the command itself fails.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { formatCount, parseUsage } from './lib/usage.mjs';

const fail = (message) => { console.error(`usage-report: ${message}`); process.exit(2); };
const args = process.argv.slice(2);
const value = (name) => {
  const i = args.indexOf(name);
  if (i === -1) return '';
  const v = args[i + 1];
  if (v === undefined || v.startsWith('--')) fail(`${name} needs a value`);
  return v;
};
const known = new Set(['--root', '--weights']);
const unknown = args.filter((a) => a.startsWith('--') && !known.has(a));
if (unknown.length) fail(`unknown option ${unknown.join(' ')}`);

const DEFAULT_WEIGHTS = { input: 1, cacheRead: 0.1, cacheWrite: 1.25, output: 5 };
const parseWeights = (text) => {
  if (!text) return DEFAULT_WEIGHTS;
  const parts = text.split(',').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n) || n < 0)) fail('--weights takes four numbers: input,cache read,cache write,output');
  const [input, cacheRead, cacheWrite, output] = parts;
  return { input, cacheRead, cacheWrite, output };
};
const W = parseWeights(value('--weights'));

const nearestProject = (start) => {
  for (let dir = resolve(start); ; dir = dirname(dir)) {
    if (existsSync(join(dir, 'specs')) || existsSync(join(dir, '.light-kit'))) return dir;
    if (dirname(dir) === dir) return '';
  }
};
const root = value('--root') ? resolve(value('--root')) : nearestProject(process.cwd());
if (!root || !existsSync(join(root, 'specs'))) { console.log('usage-report: no specs/ folder found; nothing to report.'); process.exit(0); }

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const read = (file) => { try { return readFileSync(file, 'utf8'); } catch { return ''; } };
const ZERO = () => ({ input: 0, cacheRead: 0, cacheWrite: 0, output: 0 });
const add = (a, b) => ({ input: a.input + b.input, cacheRead: a.cacheRead + b.cacheRead, cacheWrite: a.cacheWrite + b.cacheWrite, output: a.output + b.output });
const tokens = (u) => u.input + u.cacheRead + u.cacheWrite + u.output;
const weighted = (u) => u.input * W.input + u.cacheRead * W.cacheRead + u.cacheWrite * W.cacheWrite + u.output * W.output;
const median = (list) => {
  const s = [...list].sort((a, b) => a - b);
  if (!s.length) return 0;
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};
const pct = (part, whole) => (whole ? `${Math.round((100 * part) / whole)} %` : '—');
const k = (n) => formatCount(n);

const TOKENS = /tokens:\s*([\d,]+) input · ([\d,]+) cache read · ([\d,]+) cache write · ([\d,]+) output/;
const toUsage = (m) => ({ input: num(m[1].replace(/,/g, '')), cacheRead: num(m[2].replace(/,/g, '')), cacheWrite: num(m[3].replace(/,/g, '')), output: num(m[4].replace(/,/g, '')) });
const headerOf = (text) => text.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
// A `tokens:` value with numbers that is not the labelled shape (an older format): not counted, but reported.
let unreadable = 0;
const countUnreadable = (header) => {
  for (const line of header.split('\n')) if (/tokens:\s*\d/.test(line) && !TOKENS.test(line)) unreadable += 1;
};

// Steps of one request: the conclusion's `- step:` rows, then each other artifact's own block for a step the
// conclusion does not list (its rows come from the hook's state, which can restart and miss earlier steps).
function stepsOf(dir, files) {
  const steps = {};
  const conclusion = files.find((f) => /^60-.*\.md$/.test(f));
  if (conclusion) {
    const header = headerOf(read(join(dir, conclusion)));
    countUnreadable(header);
    for (const block of header.split(/\n(?=\s*- step:)/)) {
      const id = block.match(/^\s*- step:\s*(\S+)/)?.[1];
      const m = block.match(TOKENS);
      if (id && id !== 'total' && m) steps[id] = toUsage(m);
    }
  }
  for (const f of files.filter((name) => /^\d\d-.*\.md$/.test(name) && name !== conclusion)) {
    const id = f.replace(/\.md$/, '');
    if (steps[id]) continue;
    const header = headerOf(read(join(dir, f)));
    countUnreadable(header);
    const m = header.match(TOKENS);
    if (m) steps[id] = toUsage(m);
  }
  return steps;
}

// Model calls per step, as the token-usage hook recorded them; a step without a number has none recorded.
const STATE_FILE = join(root, '.light-kit/usage.json');
const state = (() => { try { return JSON.parse(read(STATE_FILE)); } catch { return {}; } })();
const stateSteps = (slug) => {
  const steps = state?.requests?.[slug]?.steps;
  return steps && typeof steps === 'object' && !Array.isArray(steps) ? steps : {};
};
function callsOf(slug) {
  const steps = Object.values(stateSteps(slug)).filter((s) => s && typeof s === 'object');
  // Recorded only from the version that counts calls; a step that began before it has an incomplete count.
  if (!steps.length || steps.some((s) => !Number.isFinite(s.calls) || s.callsUnknown)) return null;
  const calls = steps.reduce((a, s) => a + s.calls, 0);
  if (!calls) return null;
  const context = steps.reduce((a, s) => a + num(s.input) + num(s.cacheRead) + num(s.cacheWrite), 0);
  return { calls, perCall: context / calls };
}

const list = (dir, opts) => { try { return readdirSync(dir, opts); } catch (e) { fail(`cannot read ${dir}: ${e.message}`); } };

// Brainstorm maps: one entry per dated map with recorded rounds. The `total` row is recomputed, never read.
// A round run for a request (`request: <slug>` on its row) is also summed per request: a request whose
// headers list no `brainstorm` step gets it from here, so the round counts once in the totals (F-1.2).
const roundUsage = (row) => parseUsage(row.match(/^\s*tokens:[ \t]*(.*)$/m)?.[1]);
function readMaps() {
  const dir = join(root, 'brainstorms');
  const maps = [];
  const byRequest = {};
  if (!existsSync(dir)) return { maps, byRequest };
  for (const f of list(dir).filter((name) => /^\d{4}-\d\d-\d\d-.+\.md$/.test(name)).sort()) {
    const header = headerOf(read(join(dir, f)));
    countUnreadable(header);
    const rows = header.split(/\n(?=\s*- step:)/).filter((b) => /^\s*- step:\s*round-\d+\b/.test(b));
    let usage = ZERO();
    let inRequest = ZERO();
    for (const row of rows) {
      const u = roundUsage(row);
      if (!u) continue;
      usage = add(usage, u);
      const request = row.match(/^\s*request:[ \t]*([\w.-]+)[ \t]*$/m)?.[1];
      if (!request) continue;
      inRequest = add(inRequest, u);
      byRequest[request] = add(Object.hasOwn(byRequest, request) ? byRequest[request] : ZERO(), u);
    }
    if (tokens(usage)) maps.push({ name: f.replace(/\.md$/, ''), rounds: rows.length, usage, inRequest });
  }
  return { maps, byRequest };
}
const { maps, byRequest } = readMaps();

const requests = [];
let folders = 0;
for (const entry of list(join(root, 'specs'), { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  folders += 1;
  const dir = join(root, 'specs', entry.name);
  const files = list(dir);
  const steps = stepsOf(dir, files);
  if (!steps.brainstorm && Object.hasOwn(byRequest, entry.name)) steps.brainstorm = byRequest[entry.name];
  const total = Object.values(steps).reduce(add, ZERO());
  if (!tokens(total)) continue;
  const workflow = read(join(dir, 'status.md')).match(/^workflow:\s*([\w-]+)/m)?.[1] ?? 'unknown';
  requests.push({ slug: entry.name, workflow, steps, total, calls: callsOf(entry.name) });
}

const brainstorms = maps.length
  ? ['## Brainstorms', '', 'Rounds run for a request (`request:` on the row) are counted in that request\'s `brainstorm` step and in the totals above, once: from the request\'s own `brainstorm` row when its headers have one, otherwise from these rows; the rest is counted only here.', '',
    '| Map | Rounds | Tokens | Weighted | In a request |', '|---|---|---|---|---|',
    ...maps.map((m) => `| ${m.name} | ${m.rounds} | ${k(tokens(m.usage))} | ${k(weighted(m.usage))} | ${k(tokens(m.inRequest))} |`), '']
  : [];

const out = [];
out.push(`# Token usage report`, '');
out.push(`Requests with recorded usage: ${requests.length} of ${folders}. Weighted cost is in input-token equivalents: input ${W.input} · cache read ${W.cacheRead} · cache write ${W.cacheWrite} · output ${W.output}.`, '');
if (unreadable) out.push(`Usage rows in an older format, not counted: ${unreadable}.`, '');
if (!requests.length) { console.log([...out, ...brainstorms].join('\n')); process.exit(0); }

const all = requests.reduce((a, r) => add(a, r.total), ZERO());
const allW = weighted(all);
out.push('## Totals', '', '| Tokens | Weighted | Input | Cache read | Cache write | Output |', '|---|---|---|---|---|---|');
out.push(`| ${k(tokens(all))} | ${k(allW)} | ${k(all.input)} | ${k(all.cacheRead)} | ${k(all.cacheWrite)} | ${k(all.output)} |`, '');
out.push('## Share of weighted cost by component', '', '| Input | Cache read | Cache write | Output |', '|---|---|---|---|');
out.push(`| ${pct(all.input * W.input, allW)} | ${pct(all.cacheRead * W.cacheRead, allW)} | ${pct(all.cacheWrite * W.cacheWrite, allW)} | ${pct(all.output * W.output, allW)} |`, '');

const byStep = {};
for (const r of requests) for (const [id, u] of Object.entries(r.steps)) {
  const key = /^\d\d-/.test(id) ? id.slice(0, 2) : id; // older headers name the step instead of numbering it
  byStep[key] = { name: byStep[key]?.name ?? id, usage: add(byStep[key]?.usage ?? ZERO(), u) };
}
out.push('## By step', '', '| Step | Tokens | Share of weighted cost |', '|---|---|---|');
for (const key of Object.keys(byStep).sort()) out.push(`| ${byStep[key].name} | ${k(tokens(byStep[key].usage))} | ${pct(weighted(byStep[key].usage), allW)} |`);
out.push('');

const byWorkflow = {};
for (const r of requests) (byWorkflow[r.workflow] ??= []).push(r);
out.push('## By workflow (medians per request)', '', '| Workflow | Requests | Tokens | Weighted |', '|---|---|---|---|');
for (const [name, list] of Object.entries(byWorkflow).sort()) out.push(`| ${name} | ${list.length} | ${k(median(list.map((r) => tokens(r.total))))} | ${k(median(list.map((r) => weighted(r.total))))} |`);
out.push('');

const withCalls = requests.filter((r) => r.calls);
out.push('## Context per model call', '');
if (withCalls.length) {
  out.push(`Requests with recorded calls: ${withCalls.length}. Median calls per request: ${k(median(withCalls.map((r) => r.calls.calls)))}; median context per call: ${k(median(withCalls.map((r) => r.calls.perCall)))} tokens.`);
} else if (!existsSync(STATE_FILE)) {
  out.push('No calls to report: `.light-kit/usage.json` does not exist in this project (a user-level install keeps it under `~/.light-kit/state/`).');
} else {
  out.push('No request has recorded model calls yet.');
}
const since = typeof state.callsSince === 'string' ? ` since ${state.callsSince}` : '';
out.push(`Calls are counted by the \`token-usage\` hook${since}; a request with a step recorded before that shows — (its history is not rebuilt).`, '');

out.push('## Top requests by weighted cost', '', '| Request | Workflow | Tokens | Weighted | Calls | Context per call |', '|---|---|---|---|---|---|');
for (const r of [...requests].sort((a, b) => weighted(b.total) - weighted(a.total)).slice(0, 10)) {
  out.push(`| ${r.slug} | ${r.workflow} | ${k(tokens(r.total))} | ${k(weighted(r.total))} | ${r.calls ? k(r.calls.calls) : '—'} | ${r.calls ? k(r.calls.perCall) : '—'} |`);
}
if (brainstorms.length) out.push('', ...brainstorms);
console.log(out.join('\n'));
