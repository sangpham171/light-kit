// Stack-neutral secret detection: formats and assignment shapes, not vendors.
import { regexes } from './config.mjs';

const KEYWORDS = 'password|passwd|pwd|secret|token|api[_-]?key|apikey|access[_-]?key|private[_-]?key|credential|authorization';
// Tried only where a name starts: from every character inside one, a long run of keywords took minutes.
const ASSIGN = new RegExp(`(?<![A-Za-z0-9_.-])(?=[A-Za-z0-9_.-]*(?:${KEYWORDS}))([A-Za-z0-9_.-]+)(?:\\\\?["'])?\\s*(?::=|[:=])\\s*(?:\\\\?["'])?([^\\s"',;)}\\]]{8,})`, 'gi');
const PLACEHOLDER = /example|placeholder|change[-_]?me|your[-_ ]|dummy|sample|redacted|xxxx|\*{4}|todo|fake|test/i;

export function entropy(s) {
  const counts = new Map();
  for (const ch of s) counts.set(ch, (counts.get(ch) ?? 0) + 1);
  let h = 0;
  for (const n of counts.values()) { const p = n / s.length; h -= p * Math.log2(p); }
  return h;
}

const looksSecretValue = (v) => {
  if (/^(\$|%|<|\{|\*+$|\.{3})/.test(v) || PLACEHOLDER.test(v)) return false;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(v) && !/\/\/[^/\s:@]+:[^/\s:@]+@/.test(v)) return false; // plain URL
  if (/^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)+$/.test(v)) return false; // property access
  const letter = /[A-Za-z]/.test(v), digit = /\d/.test(v);
  if (v.length >= 8 && letter && digit) return true;
  return v.length >= 24 && entropy(v) >= 4.2 && !/^[A-Za-z]+$/.test(v);
};

const preview = (s) => `${s.slice(0, 4)}…`;

// A path, URL or folder chain is an identifier, not a credential: `session-state/<id>/events.jsonl`,
// `/Users/me/Library/…`. One segment of plain words (no digit) marks the whole run as a path. So does a
// UUID segment (`-Users-me-code-app/<session id>`), unless another segment holds anything but words and short numbers.
const WORD_SEGMENT = /^[A-Za-z][A-Za-z._-]*$/;
const UUID_SEGMENT = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const isWordy = (seg) => seg.split(/[-_]/).every((c) => /^(?:[A-Za-z]{0,24}\d{0,4}|\d{1,8})$/.test(c));
const looksLikePath = (s) => {
  if (!s.includes('/')) return false;
  const segs = s.split('/');
  return segs.some((seg) => WORD_SEGMENT.test(seg)) || (segs.some((seg) => UUID_SEGMENT.test(seg)) && segs.every((seg) => UUID_SEGMENT.test(seg) || isWordy(seg)));
};

// 40 or more characters of mixed letters and digits that are not a path.
const LONG_RANDOM = /(?<![A-Za-z0-9+/_-])[A-Za-z0-9+/_-]{40,}={0,2}(?![A-Za-z0-9+/_-])/g;
const isLongRandom = (s) => !looksLikePath(s) && /\d/.test(s) && /[a-z]/.test(s) && /[A-Z]/.test(s) && entropy(s) >= 4.5;

export function findSecrets(text, extraPatterns = []) {
  const found = [];
  if (!text) return found;
  const t = String(text);
  for (const m of t.matchAll(/-----BEGIN [A-Z ]*PRIVATE KEY-----/g)) found.push({ rule: 'private key block', preview: preview(m[0]) });
  for (const m of t.matchAll(/\b[a-z][a-z0-9+.-]*:\/\/[^/\s:@]+:[^/\s:@]{3,}@/gi)) found.push({ rule: 'credentials inside a URL', preview: preview(m[0]) });
  for (const m of t.matchAll(/\bbearer\s+([A-Za-z0-9\-._~+/]{20,})/gi)) if (!PLACEHOLDER.test(m[1])) found.push({ rule: 'bearer token', preview: preview(m[1]) });
  for (const m of t.matchAll(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g)) found.push({ rule: 'signed token', preview: preview(m[0]) });
  for (const m of t.matchAll(ASSIGN)) if (looksSecretValue(m[2])) found.push({ rule: `value assigned to "${m[1]}"`, preview: preview(m[2]) });
  for (const m of t.matchAll(LONG_RANDOM)) if (isLongRandom(m[0])) found.push({ rule: 'long random token', preview: preview(m[0]) });
  for (const re of regexes(extraPatterns)) { const m = t.match(re); if (m) found.push({ rule: `project pattern ${re.source}`, preview: preview(m[0]) }); }
  return found;
}

// Claude Code signs each thinking block of a session record with long random text. Only the value is
// dropped, and only when it is longer than a credential usually is; the rest of the record stays checked.
export const withoutSignatures = (text) => String(text ?? '').replace(/("signature\\*"\s*:\s*\\*")[A-Za-z0-9+/=_-]{100,}/g, '$1');

export const describe = (found) => found.slice(0, 3).map((f) => `${f.rule} (${f.preview})`).join('; ');

// Where shell commands carry credentials without a `name=value` form. The value goes, the rest stays
// readable; a value read from a variable (`$TOKEN`) is not a secret.
const VALUE = `(?:"[^"]*"|'[^']*'|[^\\s"']+)`;
const IN_COMMANDS = [
  [/(\bauthorization["']?\s*[:=]\s*["']?[a-z]+\s+)(?![$[])[^\s"']+/gi, '$1[redacted]'], // Authorization: Basic …
  [/(:\/\/)[^/\s:@$]{12,}(@)/g, '$1[redacted]$2'], // https://<token>@host
  [/(\s(?:-u|--user)[\s=]*["']?[^\s:"']+:)(?!\$)[^\s"']+/g, '$1[redacted]'], // curl -u name:…
  [new RegExp(`(\\s--?(?:[a-z]+[-_])*(?:password|passwd|secret|token|api[-_]?key)[\\s=]+)(?!["']?\\$|-)${VALUE}`, 'gi'), '$1[redacted]'], // --password …
  [/(\b(?:mysql|mysqldump|mysqladmin|mariadb)\b[^|;&\n]{0,500}?\s-p)(?!["']?\$)[^\s]+/g, '$1[redacted]'], // mysql -p…
];

export function redact(text, extraPatterns = []) {
  let out = String(text);
  out = out.replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g, '[redacted]');
  out = out.replace(/\bbearer\s+[A-Za-z0-9\-._~+/]{20,}/gi, 'Bearer [redacted]');
  out = out.replace(/(:\/\/[^/\s:@]+:)[^/\s:@]{3,}(@)/g, '$1[redacted]$2');
  out = out.replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g, '[redacted]');
  out = out.replace(ASSIGN, (m, name, value) => (looksSecretValue(value) ? m.replace(value, '[redacted]') : m));
  for (const [re, to] of IN_COMMANDS) out = out.replace(re, to);
  out = out.replace(LONG_RANDOM, (m) => (isLongRandom(m) ? '[redacted]' : m));
  for (const re of regexes(extraPatterns)) out = out.replace(new RegExp(re.source, 'gi'), '[redacted]');
  return out;
}
