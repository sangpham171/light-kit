// A workflow step line:
// `3. implement — agent: light-developer — skill: light-tech-debt — mode: session — writes: 50-implementation.md`.
// `mode: session` covers every agent of the step; `mode: session (light-a), subagent (light-b)` names each.
// Shared by the `artifact-header` check and the kit's lint, so both read the same steps.
export const MODES = ['session', 'subagent'];

const modesOf = (text, agents) => {
  if (MODES.includes(text)) return Object.fromEntries(agents.map((a) => [a, text]));
  const modes = {};
  for (const [, mode, list] of text.matchAll(/([\w-]+)\s*\(([^)]*)\)/g))
    if (MODES.includes(mode)) for (const a of list.split(',')) modes[a.trim()] = mode;
  return modes;
};

export function workflowSteps(text) {
  return String(text ?? '').split('\n').flatMap((line) => {
    const m = line.match(/^\s*\d+\.\s+([\w-]+)(?:\s*\([^)]*\))?\s+—\s+agents?:\s+([\w-]+(?:\s*,\s*[\w-]+)*)/);
    if (!m) return [];
    const agents = m[2].split(/\s*,\s*/);
    const field = (key) => line.match(new RegExp(`—\\s*${key}:\\s*([^—\\n]+)`))?.[1].trim() ?? '';
    return [{ name: m[1], agents, modes: modesOf(field('mode'), agents), writes: field('writes?') }];
  });
}
