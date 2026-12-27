import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { install } from '../tools/install.mjs';
import { CLIENT_NAMES } from '../tools/build.mjs';

// Task 2 of specs/066-runs-model-effort: the runs-fill check. Written from the task goals before the code exists.
const REL = 'specs/001-x/40-plan.md';
const line = (o) => JSON.stringify(o) + '\n';
const turn = (model) => line({ type: 'assistant', message: { model, usage: { input_tokens: 1, output_tokens: 1 } } });
const entry = (agent, model, thinking, level = 'medium', mode = '') => '  - agent: ' + agent + '\n' + (mode ? '    mode: ' + mode + '\n' : '') + '    model: ' + model + '\n    thinking: ' + thinking + '\n    level: ' + level + '\n';
const artifact = (...entries) => '---\nstep: plan\nruns:\n' + entries.join('') + '---\n\n# Plan\n\nBody mentions model: unknown and thinking: unknown and stays as it is.\n';
const OBSERVED = 'claude-sub-9';
const MAIN = 'claude-main-1';

function project(config) {
  const dir = mkdtempSync(join(tmpdir(), 'light-kit-runs-fill-'));
  install(dir, CLIENT_NAMES);
  if (config) writeFileSync(join(dir, '.light-kit/hooks.config.json'), JSON.stringify(config));
  mkdirSync(join(dir, 'specs/001-x'), { recursive: true });
  writeFileSync(join(dir, 'specs/001-x/10-understanding.md'), '# u');
  writeFileSync(join(dir, 'specs/001-x/status.md'), '---\nworkflow: direct\nstep: plan\nstate: in-progress\n---\n');
  return dir;
}
// A Claude session: <dir>/sess.jsonl (main record) and <dir>/sess/subagents/ (one record and meta per subagent).
function session(dir, { subagents = {}, metas = {} } = {}) {
  const transcript = join(dir, 'sess.jsonl');
  writeFileSync(transcript, turn('claude-main-0') + turn(MAIN));
  const folder = join(dir, 'sess', 'subagents');
  mkdirSync(folder, { recursive: true });
  for (const [id, body] of Object.entries(subagents)) writeFileSync(join(folder, 'agent-' + id + '.jsonl'), body);
  for (const [id, agentType] of Object.entries(metas)) writeFileSync(join(folder, 'agent-' + id + '.meta.json'), JSON.stringify({ agentType }));
  return transcript;
}
const subRecord = turn('claude-sub-1') + turn(OBSERVED);
function post(dir, payload, { client = 'claude', file = REL, content } = {}) {
  const abs = join(dir, file);
  if (content !== undefined) { mkdirSync(dirname(abs), { recursive: true }); writeFileSync(abs, content); }
  // A Write carries the whole file it wrote: the content on disk.
  let written = '';
  try { written = readFileSync(abs, 'utf8'); } catch { /* no file */ }
  const r = spawnSync('node', [join(dir, '.light-kit/hooks/run.mjs'), '--client', client, '--event', 'post-tool'], {
    cwd: dir, input: JSON.stringify({ cwd: dir, tool_name: 'Write', tool_input: { file_path: file, content: written }, session_id: 's1', ...payload }), encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: '' },
  });
  // Claude's post-tool output is JSON: the message is read from its decoded additionalContext as well as raw.
  let context = '';
  try { context = JSON.parse(r.stdout).hookSpecificOutput?.additionalContext ?? ''; } catch { /* not JSON: raw text only */ }
  return { code: r.status, text: (r.stdout || '') + (r.stderr || '') + context, file: readFileSync(abs, 'utf8') };
}
const subCall = (transcript, extra = {}) => ({ transcript_path: transcript, agent_id: 'a1', agent_type: 'light-developer', effort: { level: 'high' }, ...extra });

// One valid subagent write, used as the positive control of every negative case.
const control = () => {
  const dir = project();
  const transcript = session(dir, { subagents: { a1: subRecord }, metas: { a1: 'light-developer' } });
  const before = artifact(entry('light-developer', 'unknown', 'unknown'));
  const r = post(dir, subCall(transcript), { content: before });
  assert.equal(r.file, artifact(entry('light-developer', OBSERVED, 'high', 'medium', 'subagent')), 'control: the valid write is filled');
  return { dir, transcript };
};

