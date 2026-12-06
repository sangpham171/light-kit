import { readFileSync, writeFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { RUNS_ARTIFACT, runsOf, setRunFields } from '../lib/runs.mjs';
import { modelFromTranscript } from '../lib/model.mjs';
import { AGENT_NAME, subagentAgents, subagentRecord } from '../lib/subagents.mjs';

// Claude Code only. After an artifact write, fill the writing run's `model:` and `thinking:` in the
// `runs:` header when they are `unknown` or empty: the model from the run's own session record (the
// subagent's record inside a subagent, the main record otherwise) and the thinking from the hook input's
// effort. A value the agent wrote is never changed; when it differs from the record, one message says so.
// Any missing or odd input leaves the file untouched and silent.

const UNSET = (v) => !v || /^unknown$/i.test(v);
const present = (v) => v !== undefined && v !== null;

// The entry this write belongs to, or -1.
function target(ctx, entries) {
  const p = ctx.payload ?? {};
  if (present(p.agent_id) || present(p.agent_type)) {
    // A subagent write: both identity fields must be valid, never fall back to the main record (D6).
    if (!ctx.agentId || !ctx.agentType) return -1;
    const short = ctx.agentType.split(':').pop();
    for (let i = entries.length - 1; i >= 0; i--) if (entries[i].agent === ctx.agentType || entries[i].agent === short) return i;
    return -1;
  }
  // A main-session write: the last entry, unless that agent ran as a subagent here and may own the entry (D4).
  const last = entries.length - 1;
  if (last < 0 || !AGENT_NAME.test(entries[last].agent)) return -1;
  const ran = subagentAgents(ctx);
  return ran.some((t) => t === entries[last].agent || t.split(':').pop() === entries[last].agent) ? -1 : last;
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
      if (index < 0) continue;
      const record = ctx.agentId ? subagentRecord(ctx) : String(ctx.payload?.transcript_path ?? '');
      const model = record && isAbsolute(record) ? modelFromTranscript(record) : '';
      if (!model) continue;
      const observed = { model, thinking: ctx.effort };
      const entry = entries[index];
      const fill = {};
      for (const field of ['model', 'thinking']) {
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
