// The `runs:` entries of an artifact header: one per agent run, in the order the runs happened.
// Only the block sequence under `runs:` counts; a conclusion's `usage:` block also has `- step:`
// rows, so parsing stops at the first `usage:` line. Readers are best-effort: anything unreadable
// yields no entries, never an error.

export const headerOf = (text) => String(text ?? '').match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';

// A field may share the `- ` line with the agent or sit on an indented line below it.
const value = (block, key) => {
  // Horizontal space only: an empty value must not read the next line as its own.
  const raw = block.match(new RegExp(`(?:^|\\n)[ \\t]*(?:-[ \\t]+)?${key}:[ \\t]*(.*)`))?.[1] ?? '';
  return raw.trim().replace(/^"(.*)"$/, '$1');
};

// A header field holding a template placeholder (`<model id or unknown>`) was never written: it reads as unset.
export const isPlaceholder = (v) => /^<.*>$/.test(String(v ?? '').trim());

// Document types whose header carries a `runs:` list (see the templates). A brainstorm map is a dated file
// directly in `brainstorms/`; anything else in that folder is the user's own.
export const RUNS_ARTIFACT = [/(^|\/)specs\/[^/]+\/\d\d-[^/]+\.md$/, /(^|\/)\.light-kit\/(codebase-map|assessment|standardization-backlog)\.md$/, /(^|\/)\.light-kit\/audits\/[^/]+\.md$/, /(^|\/)brainstorms\/\d{4}-\d\d-\d\d-[^/]+\.md$/];

// Rewrite the `mode:`/`model:`/`thinking:` lines of the run entry at `index` (as numbered by runsOf), inline
// on the `- ` line or indented below it; a missing `mode:` line is added under `agent:`, since headers written
// before the field existed have none. Only those lines of the header change; anything else, the body
// included, stays byte-identical. No such entry or no header: the text is returned unchanged.
export function setRunFields(text, index, fields) {
  const src = String(text ?? '');
  const match = src.match(/^---(\r?\n)([\s\S]*?)\r?\n---/);
  if (!match) return src;
  const nl = match[1];
  const lines = match[2].split(nl);
  // The list's blocks as line ranges; like runsOf, only a block with an `agent:` line is an entry.
  const blocks = [];
  let inRuns = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^runs:/.test(line)) { inRuns = true; continue; }
    if (!inRuns) continue;
    if (/^\S/.test(line) && !/^-\s/.test(line)) break; // next top-level key (usage:, …) ends the list
    if (/^\s*- /.test(line)) blocks.push({ from: i, to: i });
    else if (blocks.length) blocks[blocks.length - 1].to = i;
  }
  const entries = blocks.filter((b) => lines.slice(b.from, b.to + 1).some((l) => /\bagent:/.test(l)));
  const block = entries[index];
  let agentAt = -1;
  let hasMode = false;
  for (let i = block ? block.from : 0; block && i <= block.to; i++) {
    const m = lines[i].match(/^(\s*(?:-\s+)?)(agent|mode|model|thinking):.*$/);
    if (m?.[2] === 'agent' && agentAt < 0) agentAt = i;
    if (m?.[2] === 'mode') hasMode = true;
    if (m && m[2] !== 'agent' && typeof fields[m[2]] === 'string' && fields[m[2]]) lines[i] = `${m[1]}${m[2]}: ${fields[m[2]]}`;
  }
  if (fields.mode && !hasMode && agentAt >= 0)
    lines.splice(agentAt + 1, 0, `${lines[agentAt].match(/^\s*(?:-\s+)?/)[0].replace('-', ' ')}mode: ${fields.mode}`);
  const at = match.index + 3 + nl.length;
  return src.slice(0, at) + lines.join(nl) + src.slice(at + match[2].length);
}

// Each entry also carries its block's offsets in the whole text (start, end), so a caller can tell
// whether a write touched it.
export function runsOf(text) {
  const src = String(text ?? '');
  const header = headerOf(src);
  const base = header ? src.indexOf(header) : 0;
  let cursor = 0;
  return header.split(/\nusage:/)[0]
    .split(/\n(?=\s*- )/)
    .map((block) => {
      const at = header.indexOf(block, cursor);
      cursor = at + block.length;
      return { block, start: base + at, end: base + at + block.length };
    })
    .filter(({ block }) => /^\s*- /.test(block) && /\bagent:/.test(block))
    .map(({ block, start, end }) => ({
      block,
      start,
      end,
      agent: value(block, 'agent'),
      mode: value(block, 'mode'),
      part: value(block, 'part'),
      model: value(block, 'model'),
      thinking: value(block, 'thinking'),
      level: value(block, 'level'),
    }));
}

// Whether this tool call wrote text on [start, end) of the file as it is now (F-1.1 of requests 066 and 067):
// only then does a hook charge or fill what sits there. A whole-file write (`content`, no edit pieces) wrote
// everything. An edit wrote its new texts (Claude Code `new_string`, `edits[]`; Copilot `newString`,
// `replacements[]`): one counts when it overlaps the range and is found once in the file (or was replaced
// everywhere); a text found more than once cannot say where it went, so it counts for none.
export function wroteRange(input, text, start, end) {
  const isEdit = ['new_string', 'edits', 'newString', 'replacements'].some((k) => input?.[k] !== undefined);
  if (!isEdit) return typeof input?.content === 'string';
  const pieces = [
    { piece: input.new_string, all: input.replace_all === true },
    { piece: input.newString, all: false },
    ...(Array.isArray(input.edits) ? input.edits : []).map((e) => ({ piece: e?.new_string, all: e?.replace_all === true })),
    ...(Array.isArray(input.replacements) ? input.replacements : []).map((r) => ({ piece: r?.newString, all: false })),
  ];
  const src = String(text ?? '');
  for (const { piece, all } of pieces) {
    if (typeof piece !== 'string' || !piece) continue;
    const spots = [];
    for (let at = src.indexOf(piece); at >= 0; at = src.indexOf(piece, at + 1)) spots.push(at);
    if (spots.length > 1 && !all) continue;
    if (spots.some((at) => at < end && at + piece.length > start)) return true;
  }
  return false;
}