test('subagent write: fills unknown or empty model and thinking of the last matching entry from its own record and effort', () => {
  const dir = project();
  // Main record says MAIN, the subagent record says OBSERVED: a wrong source fails. Earlier entries must stay as they are.
  const transcript = session(dir, { subagents: { a1: subRecord }, metas: { a1: 'light-developer' } });
  const before = artifact(
    entry('light-developer', 'claude-first', 'low'),
    entry('light-developer', 'unknown', 'unknown'),
    entry('light-tester', 'unknown', 'unknown'),
    entry('light-developer', '', ''),
  );
  const r = post(dir, subCall(transcript), { content: before });
  assert.equal(r.code, 0);
  const expected = artifact(
    entry('light-developer', 'claude-first', 'low'),
    entry('light-developer', 'unknown', 'unknown'),
    entry('light-tester', 'unknown', 'unknown'),
    entry('light-developer', OBSERVED, 'high', 'medium', 'subagent'),
  );
  assert.equal(r.file, expected);
  assert.doesNotMatch(r.text, /runs-fill/); // a fill is silent
});

test('subagent write: a namespaced agent_type matches the entry named by the part after the last colon', () => {
  const dir = project();
  const transcript = session(dir, { subagents: { a1: subRecord }, metas: { a1: 'ns:light-tester' } });
  const before = artifact(entry('light-tester', 'unknown', 'unknown'), entry('light-other', 'unknown', 'unknown'));
  const r = post(dir, subCall(transcript, { agent_type: 'ns:light-tester' }), { content: before });
  assert.equal(r.file, artifact(entry('light-tester', OBSERVED, 'high', 'medium', 'subagent'), entry('light-other', 'unknown', 'unknown')));
});

test('main-session write: fills the last entry when its agent ran no subagent, not when a meta names that agent', () => {
  const main = { transcript_path: null, effort: { level: 'medium' } };
  // No subagent for light-product-owner in this session: filled with the main record's model and effort.
  const a = project();
  const ta = session(a, { subagents: { z1: subRecord }, metas: { z1: 'light-developer' } });
  const before = artifact(entry('light-developer', 'claude-first', 'low'), entry('light-product-owner', 'unknown', 'unknown'));
  const filled = post(a, { ...main, transcript_path: ta }, { content: before });
  assert.equal(filled.file, artifact(entry('light-developer', 'claude-first', 'low'), entry('light-product-owner', MAIN, 'medium', 'medium', 'session')));
  // Same file, but a meta names the last entry's agent: the entry may belong to a subagent, so it stays unknown.
  const b = project();
  const tb = session(b, { subagents: { z1: subRecord }, metas: { z1: 'light-product-owner' } });
  const kept = post(b, { ...main, transcript_path: tb }, { content: before });
  assert.equal(kept.file, before);
  assert.equal(kept.code, 0);
});

test('a written non-unknown value is never changed; the message names file, agent, field and both values, JSON-quoted', () => {
  const dir = project();
  const transcript = session(dir, { subagents: { a1: subRecord }, metas: { a1: 'light-developer' } });
  // model differs from the record (mismatch), thinking is unknown (still filled).
  const before = artifact(entry('light-developer', 'x-written', 'unknown'));
  const r = post(dir, subCall(transcript), { content: before });
  assert.equal(r.file, artifact(entry('light-developer', 'x-written', 'high', 'medium', 'subagent')));
  assert.ok(r.text.includes('runs-fill: ' + REL + ' entry light-developer: model is "x-written", the client record says "' + OBSERVED + '"'), r.text);
  // A written value equal to the observed one is silent.
  const same = post(dir, subCall(transcript), { content: artifact(entry('light-developer', OBSERVED, 'high')) });
  assert.equal(same.file, artifact(entry('light-developer', OBSERVED, 'high', 'medium', 'subagent')));
  assert.doesNotMatch(same.text, /runs-fill/);
  // A thinking mismatch is reported the same way, and a quote in the written value is escaped, not raw.
  const t = post(dir, subCall(transcript), { content: artifact(entry('light-developer', OBSERVED, 'say "hi"')) });
  assert.equal(t.file, artifact(entry('light-developer', OBSERVED, 'say "hi"', 'medium', 'subagent')));
  assert.ok(t.text.includes('thinking is "say \\"hi\\"", the client record says "high"'), t.text);
});

