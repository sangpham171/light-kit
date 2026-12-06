import { existsSync, lstatSync, readFileSync, readdirSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';

// Claude Code keeps each subagent's own record beside the session transcript:
// <session>/subagents/agent-<id>.jsonl and agent-<id>.meta.json ({agentType, toolUseId?}).
// Every path part and value comes from the hook payload or the client's files, so each is validated and
// anything unexpected reads as absent. Never throws.
export const META_FILE = /^agent-([A-Za-z0-9_-]+)\.meta\.json$/;
export const AGENT_ID = /^[A-Za-z0-9_-]{1,128}$/;
export const AGENT_NAME = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$/;
export const META_BYTES = 64 * 1024;

export const subagentsDir = (ctx) => {
  const path = ctx?.payload?.transcript_path;
  if (ctx?.client !== 'claude' || typeof path !== 'string' || !isAbsolute(path) || !path.endsWith('.jsonl') || !existsSync(path)) return '';
  return join(path.slice(0, -'.jsonl'.length), 'subagents');
};

// A meta file's parsed object when it is a regular file of at most 64 KB holding a JSON object, else null.
export const readMeta = (file) => {
  try {
    const info = lstatSync(file);
    if (!info.isFile() || info.size > META_BYTES) return null;
    const meta = JSON.parse(readFileSync(file, 'utf8'));
    return meta && typeof meta === 'object' && !Array.isArray(meta) ? { meta, mtime: info.mtimeMs } : null;
  } catch { return null; }
};

// Every valid meta file of the session: { id, agentType, meta, mtime }.
export const subagentMetas = (ctx) => {
  const dir = subagentsDir(ctx);
  if (!dir) return [];
  let names = [];
  try { names = readdirSync(dir); } catch { return []; }
  const found = [];
  for (const name of names) {
    const id = name.match(META_FILE)?.[1];
    if (!id) continue;
    const read = readMeta(join(dir, name));
    if (!read || typeof read.meta.agentType !== 'string' || !AGENT_NAME.test(read.meta.agentType)) continue;
    found.push({ id, agentType: read.meta.agentType, meta: read.meta, mtime: read.mtime, file: join(dir, `agent-${id}.jsonl`) });
  }
  return found;
};

// The hook fired inside a subagent: Claude Code sent an agent_id, valid or not. An invalid id still means a
// subagent write, so callers skip it instead of falling back to the main session's record.
export const inSubagent = (ctx) => ctx?.client === 'claude' && ctx?.payload?.agent_id !== undefined && ctx?.payload?.agent_id !== null;

// Who wrote, decided once for every check: a subagent when Claude Code sent an agent_id (valid or not), the
// main session otherwise. A main session started as an agent (`claude --agent <name>`) may send agent_type
// without agent_id: a main-session write by that agent. agentType is the validated type, '' when none was
// sent, null when one was sent but its shape is invalid.
export const writerOf = (ctx) => {
  const subagent = inSubagent(ctx);
  const sent = ctx?.payload?.agent_type !== undefined && ctx?.payload?.agent_type !== null;
  return { subagent, agentType: sent ? (ctx?.agentType || (subagent ? '' : null)) : '' };
};

// A runs entry's agent is the subagent's type, or the part after its last ':' for a namespaced plugin agent.
export const sameAgent = (agentType, agent) => typeof agentType === 'string' && Boolean(agent) && (agentType === agent || agentType.split(':').pop() === agent);

// The agent types that ran as subagents in this session.
export const subagentAgents = (ctx) => [...new Set(subagentMetas(ctx).map((m) => m.agentType))];

// The record of the subagent the hook fired in (ctx.agentId), when it is a regular file; '' otherwise.
export const subagentRecord = (ctx) => {
  const id = ctx?.agentId;
  if (typeof id !== 'string' || !AGENT_ID.test(id)) return '';
  const dir = subagentsDir(ctx);
  if (!dir) return '';
  const file = join(dir, `agent-${id}.jsonl`);
  try { return lstatSync(file).isFile() ? file : ''; } catch { return ''; }
};
