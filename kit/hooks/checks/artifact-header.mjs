import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { RUNS_ARTIFACT as ARTIFACT, headerOf, isPlaceholder, runsOf } from '../lib/runs.mjs';

// Documents the kit's agents write must start with a `step:` line and a `runs:` header (see the templates).
const REQUEST_ARTIFACT = /(^|\/)specs\/[^/]+\/\d\d-[^/]+\.md$/;
const workflowDirs = (ctx) => [join(ctx.root, '.light-kit', 'workflows'), join(ctx.kitHome, '.light-kit', 'workflows')];

// A workflow step line: `3. implement — agent: light-developer — skill: light-tech-debt — writes: 50-implementation.md`.
function workflowSteps(ctx, workflow) {
  for (const dir of workflowDirs(ctx)) {
    let text;
    try { text = readFileSync(join(dir, `${workflow}.md`), 'utf8'); } catch { continue; }
    return text.split('\n').flatMap((line) => {
      const m = line.match(/^\s*\d+\.\s+([\w-]+)(?:\s*\([^)]*\))?\s+—\s+agents?:\s+([\w-]+(?:\s*,\s*[\w-]+)*)/);
      if (!m) return [];
      return [{ name: m[1], agents: m[2].split(/\s*,\s*/), writes: line.match(/—\s*writes?:\s*([^—\n]+)/)?.[1] ?? '' }];
    });
  }
  return [];
}

const workflowOf = (file) => {
  try { return readFileSync(join(dirname(file), 'status.md'), 'utf8').match(/^workflow:\s*([\w-]+)/m)?.[1] ?? ''; } catch { return ''; }
};

export default {
  id: 'artifact-header',
  events: ['post-tool'],
  run(ctx) {
    if (ctx.tool.kind !== 'write' || !ctx.kitEnabled) return null;
    for (const f of ctx.files) {
      const rel = ctx.rel(f).replace(/\\/g, '/');
      if (!ARTIFACT.some((re) => re.test(rel))) continue;
      const abs = f.startsWith('/') ? f : `${ctx.cwd}/${f}`;
      let text = '';
      try { text = readFileSync(abs, 'utf8'); } catch { continue; }
      const header = headerOf(text);
      // One block-sequence entry per run; its fields may share the `- ` line or follow on indented lines.
      // Stop at the usage block: its `- step:` rows are not runs.
      const entries = runsOf(text);
      // A template placeholder left in a field is not a value.
      const complete = (r) => [r.agent, r.model, r.thinking].every((v) => v && !isPlaceholder(v));
      const hasPart = (r) => r.part;
      // The step sits at the top of the header; headers written before it moved there carry it on each run.
      const step = /^step:\s*\S/m.test(header) || entries.some((r) => /^\s*(?:-\s+)?step:\s*\S/m.test(r.block));
      const ok = step && /^runs:/m.test(header) && entries.some(complete);
      if (!ok) return { message: `${rel} must start with a \`step:\` line and a \`runs:\` header listing each agent run (agent | mode | part | model | thinking | level), as in the templates. Add your entry; write \`unknown\` for a value you do not know; in Claude Code the \`runs-fill\` hook fills an \`unknown\` or empty mode, model and thinking.` };

      if (!REQUEST_ARTIFACT.test(rel)) continue;
      const agents = [...new Set(entries.map((r) => r.agent).filter(Boolean))];
      const missingPart = entries.filter((r) => !hasPart(r)).length;
      const workflow = workflowOf(abs);
      const owners = workflow
        ? workflowSteps(ctx, workflow).filter((s) => s.writes.includes(rel.split('/').pop()))
        : [];
      const expected = [...new Set(owners.flatMap((s) => s.agents))];
      const messages = [];
      if (agents.length > 1 && missingPart)
        messages.push(`${rel} credits ${agents.length} agents but ${missingPart} \`runs:\` ${missingPart === 1 ? 'entry has' : 'entries have'} no \`part:\`; add \`part: <what that run produced>\` to each, so the reader sees which agent did which part.`);
      if (expected.length && !agents.some((a) => expected.includes(a)) && missingPart)
        messages.push(`${rel} credits ${agents.join(', ')} but the ${workflow} workflow runs its ${owners.map((s) => s.name).join(' / ')} step as ${expected.join(', ')}; record the agent that produced the work, not the one that called it, and add \`part:\` when the orchestrator did the step itself.`);
      if (messages.length) return { message: messages.join(' ') };
    }
    return null;
  },
};
