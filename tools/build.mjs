// Generator: canonical kit/ -> per-client files. Pure (no disk writes); install.mjs writes the result.
// Client file conventions live in the CLIENTS table below — the single place to update when a client changes.
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

export const KIT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'kit');
export const GENERATED = '<!-- light-kit:generated -->';
// Generated scripts carry the marker so a reinstall may replace them. A shebang must stay the first
// line, so the marker follows it instead of preceding it.
export const marked = (text) => {
  if (!String(text).startsWith('#!')) return `// light-kit:generated\n${text}`;
  const end = text.indexOf('\n');
  return end === -1 ? `${text}\n// light-kit:generated\n` : `${text.slice(0, end + 1)}// light-kit:generated\n${text.slice(end + 1)}`;
};
export const isManaged = (text) => text.includes('light-kit:generated');
export const START = '<!-- light-kit:start -->';
export const END = '<!-- light-kit:end -->';
export const SHARED_DIR = '.light-kit';

// ---------- canonical format ----------
export function parseDoc(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) throw new Error('missing frontmatter');
  const meta = {};
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^([\w-]+):\s*(.*)$/);
    if (!kv) continue;
    const v = kv[2].trim();
    meta[kv[1]] = v.startsWith('[') && v.endsWith(']')
      ? v.slice(1, -1).split(',').map((s) => s.trim()).filter(Boolean)
      : v.replace(/^"(.*)"$/, '$1');
  }
  return { meta, body: m[2].replace(/^\n+/, '') };
}

const q = (s) => JSON.stringify(String(s)); // safe YAML scalar

// ---------- per-agent model and effort (models.json `<client>.agents`) ----------
// Values reach agent frontmatter, so only a plain model id and a known effort pass; anything else is reported, not written.
const MODEL_ID = /^[A-Za-z0-9._:\[\]-]+$/;
const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];
const VALID = { model: (v) => typeof v === 'string' && MODEL_ID.test(v), effort: (v) => EFFORTS.includes(v) };

// Keys that would reach an object's prototype when assigned; never copied from a config file.
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

// Per-key merge of two models.json layers: `higher` wins, except where its value is missing, '' or {}.
export function mergeModels(lower, higher) {
  const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
  const empty = (v) => v === undefined || v === '' || (isObj(v) && !Object.keys(v).length);
  if (!isObj(lower) || !isObj(higher)) return empty(higher) ? lower : higher;
  const out = {};
  for (const [k, v] of Object.entries(lower)) if (!UNSAFE_KEYS.has(k)) out[k] = v;
  for (const [k, v] of Object.entries(higher))
    if (!UNSAFE_KEYS.has(k)) out[k] = isObj(v) && isObj(lower[k]) ? mergeModels(lower[k], v) : empty(v) ? lower[k] ?? v : v;
  return out;
}

// What a client's agents get from the config: { agents: { <name>: { model?, effort? } }, rejected: [{ agent, key, value }], unknown: [name] }.
// With `known` (agent names), any other name goes to `unknown` and never to `agents`; its values are still checked.
// Routing-only keys (`fixed`) are never returned, so they never reach a file.
export function agentSettings(config, client, known) {
  const map = config?.[client]?.agents;
  const out = { agents: {}, rejected: [], unknown: [] };
  const isKnown = known ? ((names) => (n) => names.has(n))(new Set(known)) : () => true;
  if (!map || typeof map !== 'object') return out;
  for (const [agent, entry] of Object.entries(map)) {
    if (UNSAFE_KEYS.has(agent)) continue;
    if (!isKnown(agent)) out.unknown.push(agent);
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) { out.rejected.push({ agent, key: 'entry', value: entry }); continue; }
    const kept = {};
    for (const key of ['model', 'effort']) {
      if (entry[key] === undefined) continue;
      if (VALID[key](entry[key])) kept[key] = entry[key];
      else out.rejected.push({ agent, key, value: entry[key] });
    }
    if (Object.keys(kept).length && isKnown(agent)) out.agents[agent] = kept;
  }
  return out;
}


