import { findSecrets, describe } from '../lib/secrets.mjs';

const ID = 'redact-prompt-secrets';
const secretsIn = (ctx, cfg) => findSecrets(ctx.prompt ?? '', cfg?.extraSecretPatterns ?? []);

// Whether this check stops the prompt before the agent sees it: only in `block` mode. Other checks that
// must ignore a prompt the agent never receives use this, so the two cannot disagree.
export const blocksPrompt = (ctx, cfg) => cfg?.modes?.[ID] === 'block' && secretsIn(ctx, cfg).length > 0;

export default {
  id: ID,
  events: ['prompt'],
  run(ctx, cfg) {
    const found = secretsIn(ctx, cfg);
    return found.length
      ? { message: `your prompt seems to contain a secret: ${describe(found)}. Remove it and refer to it by name (for example "the API token in the environment"), then resend. Treat the exposed value as compromised if it was real.` }
      : null;
  },
};