// Each case must leave the file unchanged with no message and no crash; each is paired with the positive control above.
const NEGATIVE = [
  ['no subagent record for the id', (c) => post(c.dir, subCall(c.transcript, { agent_id: 'nope' }))],
  ['no entry for the agent_type', (c) => post(c.dir, subCall(c.transcript, { agent_type: 'light-nobody' }))],
  ['an agent_type with a bad shape', (c) => post(c.dir, subCall(c.transcript, { agent_type: 'light-developer\n- agent: x' }))],
  ['a traversal agent_id (a record exists at the target)', (c) => {
    writeFileSync(join(c.dir, 'sess', 'x.jsonl'), subRecord);
    writeFileSync(join(c.dir, 'sess', 'subagents', 'agent-..x.jsonl'), subRecord);
    return post(c.dir, subCall(c.transcript, { agent_id: '../x' }));
  }],
  ['a symlinked record', (c) => {
    writeFileSync(join(c.dir, 'real.jsonl'), subRecord);
    symlinkSync(join(c.dir, 'real.jsonl'), join(c.dir, 'sess', 'subagents', 'agent-ln.jsonl'));
    return post(c.dir, subCall(c.transcript, { agent_id: 'ln' }));
  }],
  ['a malformed record', (c) => {
    writeFileSync(join(c.dir, 'sess', 'subagents', 'agent-a1.jsonl'), '{not json\n{"type":\n');
    return post(c.dir, subCall(c.transcript));
  }],
  ['a record with only <synthetic> turns', (c) => {
    writeFileSync(join(c.dir, 'sess', 'subagents', 'agent-a1.jsonl'), turn('<synthetic>'));
    return post(c.dir, subCall(c.transcript));
  }],
  ['a model with a newline in the record (review F-1.4)', (c) => {
    writeFileSync(join(c.dir, 'sess', 'subagents', 'agent-a1.jsonl'), turn('claude-x\n    thinking: injected'));
    return post(c.dir, subCall(c.transcript));
  }],
  ['a model id with a space in the record (review F-1.4)', (c) => {
    writeFileSync(join(c.dir, 'sess', 'subagents', 'agent-a1.jsonl'), turn('claude x'));
    return post(c.dir, subCall(c.transcript));
  }],
  ['no effort in the hook input', (c) => post(c.dir, subCall(c.transcript, { effort: undefined }))],
  ['an effort with a newline', (c) => post(c.dir, subCall(c.transcript, { effort: { level: 'high\nmodel: injected' } }))],
  ['the copilot client', (c) => post(c.dir, subCall(c.transcript), { client: 'copilot' })],
  ['the cursor client', (c) => post(c.dir, subCall(c.transcript), { client: 'cursor' })],
  ['the codex client', (c) => post(c.dir, subCall(c.transcript), { client: 'codex' })],
  ['a file that is not an artifact', (c) => post(c.dir, subCall(c.transcript), { file: 'docs/notes.md', content: artifact(entry('light-developer', 'unknown', 'unknown')) })],
  ['a Bash tool call', (c) => post(c.dir, { ...subCall(c.transcript), tool_name: 'Bash', tool_input: { command: 'echo > ' + REL } })],
];
for (const [name, act] of NEGATIVE) {
  test('no change, no message, no crash: ' + name, () => {
    const c = control();
    const before = artifact(entry('light-developer', 'unknown', 'unknown'));
    writeFileSync(join(c.dir, REL), before);
    const r = act(c);
    assert.equal(r.code, 0);
    assert.doesNotMatch(r.text, /runs-fill|Error|at .*\.mjs/);
    const file = name === 'a file that is not an artifact' ? readFileSync(join(c.dir, 'docs/notes.md'), 'utf8') : readFileSync(join(c.dir, REL), 'utf8');
    assert.equal(file, before);
  });
}