function load(dir) {
  const p = join(KIT_DIR, dir);
  if (!existsSync(p)) return [];
  return readdirSync(p).sort().flatMap((f) => {
    const full = join(p, f);
    if (statSync(full).isDirectory()) {
      const skill = join(full, 'SKILL.md');
      return existsSync(skill) ? [{ file: f, ...parseDoc(readFileSync(skill, 'utf8')) }] : [];
    }
    return f.endsWith('.md') ? [{ file: f.replace(/\.md$/, ''), ...parseDoc(readFileSync(full, 'utf8')) }] : [];
  });
}

function loadFiles(sub) {
  const base = join(KIT_DIR, sub);
  const walk = (dir) => readdirSync(dir).sort().flatMap((f) => {
    const full = join(dir, f);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
  return walk(base).map((full) => ({ rel: full.slice(base.length + 1), text: readFileSync(full, 'utf8') }));
}

export function loadKit() {
  return {
    hooks: loadFiles('hooks'),
    audit: loadFiles('audit'),
    init: loadFiles('init'),
    agents: load('agents'), skills: load('skills'),
    workflows: load('workflows'), profiles: load('profiles'),
    core: load('instructions').find((d) => d.meta.name === 'core'),
    templates: readdirSync(join(KIT_DIR, 'templates')).sort().map((f) => ({ file: f, text: readFileSync(join(KIT_DIR, 'templates', f), 'utf8') })),
  };
}

// ---------- lint ----------
// The numbered steps of a workflow that name agents, each with the mode of every agent:
// `mode: session` covers all of them, `mode: session (light-a), subagent (light-b)` names each.
export function workflowSteps(body) {
  return body.split('\n').flatMap((line) => {
    const m = line.match(/^\s*\d+\.\s+([\w-]+)(?:\s*\([^)]*\))?\s+—\s+agents?:\s+([\w-]+(?:\s*,\s*[\w-]+)*)/);
    if (!m) return [];
    const agents = m[2].split(/\s*,\s*/);
    const text = line.match(/—\s*mode:\s*([^—]+)/)?.[1].trim() ?? '';
    const modes = {};
    if (MODES.includes(text)) for (const a of agents) modes[a] = text;
    else for (const [, mode, list] of text.matchAll(/([\w-]+)\s*\(([^)]*)\)/g))
      if (MODES.includes(mode)) for (const a of list.split(',')) modes[a.trim()] = mode;
    return [{ name: m[1], agents, modes }];
  });
}
const MODES = ['session', 'subagent'];
// Roles whose value is being independent of the author's session.
const INDEPENDENT = ['light-reviewer', 'light-security-reviewer', 'light-brainstormer'];
export function lint(kit) {
  const errors = [];
  const names = new Set(kit.agents.map((a) => a.meta.name));
  const skills = new Set(kit.skills.map((s) => s.meta.name));
  for (const d of [...kit.agents, ...kit.skills, ...kit.workflows, ...kit.profiles])
    for (const k of ['name', 'description'])
      if (!d.meta[k]) errors.push(`${d.file}: missing ${k}`);
  for (const s of kit.workflows) {
    for (const m of s.body.matchAll(/agents?:\s*([\w-]+(?:,\s*[\w-]+)*)/g))
      for (const a of m[1].split(/,\s*/)) if (!names.has(a)) errors.push(`workflow ${s.meta.name}: unknown agent ${a}`);
    for (const m of s.body.matchAll(/skill:\s*([\w-]+)/g))
      if (!skills.has(m[1])) errors.push(`workflow ${s.meta.name}: unknown skill ${m[1]}`);
    for (const { name, agents, modes } of workflowSteps(s.body)) for (const a of agents) {
      if (!modes[a]) errors.push(`workflow ${s.meta.name}: step ${name} gives ${a} no mode`);
      else if (INDEPENDENT.includes(a) && modes[a] !== 'subagent') errors.push(`workflow ${s.meta.name}: step ${name} must run ${a} as a subagent`);
    }
  }
  // a skill that runs in an agent must name one the kit installs
  for (const s of kit.skills)
    if (s.meta.agent !== undefined && !names.has(s.meta.agent)) errors.push(`${s.file}: skill agent names no agent ${s.meta.agent}`);
  // every agent, skill and workflow says why it exists, so the audit knows which test applies
  const PURPOSES = ['compensation', 'preference', 'enforcement', 'structure'];
  for (const d of [...kit.agents, ...kit.skills, ...kit.workflows])
    if (!PURPOSES.includes(d.meta.purpose)) errors.push(`${d.file}: purpose must be one of ${PURPOSES.join(', ')}`);
  const rules = JSON.parse(kit.audit.find((f) => f.rel === 'rules.json').text);
  const titles = [...kit.core.body.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim()).filter((t) => t !== 'Rules');
  const ruleTitles = [...kit.core.body.matchAll(/^\d+\. \*\*(.+?)\*\*/gm)].map((m) => `Rules: ${m[1].replace(/\.$/, '')}`);
  for (const k of [...titles, ...ruleTitles]) if (!PURPOSES.includes(rules[k])) errors.push(`audit/rules.json: no purpose for core "${k}"`);
  return errors;
}

