// How a tool call ended, in the words of `tool-log.md`. Only what the client itself reports is used:
// `ok` needs a sign of success, and a client that gives none reads `unknown`.
const object = (v) => (v && typeof v === 'object' ? v : {});
const parsed = (v) => { try { return object(typeof v === 'string' ? JSON.parse(v) : v); } catch { return {}; } };
const failed = (code) => (Number.isInteger(code) ? `failed (exit ${code})` : 'failed');

const FINISHED = {
  // Runs only after a success. A command or a subagent sent to the background has started, not ended.
  claude(p) {
    const r = object(p.tool_response);
    if (r.interrupted === true) return 'interrupted';
    return r.backgroundTaskId || r.status === 'async_launched' ? 'background' : 'ok';
  },
  // Documented as success only; a shell call also carries its exit code, which decides.
  cursor(p, kind) {
    const r = parsed(p.tool_output);
    if (r.isError === true) return 'failed';
    if (Number.isInteger(r.exitCode)) return r.exitCode === 0 ? 'ok' : failed(r.exitCode);
    return kind === 'shell' ? 'unknown' : 'ok';
  },
  copilot(p) {
    const type = object(p.toolResult).resultType ?? object(p.tool_result).result_type;
    return type === 'success' ? 'ok' : 'unknown';
  },
  // Codex also runs this event after a failed command and has no documented field that tells them apart.
};

// Of the error text only the number in Claude Code's documented first line, `Exit code N`, is read: the
// rest is tool output. A refused call is no failure of the tool, so it has no result ('').
const failure = (p, kind) => {
  if (p.failure_type === 'permission_denied') return '';
  if (p.is_interrupt === true) return 'interrupted';
  const code = kind === 'shell' && typeof p.error === 'string' ? /^Exit code (\d{1,3})(?!\d)/.exec(p.error)?.[1] : undefined;
  return failed(code && Number(code));
};

export const resultOf = (ctx) => (ctx.event === 'post-tool-failure'
  ? failure(ctx.payload, ctx.tool.kind)
  : FINISHED[ctx.client]?.(ctx.payload, ctx.tool.kind) ?? 'unknown');