// Review F-1.1: only an entry this tool call wrote is filled or reported. An Edit names its new text; an
// older entry the edit does not touch belongs to an earlier run (another session, an earlier subagent).
const BODY = 'Body mentions model: unknown and thinking: unknown and stays as it is.';
const editCall = (newStrings, extra = {}) => ({
  tool_name: newStrings.length > 1 ? 'MultiEdit' : 'Edit',
  tool_input: newStrings.length > 1
    ? { file_path: REL, edits: newStrings.map((n) => ({ old_string: 'x', new_string: n })) }
    : { file_path: REL, old_string: 'x', new_string: newStrings[0] },
  ...extra,
});
const OWN = '    thinking: unknown\n    level: medium';

test('main-session edit: an older unset entry the edit does not touch stays as it is, silent; an edit of that entry fills it', () => {
  const dir = project();
  const transcript = session(dir);
  const main = { transcript_path: transcript, effort: { level: 'medium' } };
  const before = artifact(entry('light-tester', 'claude-t', 'low'), entry('light-developer', 'unknown', 'unknown'));
  const body = post(dir, { ...main, ...editCall([BODY]) }, { content: before });
  assert.equal(body.file, before);
  assert.doesNotMatch(body.text, /runs-fill/);
  // A new text that occurs more than once (here also in the body) cannot tell which place it was written to.
  const loose = post(dir, { ...main, ...editCall(['model: unknown']) }, { content: before });
  assert.equal(loose.file, before);
  // Control: the same file, the edit wrote the entry's lines.
  const own = post(dir, { ...main, ...editCall([OWN]) }, { content: before });
  assert.equal(own.file, artifact(entry('light-tester', 'claude-t', 'low'), entry('light-developer', MAIN, 'medium', 'medium', 'session')));
  // A MultiEdit counts each of its new texts.
  const multi = post(dir, { ...main, ...editCall([BODY, OWN]) }, { content: before });
  assert.equal(multi.file, own.file);
});

test('main-session edit: a differing value in an entry the edit does not touch raises no mismatch message', () => {
  const dir = project();
  const transcript = session(dir);
  const main = { transcript_path: transcript, effort: { level: 'medium' } };
  const before = artifact(entry('light-developer', 'x-old', 'low'));
  const body = post(dir, { ...main, ...editCall([BODY]) }, { content: before });
  assert.equal(body.file, before);
  assert.doesNotMatch(body.text, /runs-fill/);
  const own = post(dir, { ...main, ...editCall(['    thinking: low\n    level: medium']) }, { content: before });
  assert.match(own.text, /runs-fill: .* model is "x-old"/); // control: the touched entry is reported
});

test('subagent edit: the earlier run\'s unset entry the edit does not touch stays as it is; an edit of it fills it', () => {
  const dir = project();
  const transcript = session(dir, { subagents: { a1: subRecord }, metas: { a1: 'light-developer' } });
  const before = artifact(entry('light-developer', 'unknown', 'unknown'));
  const body = post(dir, { ...subCall(transcript), ...editCall([BODY]) }, { content: before });
  assert.equal(body.file, before);
  assert.doesNotMatch(body.text, /runs-fill/);
  const own = post(dir, { ...subCall(transcript), ...editCall([OWN]) }, { content: before });
  assert.equal(own.file, artifact(entry('light-developer', OBSERVED, 'high', 'medium', 'subagent')));
});

test('a template placeholder left in model or thinking reads as unset: filled, no mismatch message (review F-1.2)', () => {
  const dir = project();
  const transcript = session(dir, { subagents: { a1: subRecord }, metas: { a1: 'light-developer' } });
  const before = artifact(entry('light-developer', '<model id or unknown>', '<reasoning setting or unknown>'));
  const r = post(dir, subCall(transcript), { content: before });
  assert.equal(r.file, artifact(entry('light-developer', OBSERVED, 'high', 'medium', 'subagent')));
  assert.doesNotMatch(r.text, /runs-fill/);
});