// ---------- per-client tables ----------
// Copilot tool names vary by version, so its agents omit `tools` (inherit all) and rely on the instructions.
const TOOLS = {
  claude: { read: ['Read', 'Grep', 'Glob'], search: ['Grep', 'Glob'], write: ['Write', 'Edit'], execute: ['Bash'] },
};
const mapTools = (client, tools = []) => [...new Set(tools.flatMap((t) => TOOLS[client][t] ?? []))];

const fm = (obj) => `---\n${Object.entries(obj).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}: ${v}`).join('\n')}\n---\n`;
const withMarker = (frontmatter, body) => `${frontmatter}${GENERATED}\n\n${body.trimEnd()}\n`;

const PARALLEL_NOTE = {
  claude: '',
  copilot: '\n> Parallel steps: run them one after another (this client has no parallel subagents here).\n',
  cursor: '\n> Parallel steps: run them one after another (this client has no parallel subagents here).\n',
  codex: '',
};

// Core instructions + pointers to the shared folder; goes in a marked block of the client's instruction file.
export function instructionBlock(kit, client, shared = SHARED_DIR) {
  return `${START}\n${kit.core.body.trimEnd()}\n\n## Kit files\nWorkflows: \`${shared}/workflows/\` · Artifact templates: \`${shared}/templates/\` · Init profiles: \`${shared}/profiles/\` · Project profile: \`${SHARED_DIR}/project-profile.md\` · Project rules: \`${SHARED_DIR}/rules.md\`${PARALLEL_NOTE[client]}${END}\n`;
}

const agentList = (kit) => kit.agents.map((a) => `- **${a.meta.name}** — ${a.meta.description}`).join('\n');

const CLIENTS = {
  claude(kit, settings = {}) {
    const out = [];
    for (const a of kit.agents) {
      const { model, effort } = settings[a.meta.name] ?? {};
      out.push({ path: `.claude/agents/${a.meta.name}.md`, content: withMarker(fm({ name: a.meta.name, description: q(a.meta.description), tools: mapTools('claude', a.meta.tools).join(', '), model: model && q(model), effort: effort && q(effort) }), a.body) });
    }
    // A skill paired with an agent (`agent:` in its source) runs as a fork in that agent, in the
    // foreground so its questions and result reach the user. Other clients have no such field.
    for (const s of kit.skills) {
      const agent = s.meta.agent || undefined;
      out.push({ path: `.claude/skills/${s.meta.name}/SKILL.md`, content: withMarker(fm({ name: s.meta.name, description: q(s.meta.description), context: agent && 'fork', agent, background: agent && 'false' }), s.body) });
    }
    out.push({ path: 'CLAUDE.md', block: instructionBlock(kit, 'claude') });
    return out;
  },
  copilot(kit) {
    const out = [];
    for (const a of kit.agents)
      out.push({ path: `.github/agents/${a.meta.name}.agent.md`, content: withMarker(fm({ name: a.meta.name, description: q(a.meta.description) }), a.body) });
    for (const s of kit.skills)
      out.push({ path: `.github/skills/${s.meta.name}/SKILL.md`, content: withMarker(fm({ name: s.meta.name, description: q(s.meta.description) }), s.body) });
    out.push({ path: '.github/copilot-instructions.md', block: instructionBlock(kit, 'copilot') });
    return out;
  },
  cursor(kit) {
    const out = [];
    const rule = (name, description, body, alwaysApply = false) =>
      ({ path: `.cursor/rules/${name}.mdc`, content: withMarker(fm({ description: description.replace(/\n/g, ' '), alwaysApply }), body) });
    out.push(rule('light-kit-core', kit.core.meta.description, instructionBlock(kit, 'cursor').replace(START, '').replace(END, ''), true));
    for (const a of kit.agents) out.push(rule(`${a.meta.name}`, `Agent role: ${a.meta.description}`, a.body));
    for (const s of kit.skills) out.push(rule(`${s.meta.name}`, s.meta.description, s.body));
    return out;
  },
  codex(kit) {
    const out = [];
    const tq = (v) => JSON.stringify(String(v)); // TOML basic string
    for (const a of kit.agents)
      out.push({ path: `.codex/agents/${a.meta.name}.toml`, content: `# light-kit:generated\nname = ${tq(a.meta.name)}\ndescription = ${tq(a.meta.description)}\ndeveloper_instructions = \'\'\'\n${a.body.trimEnd()}\n\'\'\'\n` });
    for (const s of kit.skills)
      out.push({ path: `.agents/skills/${s.meta.name}/SKILL.md`, content: withMarker(fm({ name: s.meta.name, description: q(s.meta.description) }), s.body) });
    return out;
  },
};
export const CLIENT_NAMES = Object.keys(CLIENTS);

