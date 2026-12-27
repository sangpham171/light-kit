// Tiny shell-command helpers (no full parser: good enough for policy checks).
export const segments = (command) => command.split(/&&|\|\||;|\||\n/).map((s) => s.trim()).filter(Boolean);

export function words(segment) {
  const w = (segment.match(/"[^"]*"|'[^']*'|\S+/g) ?? []).map((x) => x.replace(/^["']|["']$/g, ''));
  while (w.length && (/^[A-Za-z_][A-Za-z0-9_]*=/.test(w[0]) || ['sudo', 'time', 'nohup', 'command', 'exec'].includes(w[0]))) w.shift();
  return w;
}

export const shellQuote = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;

// Options of the search tools, as far as needed to find the pattern among the words. An option that is
// not listed makes the command "not understood", and then no word is taken for the pattern.
const FLAGS = { rg: 'abcFHhIiLlNnoPpqSsUuVvwxz0', grep: 'abcEFGHhIiLlnoPqRrSsUuVvwxyZz' };
const LONG_FLAGS = new Set(['--case-sensitive', '--column', '--count', '--extended-regexp', '--files-with-matches', '--files-without-match', '--fixed-strings', '--heading', '--hidden',
  '--ignore-case', '--invert-match', '--json', '--line-number', '--line-regexp', '--multiline', '--no-filename', '--no-heading', '--no-ignore', '--no-messages', '--only-matching', '--pcre2',
  '--perl-regexp', '--quiet', '--recursive', '--smart-case', '--stats', '--trim', '--with-filename', '--word-regexp']);
const LONG_VALUES = new Set(['--color', '--colour', '--context', '--after-context', '--before-context', '--max-count', '--max-depth', '--glob', '--iglob', '--include', '--exclude', '--exclude-dir', '--type', '--type-not', '--sort']);
const RG_VALUES = new Set(['-g', '-t', '-T', '--glob', '--iglob', '--type', '--type-not']);
const REDIRECT = /^(?:\d*|&)[<>]/;
const BARE_REDIRECT = /^(?:\d*|&)(?:<|>|>>|<<<?)$/;

// The words of a command that may name a file: all of them, except the pattern of a search (`rg 'secrets\.' src`).
// Taking a file for the pattern would open it, so any doubt returns every word.
export function fileWords(w) {
  const all = w.slice(1);
  const git = w[0] === 'git' && w[1] === 'grep';
  if (!git && !['grep', 'egrep', 'fgrep', 'rg'].includes(w[0])) return all;
  const rg = w[0] === 'rg';
  const cluster = new RegExp(`^-[${rg ? FLAGS.rg : FLAGS.grep}]*(?:[ABCm](\\d*))?$`);
  const patterns = []; // from -e; without one, the first positional word is the pattern
  let first = -1, options = true;
  for (let i = git ? 1 : 0; i < all.length; i++) {
    const t = all[i];
    if (REDIRECT.test(t)) { if (BARE_REDIRECT.test(t)) i++; continue; }
    if (options && t === '--') { options = false; continue; }
    if (!options || !t.startsWith('-') || t === '-') { if (first === -1) first = i; continue; }
    if (LONG_FLAGS.has(t) || (t.includes('=') && LONG_VALUES.has(t.split('=')[0]))) continue;
    if (rg && RG_VALUES.has(t)) { i++; continue; }
    if (t === '-e' || t === '--regexp') { patterns.push(++i); continue; }
    const m = t.length > 1 && !t.startsWith('--') ? cluster.exec(t) : null;
    if (!m) return all; // -f, --files, or an option this parser does not know
    if (m[1] === '' && !/^\d+$/.test(all[++i] ?? '')) return all;
  }
  if (!patterns.length && first !== -1) patterns.push(first);
  // A redirection or a command substitution can name a file of its own.
  if (patterns.some((i) => REDIRECT.test(all[i] ?? '') || /[$<>]\(|`/.test(all[i] ?? ''))) return all;
  return all.filter((_, i) => !patterns.includes(i));
}
