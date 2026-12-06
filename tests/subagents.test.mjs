import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { subagentAgents, subagentRecord, writerOf } from '../kit/hooks/lib/subagents.mjs';
import { normalize } from '../kit/hooks/lib/normalize.mjs';
import { modelFromTranscript } from '../kit/hooks/lib/model.mjs';

const tmp = () => mkdtempSync(join(tmpdir(), 'light-kit-subagents-'));
const line = (o) => `${JSON.stringify(o)}\n`;
// A Claude session: <base>/sess.jsonl and its <base>/sess/subagents/ folder.
const session = () => {
  const base = tmp();
  const transcript = join(base, 'sess.jsonl');
  writeFileSync(transcript, line({ type: 'user' }));
  const subagents = join(base, 'sess', 'subagents');
  mkdirSync(subagents, { recursive: true });
  return { base, transcript, subagents };
};
const ctxOf = (s, agentId, client = 'claude') => ({ client, agentId, payload: { transcript_path: s.transcript } });

test('subagentRecord: the regular record of a valid agent id, nothing for a traversal, a symlink or a missing file', () => {
  const s = session();
  writeFileSync(join(s.subagents, 'agent-a1.jsonl'), line({ type: 'assistant', message: { model: 'm' } }));
  // Forbidden states exist on disk: a record one level up reachable by traversal, and a symlinked record.
  writeFileSync(join(s.base, 'sess', 'agent-x.jsonl'), line({}));
  writeFileSync(join(s.base, 'sess', 'x.jsonl'), line({}));
  symlinkSync(join(s.subagents, 'agent-a1.jsonl'), join(s.subagents, 'agent-link.jsonl'));
  assert.equal(subagentRecord(ctxOf(s, 'a1')), join(s.subagents, 'agent-a1.jsonl'));
  for (const id of ['../x', 'a/b', '', 'link', 'missing', '../agent-x', undefined, 42]) {
    assert.equal(subagentRecord(ctxOf(s, id)), '', String(id));
  }
  assert.equal(subagentRecord(ctxOf(s, 'a1', 'copilot')), '');
  assert.equal(subagentRecord({ client: 'claude', agentId: 'a1', payload: { transcript_path: 'sess.jsonl' } }), '');
});

test('subagentAgents: agent types of valid meta files only', () => {
  const s = session();
  const meta = (name, body) => writeFileSync(join(s.subagents, name), typeof body === 'string' ? body : JSON.stringify(body));
  meta('agent-a1.meta.json', { agentType: 'light-developer', toolUseId: 't1' });
  meta('agent-a2.meta.json', { agentType: 'light-brainstormer' });
  // Each invalid one names an agent that must not appear.
  meta('agent-b1.meta.json', '{not json');
  meta('agent-b2.meta.json', { agentType: 'light-x\n| injected' });
  meta('agent-b3.meta.json', { agentType: 42 });
  meta('agent-b4.meta.json', { agentType: 'light-huge', pad: 'x'.repeat(70 * 1024) });
  meta('agent-bad.5.meta.json', { agentType: 'light-wrong-name' });
  meta('other.meta.json', { agentType: 'light-other' });
  writeFileSync(join(s.base, 'linked.json'), JSON.stringify({ agentType: 'light-linked' }));
  symlinkSync(join(s.base, 'linked.json'), join(s.subagents, 'agent-l1.meta.json'));
  assert.deepEqual(subagentAgents(ctxOf(s)).sort(), ['light-brainstormer', 'light-developer']);
  assert.deepEqual(subagentAgents(ctxOf(s, undefined, 'cursor')), []);
});

const norm = (payload) => normalize('claude', 'post-tool', { cwd: tmp(), ...payload }, tmp());

test('normalize exposes a validated agent id, agent type and effort', () => {
  const ok = norm({ agent_id: 'a1b2', agent_type: 'light-developer', effort: { level: 'high' } });
  assert.equal(ok.agentId, 'a1b2');
  assert.equal(ok.agentType, 'light-developer');
  assert.equal(ok.effort, 'high');
  assert.equal(norm({ effort: 'max' }).effort, 'max');
  assert.equal(norm({ agent_type: 'ns:light-x' }).agentType, 'ns:light-x');
  for (const effort of [{}, { level: 3 }, 5, null, 'hi\ngh']) assert.equal(norm({ effort }).effort, '', JSON.stringify(effort));
  for (const agent_id of ['../x', 'a/b', '', 'x'.repeat(129), 7]) assert.equal(norm({ agent_id }).agentId, '', String(agent_id));
  for (const agent_type of ['__proto__', 'light-x\n| y', '', 9]) assert.equal(norm({ agent_type }).agentType, '', String(agent_type));
  const none = norm({});
  assert.deepEqual([none.agentId, none.agentType, none.effort], ['', '', '']);
});

test('modelFromTranscript skips a <synthetic> last turn', () => {
  const s = session();
  writeFileSync(s.transcript, line({ type: 'assistant', message: { model: 'claude-opus-5-5' } }) + line({ type: 'assistant', message: { model: '<synthetic>' } }));
  assert.equal(modelFromTranscript(s.transcript), 'claude-opus-5-5');
  writeFileSync(s.transcript, line({ type: 'assistant', message: { model: '<synthetic>' } }));
  assert.equal(modelFromTranscript(s.transcript), '');
});

test('writerOf: agent_id makes a subagent write; agent_type without agent_id is a main-session write by that agent (review F-1.3)', () => {
  const ctx = (payload) => ({ client: 'claude', payload, agentId: /^[A-Za-z0-9_-]+$/.test(payload.agent_id ?? '') ? payload.agent_id : '', agentType: /^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(payload.agent_type ?? '') ? payload.agent_type : '' });
  assert.deepEqual(writerOf(ctx({ agent_id: 'a1', agent_type: 'light-x' })), { subagent: true, agentType: 'light-x' });
  assert.deepEqual(writerOf(ctx({ agent_id: '../x' })), { subagent: true, agentType: '' });
  assert.deepEqual(writerOf(ctx({ agent_type: 'light-x' })), { subagent: false, agentType: 'light-x' });
  assert.deepEqual(writerOf(ctx({ agent_type: 'bad\nshape' })), { subagent: false, agentType: null });
  assert.deepEqual(writerOf(ctx({})), { subagent: false, agentType: '' });
});