// ---------- hooks ----------
export const HOOK_MARK = '.light-kit/hooks/run.mjs';
const EVENTS = ['pre-tool', 'post-tool', 'prompt', 'session-start', 'stop'];
const TOOL_MATCH = {
  claude: { pre: 'Bash|Read|Write|Edit|MultiEdit|NotebookEdit', post: 'Bash|Read|Write|Edit|MultiEdit|NotebookEdit|Task|Agent|Skill' },
  codex: { pre: 'Bash|apply_patch|Edit|Write', post: 'Bash|apply_patch|Edit|Write' },
  cursor: { pre: 'Shell|Read|Write|Delete', post: 'Shell|Read|Write' },
};
// Per client: file, shape and event names. Copilot has no verified "stop" payload, so it gets no stop hook.
const HOOK_CLIENTS = {
  claude: { path: '.claude/settings.json', shape: 'grouped', prefix: '"$CLAUDE_PROJECT_DIR"/', names: { 'pre-tool': 'PreToolUse', 'post-tool': 'PostToolUse', prompt: 'UserPromptSubmit', 'session-start': 'SessionStart', stop: 'Stop' } },
  codex: { path: '.codex/hooks.json', shape: 'grouped', prefix: '"$(git rev-parse --show-toplevel)"/', names: { 'pre-tool': 'PreToolUse', 'post-tool': 'PostToolUse', prompt: 'UserPromptSubmit', 'session-start': 'SessionStart', stop: 'Stop' } },
  cursor: { path: '.cursor/hooks.json', shape: 'flat', prefix: '', names: { 'pre-tool': 'preToolUse', 'post-tool': 'postToolUse', prompt: 'beforeSubmitPrompt', 'session-start': 'sessionStart', stop: 'stop' } },
  copilot: { path: '.github/hooks/light-kit.json', shape: 'copilot', prefix: '', names: { 'pre-tool': 'preToolUse', 'post-tool': 'postToolUse', prompt: 'userPromptSubmitted', 'session-start': 'sessionStart' } },
};

export function hookRegistration(client, level = 'project') {
  const c = HOOK_CLIENTS[client];
  const prefix = level === 'user' ? '"$HOME"/' : c.prefix;
  const hooks = {};
  for (const ev of EVENTS) {
    const name = c.names[ev];
    if (!name) continue;
    const command = `node ${prefix}${HOOK_MARK} --client ${client} --event ${ev}`;
    const matcher = ev === 'pre-tool' ? TOOL_MATCH[client]?.pre : ev === 'post-tool' ? TOOL_MATCH[client]?.post : undefined;
    if (c.shape === 'grouped') hooks[name] = [{ ...(matcher && { matcher }), hooks: [{ type: 'command', command, timeout: 60 }] }];
    else if (c.shape === 'flat') hooks[name] = [{ command, ...(matcher && { matcher }), timeout: 60 }];
    // Copilot CLI runs the explicit `bash` field on Unix and keeps `command` as the cross-platform fallback.
    else hooks[name] = [{ type: 'command', command, bash: command, timeoutSec: 60 }];
  }
  // Claude Code adds a co-author trailer and PR credit by itself; switch both off unless the user already set their own value.
  const defaults = client === 'claude' ? { attribution: { commit: '', pr: '' } } : undefined;
  return { path: level === 'user' ? USER_PATHS[client](c.path)[0] : c.path, hooks: { ...(c.shape !== 'grouped' && { version: 1 }), hooks }, defaults };
}