test('main session started as an agent (agent_type, no agent_id): fills that agent\'s last entry from the main record (review F-1.3)', () => {
  const dir = project();
  const transcript = session(dir);
  const before = artifact(entry('light-tester', 'unknown', 'unknown'), entry('light-developer', 'unknown', 'unknown'));
  const r = post(dir, { transcript_path: transcript, effort: { level: 'low' }, agent_type: 'light-tester' }, { content: before });
  assert.equal(r.file, artifact(entry('light-tester', MAIN, 'low', 'medium', 'session'), entry('light-developer', 'unknown', 'unknown')));
  // An agent_type with a bad shape and no agent_id names no entry: unchanged.
  const bad = post(dir, { transcript_path: transcript, effort: { level: 'low' }, agent_type: 'light tester' }, { content: before });
  assert.equal(bad.file, before);
});

test('brainstorm map written in the main session: the last round\'s entry is filled, earlier rounds stay', () => {
  const dir = project();
  const transcript = session(dir);
  const map = (last) => '---\nstep: brainstorm\nruns:\n  - agent: light-brainstormer\n    part: round 1\n    model: claude-old\n    thinking: low\n    level: medium\n'
    + '  - agent: light-brainstormer\n    part: round 2\n' + last + '    level: medium\nusage:\n  - step: round-1\n    tokens: unknown\n    time: unknown\n---\n\n# Brainstorm — x\n';
  const r = post(dir, { transcript_path: transcript, effort: { level: 'medium' } }, { file: 'brainstorms/2026-12-06-x.md', content: map('    model: unknown\n    thinking: unknown\n') });
  const runsPart = (text) => text.split('usage:')[0]; // token-usage fills the usage rows in the same run
  assert.equal(runsPart(r.file), runsPart(map(`    model: ${MAIN}\n    thinking: medium\n`)).replace('    part: round 2', '    mode: session\n    part: round 2'));
  // Not a dated map: never touched.
  const other = post(dir, { transcript_path: transcript, effort: { level: 'medium' } }, { file: 'brainstorms/notes.md', content: map('    model: unknown\n    thinking: unknown\n') });
  assert.equal(other.file, map('    model: unknown\n    thinking: unknown\n'));
});

test('mode off: no fill and no message, where the default fills', () => {
  const on = control();
  assert.ok(on.dir);
  const dir = project({ hooks: { 'runs-fill': 'off' } });
  const transcript = session(dir, { subagents: { a1: subRecord }, metas: { a1: 'light-developer' } });
  const before = artifact(entry('light-developer', 'x-written', 'unknown'));
  const r = post(dir, subCall(transcript), { content: before });
  assert.equal(r.file, before);
  assert.doesNotMatch(r.text, /runs-fill/);
});

