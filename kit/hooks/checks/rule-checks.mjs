// Enforce the executable checks of confirmed rules (see lib/rule-checks.mjs and check-rules.mjs).
// stop:      block finishing while a check fails on the task's changes or a confirmed rule has no check,
//            at most `ruleChecks.maxStopBlocks` times in a row so a session can never be locked in.
// post-tool: report the violations in the file just written; after `.light-kit/rules.md` is written,
//            name the confirmed rules that still need a check file.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../lib/config.mjs';
import { CHECKS_DIR, RULES_FILE, confirmedRules, missingChecks, projectPath } from '../lib/rule-checks.mjs';
import { listProjectDirs } from '../lib/specs.mjs';
import { realish } from '../lib/paths.mjs';

const RUNNER = fileURLToPath(new URL('../check-rules.mjs', import.meta.url));

const runner = (dir, extra, timeoutSec) => {
  const r = spawnSync(process.execPath, [RUNNER, '--root', dir, ...extra], { cwd: dir, encoding: 'utf8', timeout: timeoutSec * 1000, maxBuffer: 16 * 1024 * 1024 });
  if (r.status === 0) return '';
  if (r.status === 1) return r.stdout.trim().split('\n').slice(0, 40).join('\n');
  return `rule checks could not run (${r.error?.code === 'ETIMEDOUT' ? `timed out after ${timeoutSec}s` : `exit ${r.status}`}): ${`${r.stdout ?? ''}${r.stderr ?? ''}`.trim().split('\n').slice(-5).join('\n')}`;
};

// Consecutive blocked stops, per project and session, kept outside the project.
const counterFile = (ctx) => {
  const session = String(ctx.payload?.session_id ?? ctx.payload?.sessionId ?? ctx.payload?.conversation_id ?? '');
  return join(tmpdir(), 'light-kit-rule-checks', `${createHash('sha1').update(`${ctx.root}\0${session}`).digest('hex').slice(0, 16)}.json`);
};
const readCount = (f) => { try { return Math.max(0, Number(JSON.parse(readFileSync(f, 'utf8')).blocks) || 0); } catch { return 0; } };
const saveCount = (f, blocks) => { try { mkdirSync(join(f, '..'), { recursive: true }); writeFileSync(f, JSON.stringify({ blocks })); } catch { /* best effort */ } };

const projects = (ctx) => [...new Set([ctx.scope, ctx.root, ...listProjectDirs(ctx.root)].filter(Boolean).map((d) => realish(d)))]
  .filter((d) => existsSync(join(d, RULES_FILE)));

function onStop(ctx, cfg) {
  const failures = [];
  for (const dir of projects(ctx)) {
    const pc = loadConfig(ctx.layersFor(dir));
    if (pc.modes['rule-checks'] === 'off' || !confirmedRules(dir).length) continue;
    const out = runner(dir, [], pc.ruleChecksTimeout);
    if (out) failures.push(dir === realish(ctx.root) ? out : `in ${projectPath(ctx.root, dir) || dir}:\n${out}`);
  }
  const f = counterFile(ctx);
  if (!failures.length) { saveCount(f, 0); return null; }
  const blocks = (ctx.stopActive ? readCount(f) : 0) + 1;
  const max = cfg.ruleChecksMaxBlocks;
  if (blocks > max) { saveCount(f, 0); return null; } // released: the agent was told on the last block to report what is open
  saveCount(f, blocks);
  const last = blocks === max ? ' This is the last block: if you cannot fix an item, stop and tell the user which rule is still violated and why.' : '';
  return { message: `confirmed project rules are not satisfied (block ${blocks} of ${max}). Fix every item before finishing; never weaken a check to make it pass:\n${failures.join('\n')}${last}` };
}

function onWrite(ctx, cfg) {
  if (ctx.tool.kind !== 'write' || !ctx.files.length) return null;
  const dir = realish(ctx.scope);
  if (!existsSync(join(dir, RULES_FILE))) return null;
  const paths = ctx.files.map((f) => projectPath(dir, f, ctx.cwd)).filter(Boolean);
  const notes = [];
  if (paths.includes(RULES_FILE)) {
    const missing = missingChecks(dir);
    if (missing.length) notes.push(`confirmed rule(s) ${missing.join(', ')} need an executable check before the task ends: write ${missing.map((id) => `${CHECKS_DIR}/${id}.mjs`).join(', ')} (see the light-rules skill).`);
  }
  const code = paths.filter((p) => p !== RULES_FILE);
  if (code.length && confirmedRules(dir).length) {
    const out = runner(dir, ['--skip-missing', ...code], cfg.ruleChecksTimeout);
    if (out) notes.push(`confirmed rules violated in the file you just wrote; fix it now:\n${out}`);
  }
  return notes.length ? { message: notes.join('\n') } : null;
}

export default {
  id: 'rule-checks',
  events: ['post-tool', 'stop'],
  run(ctx, cfg) {
    if (!ctx.kitEnabled) return null;
    return ctx.event === 'stop' ? onStop(ctx, cfg) : onWrite(ctx, cfg);
  },
};