// Merge our entries into a client's hooks JSON, keeping the user's own hooks. Replaces any earlier light-kit entries.
export function mergeHooks(existingText, desired) {
  const cur = existingText ? JSON.parse(existingText) : {};
  cur.hooks ??= {};
  if (desired.version) cur.version ??= desired.version;
  for (const [k, v] of Object.entries(desired.defaults ?? {})) cur[k] ??= v; // only keys the user has not set
  for (const [ev, list] of Object.entries(cur.hooks)) {
    const kept = list.filter((e) => !JSON.stringify(e).includes(HOOK_MARK));
    if (kept.length) cur.hooks[ev] = kept; else delete cur.hooks[ev];
  }
  for (const [ev, list] of Object.entries(desired.hooks)) cur.hooks[ev] = [...(cur.hooks[ev] ?? []), ...list];
  return JSON.stringify(cur, null, 2) + '\n';
}

// ---------- user level (the kit installed once in the home folder, for every project) ----------
// An earlier version wrote one prompt file per command into VS Code's profile storage.
const VSCODE_USER = { darwin: 'Library/Application Support', linux: '.config', win32: 'AppData/Roaming' };
const VSCODE_EDITIONS = ['Code', 'Code - Insiders', 'VSCodium', 'VSCodium - Insiders'];

// The user data root of one VS Code edition, relative to the home folder.
export const vscodeUserDir = (edition = 'Code', platform = process.platform) => `${VSCODE_USER[platform] ?? VSCODE_USER.linux}/${edition}/User`;