test('runs before artifact-header: an empty model and thinking filled in the same run raise no header warning', () => {
  const dir = project();
  const transcript = session(dir, { subagents: { a1: subRecord }, metas: { a1: 'light-developer' } });
  const before = artifact(entry('light-developer', '', ''));
  const r = post(dir, subCall(transcript), { content: before });
  assert.equal(r.file, artifact(entry('light-developer', OBSERVED, 'high', 'medium', 'subagent')));
  assert.doesNotMatch(r.text, /runs:\` header|must start with/);
  // Forbidden state: without a record the entry stays empty and artifact-header does warn.
  const bare = post(project(), { transcript_path: join(dir, 'missing.jsonl'), agent_id: 'a1', agent_type: 'light-developer', effort: { level: 'high' } }, { content: before });
  assert.match(bare.text, /runs:\` header/);
});

test('setRunFields: rewrites only that entry\'s model and thinking lines, inline or indented, header only', async () => {
  const { setRunFields } = await import('../kit/hooks/lib/runs.mjs');
  assert.equal(typeof setRunFields, 'function');
  const indented = artifact(entry('light-a', 'unknown', 'unknown'), entry('light-b', 'unknown', 'unknown'));
  assert.equal(setRunFields(indented, 1, { model: 'M', thinking: 'T' }),
    artifact(entry('light-a', 'unknown', 'unknown'), entry('light-b', 'M', 'T')));
  assert.equal(setRunFields(indented, 0, { model: 'M' }),
    artifact(entry('light-a', 'M', 'unknown'), entry('light-b', 'unknown', 'unknown')));
  const inline = '---\nstep: plan\nruns:\n  - model: unknown\n    agent: light-a\n    thinking: unknown\n---\n\nmodel: unknown\n';
  assert.equal(setRunFields(inline, 0, { model: 'M', thinking: 'T' }),
    '---\nstep: plan\nruns:\n  - model: M\n    agent: light-a\n    thinking: T\n---\n\nmodel: unknown\n');
  assert.equal(setRunFields(indented, 5, { model: 'M' }), indented); // no such entry: unchanged
  // Review F-1.5: a block without `agent:` is no entry for runsOf, so it is not counted here either.
  const orphan = '  - part: orphan\n    model: unknown\n';
  assert.equal(setRunFields(artifact(orphan, entry('light-a', 'unknown', 'unknown')), 0, { model: 'M' }),
    artifact(orphan, entry('light-a', 'M', 'unknown')));
});

// Request 068: where the run happened.
test('mode: unknown, empty, placeholder or missing is filled with where the write came from; inline agent lines keep their shape', () => {
  for (const mode of ['unknown', '<session|subagent|unknown>', '']) {
    const dir = project();
    const transcript = session(dir, { subagents: { a1: subRecord }, metas: { a1: 'light-developer' } });
    const sub = post(dir, subCall(transcript), { content: artifact(entry('light-developer', 'unknown', 'unknown', 'medium', mode)) });
    assert.equal(sub.file, artifact(entry('light-developer', OBSERVED, 'high', 'medium', 'subagent')), mode);
    const main = post(dir, { transcript_path: transcript, effort: { level: 'low' } }, { content: artifact(entry('light-tech-lead', 'unknown', 'unknown', 'medium', mode)) });
    assert.equal(main.file, artifact(entry('light-tech-lead', MAIN, 'low', 'medium', 'session')), mode);
    assert.doesNotMatch(sub.text + main.text, /runs-fill/);
  }
});

test('mode: a claim the record contradicts is reported and never changed', () => {
  const dir = project();
  const transcript = session(dir, { subagents: { a1: subRecord }, metas: { a1: 'light-developer' } });
  const claim = artifact(entry('light-tech-lead', MAIN, 'low', 'medium', 'subagent'));
  const r = post(dir, { transcript_path: transcript, effort: { level: 'low' } }, { content: claim });
  assert.equal(r.file, claim);
  assert.ok(r.text.includes('runs-fill: ' + REL + ' entry light-tech-lead: mode is "subagent", the client record says "session"'), r.text);
  // The session may write a reviewer's entry for it: that agent has a subagent record, so its claim stands.
  const kept = artifact(entry('light-developer', 'claude-x', 'low', 'medium', 'subagent'));
  const ok = post(dir, { transcript_path: transcript, effort: { level: 'low' } }, { content: kept });
  assert.equal(ok.file, kept);
  assert.doesNotMatch(ok.text, /runs-fill/);
});

test('setRunFields: adds a missing mode line under the agent line, inline or indented, CRLF kept', async () => {
  const { setRunFields } = await import('../kit/hooks/lib/runs.mjs');
  const two = artifact(entry('light-a', 'm', 't'), entry('light-b', 'm', 't'));
  assert.equal(setRunFields(two, 1, { mode: 'session' }), artifact(entry('light-a', 'm', 't'), entry('light-b', 'm', 't', 'medium', 'session')));
  const inline = '---\nruns:\n  - model: m\n    agent: light-a\n    thinking: t\n---\n';
  assert.equal(setRunFields(inline, 0, { mode: 'session' }), '---\nruns:\n  - model: m\n    agent: light-a\n    mode: session\n    thinking: t\n---\n');
  const crlf = two.replaceAll('\n', '\r\n');
  assert.equal(setRunFields(crlf, 0, { mode: 'subagent' }), artifact(entry('light-a', 'm', 't', 'medium', 'subagent'), entry('light-b', 'm', 't')).replaceAll('\n', '\r\n'));
});
