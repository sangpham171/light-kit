// Which words of a search command may name a file. A search pattern (rg 'secrets\.' src) is not a file, but
// taking a file for the pattern would open it. So a pattern is recognised only when the whole command is
// plain enough to be read without doubt; anything else returns every word, and every word is checked.
import { PREFIXES, segments, words } from './shell.mjs';

const TOOLS = new Set(['grep', 'egrep', 'fgrep', 'rg']);
// Options that take no value; -A, -B, -C and -m may close a group and take a number.
const FLAGS = { rg: /^-[abcFHhIiLlNnoPpqSsUuVvwxz0]*(?:[ABCm](\d*))?$/, grep: /^-[abcEFGHhIiLlnoPqRrSsUuVvwxyZz]*(?:[ABCm](\d*))?$/ };
const LONG_FLAGS = new Set(['--case-sensitive', '--column', '--count', '--extended-regexp', '--files-with-matches', '--files-without-match', '--fixed-strings', '--heading', '--hidden',
  '--ignore-case', '--invert-match', '--json', '--line-number', '--line-regexp', '--multiline', '--no-filename', '--no-heading', '--no-ignore', '--no-messages', '--only-matching', '--pcre2',
  '--perl-regexp', '--quiet', '--recursive', '--smart-case', '--stats', '--trim', '--with-filename', '--word-regexp']);
const LONG_VALUE = /^--(?:color|colour|context|after-context|before-context|max-count|max-depth|glob|iglob|include|exclude|exclude-dir|type|type-not|sort)=/;
const RG_VALUES = new Set(['-g', '-t', '-T', '--glob', '--iglob', '--type', '--type-not']);

// Comments, substitutions, here-documents, $'…' and line continuations change what a quote or word means: not read here.
const UNREADABLE = /(?:^|\s)#|\x60|\$[('{]|<<|\\\n/;
const PLAIN = "[\\w.,:/@%+=~\\\\-]+";
const QUOTED = "'[^']*'|\"(?:[^\"\\\\$]|\\\\[^$])*\"";
const SIMPLE = new RegExp("^(?:" + PLAIN + "|" + QUOTED + "|--[a-z-]+=(?:" + QUOTED + "))$");
const FILE = /^[\w.,:/@%+=~\\*?-]+$/;                       // an unquoted file argument may be a glob
const PATTERN = /^(?:[\w.,:/@%+=\\-]+|'[^']*'?|"(?:[^"\\]|\\[\s\S])*"?)$/; // the closing quote may lie behind a quoted |
const NO_FILE_REDIRECT = /^(?:[12&]?>>?\/dev\/null|2>&1)$/;

// Quote state before each character: '' outside quotes, else the quote; \\ marks an escaped character.
function quoteStates(command) {
  const state = [];
  let q = '';
  for (let i = 0; i < command.length; i++) {
    state[i] = q;
    const c = command[i];
    if (c === '\\' && q !== "'") { state[++i] = '\\'; continue; }
    if (q ? c === q : c === "'" || c === '"') q = q ? '' : c;
  }
  return { state, closed: q === '' };
}

// The raw words of one segment, with their place in it.
function rawWords(text, state, from) {
  const out = [];
  let start = -1;
  for (let i = 0; i <= text.length; i++) {
    const gap = i === text.length || (/\s/.test(text[i]) && state[from + i] === '');
    if (gap && start !== -1) { out.push({ raw: text.slice(start, i), start, end: i }); start = -1; }
    else if (!gap && start === -1) start = i;
  }
  return out;
}

// The raw words that are the pattern of a search, or none when in doubt. `cut`: the command goes on behind a
// quoted or escaped separator, where an -e could make the first word a file; only a pattern that is itself cut is safe.
function patternsOf(raws, cut) {
  const list = [...raws];
  while (list.length && (/^[A-Za-z_]\w*=[\w.,:/-]*$/.test(list[0].raw) || PREFIXES.includes(list[0].raw))) list.shift();
  let tool = list.shift()?.raw;
  if (tool === 'git' && list[0]?.raw === 'grep') tool = list.shift().raw;
  if (!TOOLS.has(tool)) return [];
  const rg = tool === 'rg';
  const explicit = [];
  let first = null, options = true;
  for (let i = 0; i < list.length; i++) {
    const { raw } = list[i];
    if (NO_FILE_REDIRECT.test(raw)) continue;
    if (!options || !raw.startsWith('-') || raw === '-') {
      if (!first && !explicit.length) { first = list[i]; if (!PATTERN.test(raw)) return []; } else if (!SIMPLE.test(raw) && !FILE.test(raw)) return [];
      continue;
    }
    if (!SIMPLE.test(raw)) return [];
    if (raw === '--') { options = false; continue; }
    if (LONG_FLAGS.has(raw) || LONG_VALUE.test(raw)) continue;
    const next = list[i + 1]?.raw ?? '';
    if (raw === '-e' || raw === '--regexp') { if (!PATTERN.test(next)) return []; explicit.push(list[++i]); continue; }
    if (rg && RG_VALUES.has(raw)) { if (!SIMPLE.test(next)) return []; i++; continue; }
    const m = raw.startsWith('--') ? null : FLAGS[rg ? 'rg' : 'grep'].exec(raw);
    if (!m) return []; // -f, --files, or an option not listed here
    if (m[1] === '' && !/^\d+$/.test(list[++i]?.raw ?? '')) return [];
  }
  if (explicit.length) return first && !SIMPLE.test(first.raw) ? [] : explicit;
  return first && (!cut || first === raws.at(-1)) ? [first] : [];
}

// For each segment of a command: its words, and those of its arguments that may name a file.
export function fileArguments(command) {
  const { state, closed } = quoteStates(command);
  const readable = closed && !UNREADABLE.test(command);
  let end = 0;
  const parts = segments(command).map((seg) => {
    const from = command.indexOf(seg, end);
    // Whole: it starts after a separator that is neither quoted, escaped nor part of >|
    const whole = state.slice(end, from).every((s) => s === '') && command.slice(end - 1, end + 1) !== '>|';
    end = from + seg.length;
    return { seg, from, whole };
  });
  return parts.map(({ seg, from, whole }, i) => {
    const w = words(seg);
    const found = readable && whole ? patternsOf(rawWords(seg, state, from), parts[i + 1]?.whole === false) : [];
    if (!found.length) return { words: w, files: w.slice(1) };
    let rest = seg;
    for (const p of [...found].reverse()) rest = rest.slice(0, p.start) + rest.slice(p.end);
    return { words: w, files: words(rest).slice(1) };
  });
}