// Prompt folders VS Code reads at user level (every edition and profile found under `home`, else the stable
// default). The kit writes no prompts now, so this only locates the files an earlier version left behind.
export function vscodePromptDirs(home, platform = process.platform) {
  const out = [];
  for (const edition of VSCODE_EDITIONS) {
    const user = vscodeUserDir(edition, platform);
    if (!existsSync(join(home, user))) continue;
    out.push(`${user}/prompts`);
    let profiles = [];
    try { profiles = readdirSync(join(home, user, 'profiles'), { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== 'builtin').map((d) => d.name); } catch { /* no profiles: default profile only */ }
    for (const p of profiles) out.push(`${user}/profiles/${p}/prompts`);
  }
  return out.length ? out : [`${vscodeUserDir('Code', platform)}/prompts`];
}

// Where each client reads user-wide files, relative to the home folder. An empty list = no user-level equivalent.
const USER_PATHS = {
  claude: (p) => (p === 'CLAUDE.md' ? ['.claude/CLAUDE.md'] : [p]),
  copilot: (p) => {
    if (p === '.github/copilot-instructions.md') return ['.copilot/copilot-instructions.md'];
    return [p.replace(/^\.github\/(agents|skills|hooks)\//, '.copilot/$1/')];
  },
  cursor: (p) => (p.startsWith('.cursor/rules/') ? [] : [p]),
  codex: (p) => (p === 'AGENTS.md' ? ['.codex/AGENTS.md'] : [p]),
};
export const USER_NOTES = {
  copilot: 'Copilot: agents, skills, instructions and hooks go to ~/.copilot.',
  cursor: 'Cursor: user rules live in its settings, not in files, so only hooks are installed globally. Use a project-level install to get agent roles and skills as rules.',
};

// Where an earlier kit version wrote one file per slash command. Commands are skills now, so nothing is
// generated there; the installer sweeps the marker files it once wrote so they do not linger beside the skills.
export function legacyPromptRoots(clients, level = 'project', home = homedir()) {
  const project = { claude: ['.claude/commands'], copilot: ['.github/prompts'], cursor: ['.cursor/commands'], codex: ['.codex/prompts'] };
  const user = { claude: ['.claude/commands'], copilot: ['.copilot/prompts', ...vscodePromptDirs(home)], cursor: ['.cursor/commands'], codex: ['.codex/prompts'] };
  const table = level === 'user' ? user : project;
  return [...new Set(clients.flatMap((c) => table[c] ?? []))];
}
export const USER_CLIENT_FOLDERS = {
  claude: (has) => has('.claude'),
  copilot: (has) => has('.copilot'),
  cursor: (has) => has('.cursor'),
  codex: (has) => has('.codex') || has('.agents'),
};
export const USER_SHARED = '~/.light-kit';

// Shared kit files sit in ~/.light-kit at user level; project knowledge stays in each project's own .light-kit.
const adaptText = (t) => t.replace(/(?<![~\w/])\.light-kit\/(workflows|templates|profiles|init)\b/g, `${USER_SHARED}/$1`);
const adaptDocs = (list) => list.map((d) => ({ ...d, body: adaptText(d.body) }));
export function adaptKit(kit) {
  return { ...kit, agents: adaptDocs(kit.agents), skills: adaptDocs(kit.skills), workflows: adaptDocs(kit.workflows), profiles: adaptDocs(kit.profiles), core: { ...kit.core, body: adaptText(kit.core.body) } };
}

// Seed files are written once and never overwritten: they hold knowledge that people and `init` fill in.
export const CLIENT_FOLDERS = {
  claude: (has) => has('.claude') || has('CLAUDE.md'),
  cursor: (has) => has('.cursor'),
  copilot: (has) => ['.github/copilot-instructions.md', '.github/agents', '.github/prompts', '.github/skills', '.github/instructions', '.github/hooks'].some(has),
  codex: (has) => has('.codex') || has('.agents'),
};

// What the audit reads in an installed kit: every component with its purpose and the files generated for it.
function auditManifest(kit, files, clients, level) {
  const strip = (p) => basename(p).replace(/\.(agent\.md|md|toml|mdc)$/, '');
  const where = (paths, id, dirs) => paths.filter((p) => dirs.some((d) => p.includes(d)) && (basename(p) === 'SKILL.md' ? basename(dirname(p)) === id : strip(p) === id));
  const paths = files.map((f) => f.path);
  const comp = (type, d, dirs) => ({ type, id: d.meta.name, purpose: d.meta.purpose, description: d.meta.description, files: where(paths, d.meta.name, dirs) });
  return {
    generatedBy: 'light-kit', level, clients,
    rules: JSON.parse(kit.audit.find((f) => f.rel === 'rules.json').text),
    instructionFiles: files.filter((f) => f.block).map((f) => f.path),
    components: [
      ...kit.agents.map((d) => comp('agent', d, ['/agents/', '.cursor/rules/'])),
      ...kit.skills.map((d) => comp('skill', d, ['/skills/', '.cursor/rules/'])),
      ...kit.workflows.map((d) => ({ type: 'workflow', id: d.meta.name, purpose: d.meta.purpose, description: d.meta.description, files: [`${SHARED_DIR}/workflows/${d.file}.md`] })),
    ],
  };
}

export function build(kitIn, clients, { hooks = true, level = 'project', projects = [], home = homedir(), models } = {}) {
  const user = level === 'user';
  const kit = user ? adaptKit(kitIn) : kitIn;
  const unknown = clients.filter((c) => !CLIENTS[c]);
  if (unknown.length) throw new Error(`unknown client(s): ${unknown.join(', ')} (known: ${CLIENT_NAMES.join(', ')})`);
  const files = [];
  // Shared by every client.
  for (const s of kit.workflows) files.push({ path: `${SHARED_DIR}/workflows/${s.file}.md`, content: `${GENERATED}\n\n${s.body.trimEnd()}\n` });
  for (const p of kit.profiles) files.push({ path: `${SHARED_DIR}/profiles/${p.file}.md`, content: `${GENERATED}\n\n${p.body.trimEnd()}\n` });
  // Every template is kept in the shared folder: `init` seeds a project's own files from them and, on an
  // existing install, merges them into the project's documents. They are kit copies, not user data, so a
  // reinstall refreshes them (uninstall removes them with the rest of the kit).
  for (const t of kit.templates) files.push({ path: `${SHARED_DIR}/templates/${t.file}`, content: t.text, overwrite: true });
  // Seed only: no generated marker, so the installer never overwrites it once init has filled it in.
  // (At user level there is no single project, so `init` creates each project's profile from the template.)
  if (!user) files.push({ path: `${SHARED_DIR}/project-profile.md`, content: kit.templates.find((t) => t.file === 'project-profile.md').text, seed: true });
  if (!user) files.push({ path: `${SHARED_DIR}/rules.md`, content: kit.templates.find((t) => t.file === 'rules.md').text, seed: true });
  if (level === 'workspace') {
    const tpl = (name) => kit.templates.find((t) => t.file === name).text;
    const rows = projects.map((x) => `| ${x.path.split('/').pop()} | ${x.path} | <to fill> | <to fill> | ${x.repo ? 'yes' : 'no'} | <to fill> |`).join('\n');
    files.push({ path: `${SHARED_DIR}/projects.md`, content: tpl('projects.md').trimEnd() + (rows ? `\n${rows}` : '') + '\n', seed: true });
    for (const x of projects) {
      files.push({ path: `${x.path}/${SHARED_DIR}/project-profile.md`, content: tpl('project-profile.md'), seed: true });
      files.push({ path: `${x.path}/${SHARED_DIR}/rules.md`, content: tpl('rules.md'), seed: true });
      files.push({ path: `${x.path}/${SHARED_DIR}/hooks.config.json`, content: tpl('project-hooks.config.json'), seed: true });
    }
  }
  // Seed: the user's tier-to-model table, read by the orchestrator at run time; empty values mean the client's own default model.
  files.push({ path: `${SHARED_DIR}/models.json`, content: kit.templates.find((t) => t.file === 'models.json').text, seed: true });
  // AGENTS.md is read by Copilot, Cursor and Codex; Claude Code uses CLAUDE.md.
  const shared = user ? USER_SHARED : SHARED_DIR;
  const agentsClient = clients.find((c) => c !== 'claude') ?? 'codex';
  const agentsBlock = { block: `${instructionBlock(kit, agentsClient, shared).replace(END, '')}\n## Agents\n${agentList(kit)}\n${END}` };
  if (user) { if (clients.includes('codex')) files.push({ path: USER_PATHS.codex('AGENTS.md')[0], ...agentsBlock }); } // only Codex reads a global AGENTS.md
  else if (clients.some((c) => c !== 'claude')) files.push({ path: 'AGENTS.md', ...agentsBlock });
  for (const c of clients) {
    const own = CLIENTS[c](kit, agentSettings(models, c).agents).map((f) => (f.block ? { ...f, block: instructionBlock(kit, c, shared) } : f));
    // Each generated file has one user-level path (empty = no user-level equivalent).
    files.push(...(user ? own.flatMap((f) => USER_PATHS[c](f.path, home).map((path) => ({ ...f, path }))) : own));
  }
  if (hooks) {
    for (const h of kit.hooks) {
      if (h.rel === 'hooks.config.json') files.push({ path: `${SHARED_DIR}/hooks.config.json`, content: h.text, seed: true }); // seed: never overwritten
      else if (h.rel.endsWith('.md')) files.push({ path: `${SHARED_DIR}/hooks/${h.rel}`, content: `${GENERATED}\n\n${h.text.trimEnd()}\n` });
      else files.push({ path: `${SHARED_DIR}/hooks/${h.rel}`, content: marked(h.text) });
    }
    for (const c of clients) files.push(hookRegistration(c, level));
  }
  files.push({ path: `${SHARED_DIR}/audit/audit.mjs`, content: marked(kit.audit.find((f) => f.rel === 'audit.mjs').text) });
  for (const f of kit.init) files.push({ path: `${SHARED_DIR}/init/${f.rel}`, content: marked(f.text) });
  files.push({ path: `${SHARED_DIR}/audit/manifest.json`, content: JSON.stringify(auditManifest(kit, files, clients, level), null, 2) + '\n', overwrite: true });
  return files;
}
