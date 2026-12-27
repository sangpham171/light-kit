import { findSecrets, describe, withoutSignatures } from '../lib/secrets.mjs';

const SESSION_FOLDER = /(?:^|[\\/\s"'=])\.claude[\\/]projects(?:[\\/\s"']|$)/;
const readsSession = (ctx) => [...ctx.files, ctx.command, ctx.cwd].some((s) => SESSION_FOLDER.test(s));

export default {
  id: 'warn-secret-output',
  events: ['post-tool'],
  run(ctx, cfg) {
    const found = findSecrets(readsSession(ctx) ? withoutSignatures(ctx.output) : ctx.output, cfg.extraSecretPatterns);
    return found.length
      ? { message: `the output of ${ctx.tool.name || 'the last tool'} contains something that looks like a secret (${describe(found)}). Do not repeat or store it, and tell the user it may need rotating.` }
      : null;
  },
};
