import { matchesAny } from '../lib/glob.mjs';
import { fileArguments } from '../lib/search.mjs';

const SAFE_PROGRAMS = new Set(['ls', 'stat', 'test', '[', 'file']);
const SAFE_GIT = new Set(['check-ignore', 'ls-files', 'status']);

// A login file is matched on its full path too: seen from inside its own folder, the relative path is only a name.
export const isSensitive = (rel, cfg, abs = rel) => {
  if (matchesAny(cfg.loginFiles, rel) || matchesAny(cfg.loginFiles, abs)) return true;
  if (!matchesAny(cfg.sensitiveFiles, rel) || matchesAny(cfg.sensitiveAllow, rel)) return false;
  return !matchesAny(cfg.kitFolders, rel) || matchesAny(cfg.keyFiles, rel);
};

export default {
  id: 'protect-sensitive-files',
  events: ['pre-tool'],
  run(ctx, cfg) {
    const hint = 'Do not read or edit files that hold secrets. Ask the user for the information, or refer to values by variable name.';
    if (ctx.tool.kind === 'read' || ctx.tool.kind === 'write') {
      for (const f of ctx.files) { const r = ctx.rel(f); if (isSensitive(r, cfg, ctx.abs(f))) return { message: `"${r}" is a sensitive file. ${hint}` }; }
    }
    if (ctx.tool.kind === 'shell') {
      for (const { words: w, files } of fileArguments(ctx.command)) {
        if (!w.length || SAFE_PROGRAMS.has(w[0]) || (w[0] === 'git' && SAFE_GIT.has(w[1]))) continue;
        for (const token of files) {
          if (token.startsWith('-')) continue;
          const t = token.replace(/^[<>]+/, '');
          if (t && isSensitive(ctx.rel(t), cfg, ctx.abs(t))) return { message: `the command touches sensitive file "${t}". ${hint}` };
        }
      }
    }
    return null;
  },
};
