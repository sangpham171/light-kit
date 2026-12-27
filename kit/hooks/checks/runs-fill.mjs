import { readFileSync, writeFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { RUNS_ARTIFACT, isPlaceholder, runsOf, setRunFields, wroteRange } from '../lib/runs.mjs';
import { MODEL_ID, modelFromTranscript } from '../lib/model.mjs';
import { AGENT_NAME, sameAgent, subagentAgents, subagentRecord, writerOf } from '../lib/subagents.mjs';

// Claude Code only. After an artifact write, fill the writing run's `mode:`, `model:` and `thinking:` in the
// `runs:` header when they are `unknown`, empty or a template placeholder (a missing `mode:` line is added):
// the mode from where the write came from, the model from the run's own session record (the subagent's record
// inside a subagent, the main record otherwise) and the thinking from the hook input's effort. A value the
// agent wrote is never changed; when it differs from the record, one message says so. Any missing or odd input leaves the file untouched and silent.

const UNSET = (v) => !v || /^unknown$/i.test(v) || isPlaceholder(v);

// The entry this write belongs to, or -1.
const lastOf = (entries, agentType) => {
  for (let i = entries.length - 1; i >= 0; i--) if (sameAgent(agentType, entries[i].agent)) return i;
  return -1;
};

function target(ctx, entries) {
  const writer = writerOf(ctx);
  if (writer.subagent) {
    // A subagent write: both identity fields must be valid, never fall back to the main record (D6).
    if (!ctx.agentId || !writer.agentType) return -1;
    return lastOf(entries, writer.agentType);
  }
  if (writer.agentType === null) return -1; // an agent was named, but not validly
  // A main-session write: the last entry of the named agent (`claude --agent`), else the last entry; never one
  // whose agent ran as a subagent here and may own it (D4).
  const index = writer.agentType ? lastOf(entries, writer.agentType) : entries.length - 1;
  if (index < 0 || !AGENT_NAME.test(entries[index].agent)) return -1;
  return subagentAgents(ctx).some((t) => sameAgent(t, entries[index].agent)) ? -1 : index;
}

export default {
  id: 'runs-fill',
  events: ['post-tool'],
  run(ctx) {
    if (ctx.client !== 'claude' || ctx.tool.kind !== 'write' || !ctx.effort) return null;
    const messages = [];
    for (const f of ctx.files) {
      const rel = ctx.rel(f).replace(/\\/g, '/');
      if (!RUNS_ARTIFACT.some((re) => re.test(rel))) continue;
      const abs = isAbsolute(f) ? f : join(ctx.cwd, f);
      let text;
      try { text = readFileSync(abs, 'utf8'); } catch { continue; }
      const entries = runsOf(text);
      const index = target(ctx, entries);
      if (index < 0 || !wroteRange(ctx.input, text, entries[index].start, entries[index].end)) continue;
      const { subagent } = writerOf(ctx);
      const record = subagent ? subagentRecord(ctx) : String(ctx.payload?.transcript_path ?? '');
      const model = record && isAbsolute(record) ? modelFromTranscript(record) : '';
      if (!MODEL_ID.test(model)) continue; // it goes into the header: a newline or odd character must never reach it
      const observed = { mode: subagent ? 'subagent' : 'session', model, thinking: ctx.effort };
      const entry = entries[index];
      const fill = {};
      for (const field of ['mode', 'model', 'thinking']) {
        if (UNSET(entry[field])) fill[field] = observed[field];
        else if (entry[field] !== observed[field])
          messages.push(`runs-fill: ${rel} entry ${entry.agent}: ${field} is ${JSON.stringify(entry[field])}, the client record says ${JSON.stringify(observed[field])}`);
      }
      if (!Object.keys(fill).length) continue;
      const next = setRunFields(text, index, fill);
      try { if (next !== text) writeFileSync(abs, next); } catch { /* leave the file as it is */ }
    }
    return messages.length ? { message: messages.join('\n') } : null;
  },
};
