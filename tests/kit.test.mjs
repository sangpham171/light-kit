import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadKit, lint, build, marked, CLIENT_NAMES, START, END } from '../tools/build.mjs';
import { install } from '../tools/install.mjs';
import { workflowSteps } from '../kit/hooks/lib/workflows.mjs';
import { formatUsage } from '../kit/hooks/lib/usage.mjs';

const tmp = () => mkdtempSync(join(tmpdir(), 'light-kit-'));

// Canonical required/advised evidence rule: written verbatim in the conclusion template, tester, tech-writer and docs.
const EVIDENCE_RULE = 'Required: before/after screenshots of each changed screen for a UI change, and a request/response record with at least one failure case for each new or changed API endpoint. Advised: every other evidence type. Evidence that cannot be captured is written as `not captured — <reason>` with substitute evidence.';
const EVIDENCE_LOG_LINE = 'AC n — evidence type — artifact or command — commit — result';
const EVIDENCE_STORAGE = 'Storage: `specs/<NNN-slug>/evidence/`, descriptive file names, images cropped, at most 500 KB each, no video unless the user asks.';
const EVIDENCE_SECURITY = 'Security: local or test environment and test data only, never production or staging. Redact `Authorization` headers, cookies, keys, tokens and personal data (`<redacted>`); crop screenshots to what the check needs.';
const EVIDENCE_TABLE_HEADER = '| AC | Evidence type | Artifact or command | Commit | Result |';
// Canonical evidence-failure sentences (R-012): each is written verbatim in every file that carries it.
const EVIDENCE_FAILURE = 'An evidence failure is a result that starts with `fail`, a required evidence kind with neither a capture nor a `not captured — <reason>` line, or evidence whose commit is older than the last change to the files its criterion covers. Each one is a `blocker` finding until it is fixed.';
const EVIDENCE_ROLE = 'The evidence role is the tester, or the developer when no tester step runs.';
const EVIDENCE_FIX_BY_CAUSE = 'Fix by cause: the developer fixes wrong behavior in code and tests, the evidence role captures missing or stale evidence again, and the orchestrator asks the user when the acceptance criterion itself is wrong.';
const EVIDENCE_RESULT_WORD = 'Each result starts with `pass`, `fail` or `not captured`.';
const EVIDENCE_RECAPTURE = 'After each fix round, the evidence role runs `git log <commit>..HEAD -- <files>` for each evidence line, with the files its criterion covers, logs the check, and captures again every line it reports changed.';
const EVIDENCE_INTEGRITY = 'Only the evidence role writes evidence; a replaced line is kept and marked `superseded by <commit>`, never otherwise edited or deleted.';
// Canonical token-saving sentences (R-012), request 059.
const RULES_READ = "Read the rules through `node .light-kit/hooks/rules-index.mjs` (`~/.light-kit/hooks/` with a user-level install), which prints each rule's ID, State, Count, Rule and Check before; read `.light-kit/rules.md` itself when you record a change or when the command is unavailable.";
const SMALL_SESSION = "Keep the session small: every model call re-reads the whole session. Delegate broad reading the session has not loaded to subagents with short reports, read only the part of a file you need, and between requests suggest a fresh session to the user in your report, without stopping for it.";
const SUBAGENT_BRIEF = "Give a subagent the request folder path and the applicable confirmed rules, not the artifacts' content, and ask for a report of at most 15 lines besides findings, which are reported in full; the artifact holds the detail.";
// Canonical mode sentences (R-012), request 068.
const STEP_MODES = "Each workflow step states its `mode`. `session`: the main session does the role's work itself, after reading once the role's installed agent file (`.claude/agents/<agent>.md` or the client's equivalent, in the project, then in the user's home) and the step's skill when it names one. `subagent`: the role runs as a subagent, so its work stays independent of the author. The tests of a `tdd: independent` task are always written by light-tester as a subagent, whatever the step's mode.";
const MODE_EXCEPTIONS = "Run a `session` step as a subagent only when it needs broad reading the session has not loaded, when isolated tasks can run in parallel, or when it needs a stronger model than the session's. Never run a `subagent` step in the session while the client supports subagents; when it does not, do the step as a separate pass and record it as `mode: session`.";
const SESSION_MODEL = "A step done in the session runs on the session's model and effort: rate it as usual and pass nothing. When its tier's `minModel` is stronger than the session's model, or an escalation needs more, run it as a subagent.";
const FRESH_SESSION_NOTE = "When the first artifact of a request is written and the session's latest model call already carried at least 100,000 tokens of context (`tokenUsage.freshSessionContext` in `.light-kit/hooks.config.json`; 0 turns it off), `token-usage` adds one note suggesting a fresh session for the request.";
const EVIDENCE_DONE = 'A request is never set to `state: done` while an evidence failure is open: set `state: waiting-for-user` and list the failures under `Blockers / pending questions` in `status.md` and under **Deferred technical debt and open findings** in `60-conclusion.md`. A failure the user accepts is marked `accepted by the user <date>` and is no longer open.';

// Canonical test-first sentences (R-012), request 060.
const TDD_USE = "Build each plan task test-first with the `light-tdd` skill when `TDD` under `## Testing policy` in `.light-kit/project-profile.md` is `on` or missing; with `off`, write or update tests alongside the code.";
const TDD_GOALS = "For each task give its `goals:` (observable behaviours, each traced to an acceptance criterion), and add `tdd: n/a — <kind>` (docs, config, prose-instruction or spike) when no test can check its behaviour.";
const TDD_MODES = "By the task's `level`: easy — write the code and its tests, then run the new tests once with the source change set aside, and each must fail for the expected reason; medium — write all the task's tests and run them once, each must fail for the expected reason, then write the code and rerun until they pass; hard — as medium, then make the tests pass one goal at a time.";
const TDD_USEFUL = "A useful test names the goal it proves, checks an observable result through the public interface, and was seen failing; one test per goal, a table of cases for input variations, no coverage target.";
const TDD_KISS = "Write only the code the failing tests require: no option, layer or setting that no goal needs; refactor only while the tests pass.";
const TDD_FROZEN = "Once a test has been seen failing, change it only when its goal changes, and log the change; after 3 attempts on a task that leave a test failing, stop and report to the orchestrator that the task cannot proceed, so it escalates the task per `light-model-routing`; never weaken the test.";
const TDD_INDEPENDENT = "A hard task marked `tdd: independent` in the plan gets its tests from light-tester, written from the task's goals alone before any code: the orchestrator calls light-tester for that task before the developer starts it.";
const TDD_RED_HEADER = '| Task | Test | Goal | Failure reason |';
const TDD_GOAL_HEADER = '| Task | Goal | Test or check | Result |';
const TDD_REVIEW_FIX = "With `TDD` on, a finding about behaviour is fixed test-first: first a test that fails because of the finding, then the fix.";
const TDD_REVIEW_CHECK = "With `TDD` on: every goal of a task not marked `tdd: n/a` has a red line, every goal has a passing goal check, no code exists that no goal requires, and no test changed after its red run without a logged goal change.";

test('test-first sentences are written verbatim in every file that carries them', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lk-tdd-'));
  install(dir, ['claude']);
  const read = (p) => (p.startsWith('docs/') || p.startsWith('kit/') ? readFileSync(new URL(`../${p}`, import.meta.url), 'utf8') : readFileSync(join(dir, p), 'utf8'));
  const SKILL = '.claude/skills/light-tdd/SKILL.md';
  const carriers = [
    [TDD_USE, ['.claude/agents/light-developer.md', '.claude/skills/light-implement/SKILL.md', 'docs/usage.md']],
    [TDD_GOALS, [SKILL, '.claude/agents/light-tech-lead.md', '.light-kit/templates/40-plan.md', 'docs/usage.md']],
    [TDD_MODES, [SKILL, 'docs/usage.md']],
    [TDD_USEFUL, [SKILL]],
    [TDD_KISS, [SKILL]],
    [TDD_FROZEN, [SKILL]],
    [TDD_INDEPENDENT, [SKILL, '.claude/agents/light-orchestrator.md', '.claude/skills/light-implement/SKILL.md', '.claude/agents/light-tester.md', '.claude/agents/light-tech-lead.md']],
    [TDD_RED_HEADER, [SKILL, '.light-kit/templates/50-implementation.md']],
    [TDD_GOAL_HEADER, [SKILL, '.light-kit/templates/50-implementation.md']],
    [TDD_REVIEW_FIX, [SKILL, '.claude/skills/light-review-cycle/SKILL.md']],
    [TDD_REVIEW_CHECK, [SKILL, '.claude/skills/light-review-checklist/SKILL.md']],
  ];
  const missing = carriers.flatMap(([sentence, paths]) => paths.filter((path) => !read(path).includes(sentence)).map((path) => `${path}: ${sentence.slice(0, 40)}`));
  assert.deepEqual(missing, []);
});

test('token-saving sentences are written verbatim in every file that carries them', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lk-tokens-'));
  install(dir, ['claude']);
  const read = (p) => (p.startsWith('docs/') || p.startsWith('kit/') ? readFileSync(new URL(`../${p}`, import.meta.url), 'utf8') : readFileSync(join(dir, p), 'utf8'));
  const carriers = [
    [RULES_READ, ['.claude/skills/light-rules/SKILL.md', '.light-kit/templates/rules.md', 'docs/usage.md', 'CLAUDE.md']],
    [SMALL_SESSION, ['CLAUDE.md', 'docs/usage.md']],
    [SUBAGENT_BRIEF, ['.claude/agents/light-orchestrator.md', 'docs/usage.md']],
    [STEP_MODES, ['.claude/agents/light-orchestrator.md', '.claude/skills/light-agent-selection/SKILL.md', 'docs/usage.md']],
    [MODE_EXCEPTIONS, ['.claude/agents/light-orchestrator.md', '.claude/skills/light-agent-selection/SKILL.md', 'docs/usage.md']],
    [SESSION_MODEL, ['.claude/skills/light-model-routing/SKILL.md', 'docs/model-routing.md']],
    [FRESH_SESSION_NOTE, ['kit/hooks/README.md', 'docs/usage.md']],
  ];
  for (const [sentence, paths] of carriers) for (const path of paths) assert.ok(read(path).includes(sentence), `${path}: ${sentence.slice(0, 40)}`);
  assert.match(read('CLAUDE.md'), /node \.light-kit\/hooks\/rules-index\.mjs/);
  const home = mkdtempSync(join(tmpdir(), 'lk-tokens-user-'));
  install(home, ['claude'], { level: 'user' });
  assert.ok(existsSync(join(home, '.light-kit/hooks/rules-index.mjs'))); // the user-level path RULES_READ names
});

test('a generated script keeps its shebang on the first line', () => {
  assert.equal(marked('#!/usr/bin/env node\nx'), '#!/usr/bin/env node\n// light-kit:generated\nx');
  assert.equal(marked('x'), '// light-kit:generated\nx');
});

test('kit lints clean', () => {
  assert.deepEqual(lint(loadKit()), []);
});

test('lint catches unknown agent in a workflow', () => {
  const kit = loadKit();
  kit.workflows[0].body += '\n9. x — agent: nobody';
  assert.match(lint(kit).join('\n'), /unknown agent nobody/);
});

// 068: each step says where it runs, for each of its agents.
const withStep = (line) => { const kit = loadKit(); kit.workflows[0].body += `\n99. ${line}\n`; return lint(kit); };
test('lint wants a mode for every agent of a workflow step, and reviewers as subagents', () => {
  const w = loadKit().workflows[0].meta.name;
  assert.deepEqual(withStep('a — agent: light-developer — mode: session — writes: x.md'), []);
  assert.deepEqual(withStep('a (parallel) — agents: light-tester, light-reviewer — mode: session (light-tester), subagent (light-reviewer) — writes: x.md'), []);
  assert.deepEqual(withStep('a — agent: light-developer — writes: x.md'), [`workflow ${w}: step a gives light-developer no mode`]);
  assert.deepEqual(withStep('a — agents: light-tester, light-developer — mode: session (light-tester) — writes: x.md'), [`workflow ${w}: step a gives light-developer no mode`]);
  assert.deepEqual(withStep('a — agent: light-developer — mode: inline — writes: x.md'), [`workflow ${w}: step a gives light-developer no mode`]);
  for (const agent of ['light-reviewer', 'light-security-reviewer', 'light-brainstormer'])
    assert.deepEqual(withStep(`a — agent: ${agent} — mode: session — writes: x.md`), [`workflow ${w}: step a must run ${agent} as a subagent`]);
});

test('workflow steps: working roles run in the session, reviewers as subagents', () => {
  const modes = {};
  for (const w of loadKit().workflows) for (const step of workflowSteps(w.body)) for (const agent of step.agents) (modes[agent] ??= new Set()).add(step.modes[agent]);
  const flat = Object.fromEntries(Object.entries(modes).map(([a, s]) => [a, [...s].join()]));
  assert.deepEqual(flat, {
    'light-orchestrator': 'session', 'light-tech-lead': 'session', 'light-developer': 'session', 'light-tester': 'session', 'light-tech-writer': 'session',
    'light-product-owner': 'session', 'light-business-analyst': 'session', 'light-architect': 'session', 'light-ux-designer': 'session',
    'light-reviewer': 'subagent', 'light-security-reviewer': 'subagent',
  });
});

test('every client produces agents and skills', () => {
  const kit = loadKit();
  for (const c of CLIENT_NAMES) {
    const paths = build(kit, [c]).map((f) => f.path);
    for (const a of kit.agents) assert.ok(paths.some((p) => p.includes(a.meta.name)), `${c}: agent ${a.meta.name}`);
    for (const s of kit.skills) assert.ok(paths.some((x) => x.includes(s.meta.name)), `${c}: skill ${s.meta.name}`);
  }
});

test('commands are skills, so no client gets a prompt or command file', () => {
  const kit = loadKit();
  const commands = ['init', 'bootstrap', 'standardize', 'request', 'triage', 'plan', 'implement', 'review', 'status', 'audit'];
  const where = { claude: (n) => `.claude/skills/${n}/SKILL.md`, copilot: (n) => `.github/skills/${n}/SKILL.md`, codex: (n) => `.agents/skills/${n}/SKILL.md`, cursor: (n) => `.cursor/rules/${n}.mdc` };
  for (const c of CLIENT_NAMES) {
    const paths = build(kit, [c]).map((f) => f.path);
    assert.deepEqual(paths.filter((p) => /\/commands\/|\/prompts\//.test(p)), [], c);
    for (const n of commands) assert.ok(paths.includes(where[c](`light-${n}`)), `${c}: light-${n}`);
  }
  // skill bodies carry no client-specific argument placeholder
  for (const s of kit.skills) assert.doesNotMatch(s.body, /\$ARGUMENTS|\$\{input:/, s.meta.name);
});

test('a request that grew out of a discussion keeps the whole exchange', () => {
  const dir = tmp();
  install(dir, ['claude']);
  const read = (p) => readFileSync(join(dir, p), 'utf8');
  assert.match(read('CLAUDE.md'), /A request is the whole conversation/);
  assert.match(read('CLAUDE.md'), /light-conversation-capture/);
  const skill = read('.claude/skills/light-conversation-capture/SKILL.md');
  assert.match(skill, /final message is not the request/);
  assert.match(skill, /plan mode/i);
  assert.match(skill, /rejected/);
  assert.match(read('.light-kit/templates/00-request.md'), /## Conversation context/);
  assert.match(read('.light-kit/templates/00-request.md'), /### Decisions/);
  assert.match(read('.claude/agents/light-orchestrator.md'), /light-conversation-capture/);
  assert.match(read('.claude/skills/light-request/SKILL.md'), /light-conversation-capture/);
});

test('earlier requests are checked before understanding and discovery, read from the end backwards', () => {
  const dir = tmp();
  install(dir, ['claude']);
  const read = (p) => readFileSync(join(dir, p), 'utf8');
  const order = /`60-conclusion\.md`.*`50-implementation\.md`.*`20-discovery\.md`/;
  const skill = read('.claude/skills/light-discovery/SKILL.md');
  assert.match(skill, /same, similar or related work/);
  assert.match(skill, /judge each folder by its name/);
  assert.match(skill, /from the end backwards/);
  assert.match(skill, order);
  assert.match(skill, /stale/);
  assert.match(skill, /current code/);
  assert.match(read('.claude/agents/light-orchestrator.md'), order);
  assert.match(read('.claude/agents/light-business-analyst.md'), order);
  assert.match(read('.light-kit/templates/10-understanding.md'), /## Prior requests/);
  assert.match(read('.light-kit/templates/20-discovery.md'), /## Prior requests/);
});

// Canonical brainstorm-reuse sentences (R-012), request 061.
const BS_REUSE = "When `00-request.md` references a brainstorm map, cite its sections instead of restating them, take only the options the user chose, verify each reused fact against the current code, and write only what is new or changed.";
const BS_FRESH = "For a reused map, the orchestrator runs `git diff --name-only <Code at>..HEAD -- <files the map cites>` and passes the changed files on; only those are read again, and a map whose `Code at:` is missing, `none`, `unknown` or no longer in the history is verified in full.";
const BS_DEPTH = "Score the request with the `light-triage` criteria first: a 2 in ambiguity, novelty or impact, or a `--questions` value, runs a full brainstorm; a 1 in any of them, when the scores do not point to `direct`, runs a quick one; otherwise none.";
const BS_NO_BLOCK = "An automatic brainstorm never stops the request: the orchestrator adopts the proposed default of each open question and lists it in `10-understanding.md`.";
const BS_LOOKUP = "Before deciding on a brainstorm, look in `brainstorms/` for a map whose slug or title matches the request and reference it; when the match is uncertain, name the candidates in `10-understanding.md` and use none. A referenced map is reused, not run again; a `--questions` value then appends a new round to it.";
const BS_PASS = "The orchestrator passes the brainstormer the depth, the ambiguity, novelty and impact scores, the `Code at:` commit (`git rev-parse HEAD`, or `none` outside a git repository) and any `--questions` value; the brainstormer writes the commit it was given, or `unknown` when none was given.";
const BS_QUICK = "A quick brainstorm keeps the framing, 3–5 self-questions (never more than the `Questions` maximum), only the directions the scores point to (ambiguity → Actors, Journey and lifecycle; novelty → Alternatives, Precedent; impact → Second-order effects, Scale and cost), the cases the user did not mention, and options only when more than one is plausible; a full brainstorm runs the whole method.";
const BS_STAMP = "Each round records `Code at: <commit>`: the full hash of `HEAD` when the round is written, or `none` outside a git repository.";

// Canonical brainstorm-header sentences (R-012), request 067.
const MAP_HEADER = "A brainstorm map in `brainstorms/` carries the same header: its `runs:` list has one entry per round (`part: round N`) and its `usage:` list one `- step: round-N` row per round plus a `total` row; each round records `Request: specs/<NNN-slug>` or `Request: none`, and a round run for a request also counts in that request's `brainstorm` step.";
const MAP_APPEND = "Appending a round adds its `runs:` entry and its `round-N` row and keeps the earlier ones as written; a map written before maps had a header gets one when its next round is written, with `unknown` model and thinking for the earlier rounds.";

test('brainstorm maps carry the signed header: the same sentences in the rule, the skill, the agent, the hooks README and the docs', () => {
  const dir = tmp();
  install(dir, ['claude']);
  const read = (p) => (/^(docs|kit)\//.test(p) ? readFileSync(new URL(`../${p}`, import.meta.url), 'utf8') : readFileSync(join(dir, p), 'utf8'));
  const skill = '.claude/skills/light-brainstorm/SKILL.md';
  const agent = '.claude/agents/light-brainstormer.md';
  const carriers = [
    [MAP_HEADER, ['CLAUDE.md', skill, agent, 'kit/hooks/README.md', 'docs/usage.md']],
    [MAP_APPEND, [skill, agent, 'docs/usage.md']],
  ];
  const missing = carriers.flatMap(([sentence, paths]) => paths.filter((p) => !read(p).includes(sentence)).map((p) => `${p}: ${sentence.slice(0, 40)}`));
  assert.deepEqual(missing, []);
  // Rule 12 names maps among the documents it covers; the hooks README rows and the docs list them too.
  assert.match(read('CLAUDE.md'), /audit reports and brainstorm maps in `brainstorms\/`, starts with a header/);
  const hooks = read('kit/hooks/README.md');
  for (const id of ['runs-fill', 'artifact-header', 'token-usage']) assert.match(hooks.split('\n').find((l) => l.startsWith(`| \`${id}\``)) ?? '', /brainstorm maps?/, id);
  assert.match(hooks, /usage-report[\s\S]*a Brainstorms section/);
  assert.match(read('docs/usage.md'), /plus the codebase map, assessment, backlog, audit reports and dated brainstorm maps/);
  assert.match(read('docs/usage.md'), /a Brainstorms section/);
});

test('brainstorm reuse and depth sentences are written verbatim in every file that carries them', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lk-bs-'));
  install(dir, ['claude']);
  const read = (p) => (p.startsWith('docs/') ? readFileSync(new URL(`../${p}`, import.meta.url), 'utf8') : readFileSync(join(dir, p), 'utf8'));
  const skill = '.claude/skills/light-brainstorm/SKILL.md';
  const agent = '.claude/agents/light-brainstormer.md';
  const orch = '.claude/agents/light-orchestrator.md';
  const request = '.claude/skills/light-request/SKILL.md';
  const triage = '.claude/skills/light-triage/SKILL.md';
  const discovery = '.claude/skills/light-discovery/SKILL.md';
  const discoveryTpl = '.light-kit/templates/20-discovery.md';
  const docs = 'docs/usage.md';
  const carriers = [
    [BS_QUICK, [skill, agent, docs]],
    [BS_STAMP, [skill, '.light-kit/templates/brainstorm.md', docs]],
    [BS_NO_BLOCK, [agent, orch, docs]],
    [BS_DEPTH, [orch, request, triage, docs]],
    [BS_LOOKUP, [orch, request, docs]],
    [BS_REUSE, [orch, discovery, discoveryTpl, docs]],
    [BS_FRESH, [orch, discovery, discoveryTpl, docs]],
    [BS_PASS, [orch, agent, docs]],
  ];
  const missing = carriers.flatMap(([sentence, paths]) => paths.filter((path) => !read(path).includes(sentence)).map((path) => `${path}: ${sentence.slice(0, 40)}`));
  assert.deepEqual(missing, []);
  assert.match(read('.light-kit/templates/brainstorm.md'), /## Round 1 — <YYYY-MM-DD>\nCode at: <commit>\nDepth: <quick\|full>/);
  assert.match(read('.light-kit/templates/brainstorm.md'), /\| quick 3-5 \|/);
  assert.match(read(triage), /that second score picks the workflow/);
  assert.match(read('.claude/skills/light-model-routing/SKILL.md'), /Its reason names the depth and the scores that chose it, or `reused <path>`/);
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  for (const doc of [readme, read(docs)]) assert.doesNotMatch(doc, /vague, novel or high-impact|precise, familiar request skips it/);
  assert.match(readme, /quick or full brainstorm chosen from the triage scores/);
});

test('brainstorming diverges across directions before it converges, and never implements', () => {
  const dir = tmp();
  install(dir, ['claude']);
  const read = (p) => readFileSync(join(dir, p), 'utf8');
  const kit = loadKit();
  const where = {
    claude: '.claude/skills/light-brainstorm/SKILL.md',
    copilot: '.github/skills/light-brainstorm/SKILL.md',
    cursor: '.cursor/rules/light-brainstorm.mdc',
    codex: '.agents/skills/light-brainstorm/SKILL.md',
  };
  for (const c of CLIENT_NAMES)
    assert.ok(build(kit, [c]).some((f) => f.path === where[c]), c);
  const skill = read('.claude/skills/light-brainstorm/SKILL.md');
  assert.match(skill, /## 1\. Frame the idea/);
  assert.match(skill, /## 2\. Diverge/);
  assert.match(skill, /## 3\. Converge/);
  assert.match(skill, /## 4\. Write the idea map/);
  assert.ok(skill.indexOf('## 2. Diverge') < skill.indexOf('## 3. Converge'));
  assert.match(skill, /Generate first, judge afterwards/);
  assert.match(skill, /one pass must not close another/);
  assert.match(skill, /Stop when a new pass stops producing new cases/);
  assert.match(skill, /what success looks like/);
  assert.match(skill, /Only after divergence/);
  for (const d of ['Actors', 'Journey and lifecycle', 'Alternatives', 'Solution shape', 'Scale and cost', 'Failure and misuse', 'Second-order effects', 'Precedent'])
    assert.match(skill, new RegExp(`\\| ${d} \\|`), d);
  for (const t of ['Inversion', 'Assumption inventory', 'Constraint shift', 'Analogy'])
    assert.match(skill, new RegExp(`\\*\\*${t}\\*\\*`), t);
  assert.match(skill, /cases absent from the user's wording/);
  assert.match(skill, /2–4 genuinely distinct options/);
  assert.match(skill, /impact × uncertainty/);
  assert.match(skill, /proposed default/);
  assert.match(skill, /pre-planning: do not edit code/);
  for (const s of ['**Framing**', '**Directions**', '**Cases the user did not mention**', '**Options**', '**Assumptions**', '**Open questions**', '**Next step**'])
    assert.ok(skill.includes(s), s);
  assert.match(skill, /brainstorms\/<YYYY-MM-DD>-<slug>\.md/);
  assert.match(skill, /Always write the file before replying/);
  assert.match(skill, /## Round N — <date>/);
  assert.match(skill, /look for an existing file whose slug or title matches/);
  assert.doesNotMatch(skill, /append the map under/);
  assert.doesNotMatch(skill, /^## Brainstorm/m);
  assert.match(skill, /run passes in parallel/);
  // self-questioning: configurable count, current vs expected, security
  assert.match(skill, /\*\*question the idea yourself\*\*, before diverging/);
  assert.match(skill, /Read `Questions` under `## Brainstorm` in `\.light-kit\/project-profile\.md`/);
  assert.match(skill, /A missing or invalid value means `10-20`/);
  assert.match(skill, /`--questions N` or `--questions MIN-MAX` given for this run overrides it/);
  assert.match(skill, /Ask at least MIN; stop between MIN and MAX/);
  assert.match(skill, /`N` alone means exactly N/);
  assert.match(skill, /never ask more than MAX/);
  assert.match(skill, /the profile of the project under discussion/);
  assert.match(skill, /stays `unknown` in the table; its question also goes to \*\*Open questions\*\*/);
  assert.match(skill, /no safe alternative; see Open questions`, set the expected change to `no change`/);
  assert.doesNotMatch(skill, /without the user's consent/);
  assert.match(read('.claude/skills/light-init/SKILL.md'), /\*\*Brainstorm questions\*\* `10-20`/);
  for (const s of ['**Current behavior**', '**Expected change**', '**Security**', '**Security leaks are never recommended.**', '**Questions and answers**'])
    assert.ok(skill.includes(s), s);
  assert.match(skill, /Never invent it/);
  assert.match(skill, /never fall back to the leaking change/);
  assert.match(skill, /none stays only in the chat/);
  assert.match(skill, /never recommend an option that causes a security leak/);
  assert.ok(skill.indexOf('question the idea yourself') < skill.indexOf('## 2. Diverge'));
  assert.match(read('.light-kit/templates/project-profile.md'), /## Brainstorm\nQuestions: 10-20 /);
  assert.match(read('.claude/agents/light-brainstormer.md'), /Never recommend a change that causes a security leak/);
  assert.match(read('.claude/agents/light-brainstormer.md'), /the `--questions` value the orchestrator passes/);
  assert.match(read('.claude/skills/light-request/SKILL.md'), /`--questions N` or `--questions MIN-MAX`, invoke the brainstormer even for a precise request/);
  assert.match(read('.claude/agents/light-orchestrator.md'), /a `--questions` value always invokes it, even for a precise request/);
  const template = read('.light-kit/templates/brainstorm.md');
  for (const s of ['# Brainstorm — ', '## Original idea', '## Round 1 — ', '### Framing', '### Questions and answers', '| # | Question | Current behavior | Expected change | Security |', '### Directions', '### Cases the user did not mention', '### Options', '- Recommendation:', '### Assumptions', '### Open questions', '### Next step'])
    assert.ok(template.includes(s), s);
  assert.match(read('CLAUDE.md'), /light-brainstorm/);
  assert.match(read('CLAUDE.md'), /brainstorms\//);
  const request = read('.claude/skills/light-request/SKILL.md');
  assert.match(request, /light-brainstorm/);
  assert.match(request, /brainstorms\//);
  assert.doesNotMatch(request, /append the map under|lands under|## Brainstorm/);
  for (const p of ['../README.md', '../docs/usage.md']) {
    const doc = readFileSync(new URL(p, import.meta.url), 'utf8');
    assert.doesNotMatch(doc, /append the map under|lands under/, p);
  }
});

test('the orchestrator runs the brainstormer agent for uncertain requests', () => {
  const dir = tmp();
  install(dir, ['claude']);
  const read = (p) => readFileSync(join(dir, p), 'utf8');
  const kit = loadKit();
  for (const c of CLIENT_NAMES) assert.ok(build(kit, [c]).some((f) => f.path.includes('light-brainstormer')), c);
  assert.ok(kit.agents.some((a) => a.meta.name === 'light-brainstormer'));
  const agent = read('.claude/agents/light-brainstormer.md');
  assert.match(agent, /light-brainstorm/);
  assert.match(agent, /Cover \*\*all\*\* use cases/);
  assert.match(agent, /brainstorms\/<YYYY-MM-DD>-<slug>\.md/);
  assert.match(agent, /The map is your only output file; the orchestrator adds the reference line/);
  assert.match(agent, /no code edits, plan tasks, specs artifacts or commits/);
  assert.match(agent, /Return to the orchestrator/);
  const skill = read('.claude/skills/light-brainstorm/SKILL.md');
  assert.match(skill, /method the light-brainstormer agent applies/);
  assert.doesNotMatch(skill, /when a request is vague, novel or high-impact/);
  const orch = read('.claude/agents/light-orchestrator.md');
  assert.match(orch, /light-brainstormer/);
  assert.doesNotMatch(orch, /vague, novel or high-impact/);
  assert.match(orch, /before `10-understanding\.md` and triage/);
  assert.match(orch, /add under `### References`/);
  assert.match(orch, /brainstorm: <level> — <reason>/);
  assert.doesNotMatch(orch, /Skip it for a precise, familiar request/);
  const request = read('.claude/skills/light-request/SKILL.md');
  assert.match(request, /invoke the `light-brainstormer` agent/);
  assert.doesNotMatch(request, /vague, novel or high-impact/);
  assert.match(request, /before `10-understanding\.md` and triage/);
  assert.match(request, /one line, if not already there/);
  const triage = read('.claude/skills/light-triage/SKILL.md');
  assert.doesNotMatch(triage, /Ambiguity, Novelty or Impact is 2/);
  assert.match(triage, /invokes `light-brainstormer`/);
  assert.match(triage, /adds the map's cases and open questions to `10-understanding\.md`/);
  assert.match(read('CLAUDE.md'), /light-orchestrator, light-brainstormer/);
  assert.match(read('.claude/skills/light-model-routing/SKILL.md'), /pre-triage `light-brainstormer` call is rated like the understand step/);
  const usage = readFileSync(new URL('../docs/usage.md', import.meta.url), 'utf8');
  assert.match(usage, /light-orchestrator, light-brainstormer/);
  assert.match(usage, /invokes the `light-brainstormer` agent/);
  assert.match(readFileSync(new URL('../README.md', import.meta.url), 'utf8'), /the `light-brainstormer` agent/);
});

test('the orchestrator adapts the agent roster as the request unfolds, and records why', () => {
  const dir = tmp();
  install(dir, ['claude']);
  const read = (p) => readFileSync(join(dir, p), 'utf8');
  const kit = loadKit();
  for (const c of CLIENT_NAMES)
    assert.ok(build(kit, [c]).some((f) => f.path.includes('light-agent-selection')), c);
  const skill = read('.claude/skills/light-agent-selection/SKILL.md');
  assert.match(skill, /are the \*\*baseline\*\*, chosen from what is known at triage/);
  assert.match(skill, /## 1\. When to re-evaluate/);
  assert.match(skill, /## 2\. What you may change/);
  assert.match(skill, /## 3\. What you must not change/);
  for (const m of ['Add an agent to a step', 'Add a step', 'Skip an optional agent', 'Split a step', 'Repeat a finished step', 'Reorder remaining steps'])
    assert.ok(skill.includes(m), m);
  assert.match(skill, /keep the steps the chosen workflow defines as required/);
  assert.match(skill, /plus `understand` when the workflow has one/);
  assert.match(skill, /`light-reviewer` always runs/);
  assert.match(skill, /where the workflow has a `light-tester`, never drop it when the change alters behavior/);
  assert.match(skill, /add `light-security-reviewer` whenever the change touches/);
  assert.match(skill, /auth, personal data, money, migrations, public interfaces or new dependencies/);
  assert.match(skill, /an agent the user asked for, one a `confirmed` rule in `\.light-kit\/rules\.md` requires/);
  assert.match(skill, /`## Agent plan`/);
  assert.match(skill, /`## Routing`/);
  assert.match(skill, /mark a dropped step as skipped and a split step as split/);
  assert.match(skill, /`runs:` header/);
  const orch = read('.claude/agents/light-orchestrator.md');
  assert.match(orch, /baseline roster/);
  assert.match(orch, /not a fixed list/);
  assert.match(orch, /Before each step and whenever a fact changes the work, apply the `light-agent-selection` skill|before each step and whenever a fact changes the work/);
  assert.match(orch, /light-agent-selection/);
  assert.match(orch, /## Agent plan/);
  assert.match(read('CLAUDE.md'), /light-agent-selection/);
  assert.match(read('CLAUDE.md'), /agents and steps a workflow lists are a baseline/);
  const understanding = read('.light-kit/templates/10-understanding.md');
  assert.match(understanding, /## Agent plan\n<!-- Baseline from the chosen workflow/);
  assert.match(understanding, /\+ light-x — <reason> \(after <event>\)/);
  assert.match(understanding, /- light-y — <reason>/);
  for (const w of ['direct', 'standard', 'full', 'bootstrap', 'standardize']) {
    const text = read(`.light-kit/workflows/${w}.md`);
    assert.match(text, /agents and steps named below are the baseline/, w);
    assert.match(text, /light-agent-selection/, w);
  }
  const routing = read('.claude/skills/light-model-routing/SKILL.md');
  assert.match(routing, /Choose the roster and the model separately/);
  assert.match(routing, /rate the new or repeated step at the moment it is added/);
  assert.match(routing, /mark its Routing line as skipped/);
  const usage = readFileSync(new URL('../docs/usage.md', import.meta.url), 'utf8');
  assert.match(usage, /light-agent-selection/);
  assert.match(usage, /## Agent plan/);
  const routingDoc = readFileSync(new URL('../docs/model-routing.md', import.meta.url), 'utf8');
  assert.match(routingDoc, /`light-agent-selection` decides the agents and steps/);
  assert.deepEqual(lint(kit), []); // the baseline prose does not name a fake agent
});

test('the plan is written before code, even for direct requests', () => {
  const dir = tmp();
  install(dir, ['claude']);
  const read = (p) => readFileSync(join(dir, p), 'utf8');
  assert.match(read('.light-kit/workflows/direct.md'), /plan — agent: light-tech-lead — skill: light-spec-writing — mode: session — writes: 40-plan\.md/);
  assert.match(read('.light-kit/workflows/direct.md'), /is written before code changes/);
  assert.match(read('.claude/skills/light-implement/SKILL.md'), /Do not implement from the chat/);
  assert.match(read('.claude/skills/light-implement/SKILL.md'), /40-plan\.md/);
  assert.match(read('.claude/skills/light-plan/SKILL.md'), /agreed in a discussion/);
  assert.match(read('.claude/agents/light-developer.md'), /written plan/);
  assert.match(read('.light-kit/templates/40-plan.md'), /agreed in a discussion/);
  assert.match(read('.light-kit/hooks.config.json'), /"capture-discussion": "warn"/);
});

test('project rules: a seeded file, a skill, and a before/after loop at every checkpoint', () => {
  const dir = tmp();
  install(dir, ['claude']);
  const read = (p) => readFileSync(join(dir, p), 'utf8');
  const template = read('.light-kit/templates/rules.md');
  assert.match(template, /\| `pending` \|/);
  assert.match(template, /\| `confirmed` \|/);
  assert.match(template, /`Count` is the number of tasks/);
  assert.match(template, /promotion threshold in `\.light-kit\/project-profile\.md` \(default 3\)/);
  const skill = read('.claude/skills/light-rules/SKILL.md');
  assert.match(skill, /## Before a task/);
  assert.match(skill, /## After a task/);
  assert.match(skill, /promotion threshold in `\.light-kit\/project-profile\.md` \(default 3\)/);
  assert.match(skill, /Never renumber or delete a row/);
  assert.match(skill, /only the user can demote or remove/);
  // a rule states the general failure mode, not the one incident
  assert.match(template, /general failure mode, not the incident/);
  assert.match(template, /widen it to the class of case/);
  assert.match(skill, /general failure mode, not the incident/);
  assert.match(skill, /cannot trigger outside its first use case is not added/);
  assert.match(read('CLAUDE.md'), /general failure mode rather than the single incident/);
  assert.match(read('.light-kit/rules.md'), /\| `pending` \|/);
  // the promotion threshold is a per-project setting, defaulting to 3
  assert.match(read('.light-kit/templates/project-profile.md'), /## Rules\nPromotion threshold: 3/);
  assert.match(skill, /\| 0 to N-1 \| `pending` \|/);
  assert.match(skill, /\| N or more \| `confirmed` \|/);
  assert.match(read('.light-kit/rules.md'), /promotion threshold in `\.light-kit\/project-profile\.md` \(default 3\)/);
  assert.match(read('CLAUDE.md'), /promotion threshold in `\.light-kit\/project-profile\.md` \(default 3\)/);
  // no kit source states the threshold as a fixed 3
  const kit = loadKit();
  const sources = [
    kit.core.body,
    ...kit.agents.map((a) => a.body),
    ...kit.skills.map((s) => s.body),
    ...kit.workflows.map((w) => w.body),
    ...kit.templates.map((t) => t.text),
  ];
  for (const text of sources) assert.doesNotMatch(text, /violated 3 times|\b3 or more\b|\b(?:at |after )?(?:three|3) (?:violations?|failures?)\b|reaches 3\b/i);
  assert.match(read('CLAUDE.md'), /Learn from repeated mistakes/);
  assert.match(read('CLAUDE.md'), /Project rules: `\.light-kit\/rules\.md`/);
  assert.match(read('.claude/skills/light-init/SKILL.md'), /create `\.light-kit\/rules\.md`/);
  assert.match(read('.claude/skills/light-implement/SKILL.md'), /apply the `light-rules` skill/);
  assert.match(read('.claude/agents/light-orchestrator.md'), /apply the `light-rules` skill/);
  assert.match(read('.claude/skills/light-review-checklist/SKILL.md'), /`confirmed` rule in `\.light-kit\/rules\.md`/);
  // a review is one trigger, not the only one
  assert.match(skill, /## When rules change/);
  assert.match(skill, /the user reports a bug/);
  assert.match(skill, /still does not work/);
  assert.match(template, /## When to update/);
  assert.match(template, /the user reports a bug/);
  assert.match(read('CLAUDE.md'), /the user reports a bug/);
  assert.match(read('.claude/skills/light-request/SKILL.md'), /still does not work/);
  assert.match(read('.claude/skills/light-implement/SKILL.md'), /failed verification/);
  assert.match(read('.claude/agents/light-orchestrator.md'), /still not working/);
  assert.match(read('.claude/agents/light-tester.md'), /rule trigger/);
  assert.match(read('.claude/skills/light-review-checklist/SKILL.md'), /user-reported bug/);
  for (const w of ['direct', 'standard', 'full', 'bootstrap', 'standardize']) assert.match(read(`.light-kit/workflows/${w}.md`), /skill: light-rules/, w);
  assert.match(read('.light-kit/hooks.config.json'), /"rules-reminder": "warn"/);
  assert.match(read('.light-kit/hooks/README.md'), /`rules-reminder` \| session start/);
  // a confirmed rule is enforced by an executable check the stop hook runs
  for (const text of [template, skill]) {
    assert.match(text, /## Executable checks/);
    assert.match(text, /`\.light-kit\/rule-checks\/R-NNN\.mjs`/);
    assert.match(text, /export const manual|exports `manual = /);
    assert.match(text, /never weaken or delete a check/);
  }
  assert.match(read('CLAUDE.md'), /write its executable check in `\.light-kit\/rule-checks\/`/);
  assert.match(read('.claude/skills/light-review-checklist/SKILL.md'), /check file in `\.light-kit\/rule-checks\/`/);
  assert.match(read('.light-kit/hooks.config.json'), /"rule-checks": "block"/);
  assert.match(read('.light-kit/hooks/README.md'), /`rule-checks` \| after a write, and when the agent stops \| block/);
  assert.ok(existsSync(join(dir, '.light-kit/hooks/check-rules.mjs')));
  assert.ok(existsSync(join(dir, '.light-kit/hooks/usage-report.mjs')));
  assert.ok(existsSync(join(dir, '.light-kit/hooks/rules-index.mjs')));
  assert.doesNotMatch(read('.light-kit/hooks.config.json'), /extraDefectPatterns/);
  assert.doesNotMatch(read('.light-kit/templates/project-hooks.config.json'), /extraDefectPatterns/);
  assert.doesNotMatch(read('.light-kit/hooks/README.md'), /extraDefectPatterns/);
  for (const f of loadKit().hooks) assert.doesNotMatch(f.text, /extraDefectPatterns/, f.rel);
  assert.doesNotMatch(readFileSync('docs/safety-hooks.md', 'utf8'), /extraDefectPatterns/);
  assert.doesNotMatch(read('.claude/skills/light-hooks-config/SKILL.md'), /extraDefectPatterns/);
  // the templates are kit copies, so a reinstall refreshes them; the project's own documents survive
  writeFileSync(join(dir, '.light-kit/templates/rules.md'), '# Project rules\n\n| R-001 | confirmed | 3 | Keep this template row. |\n');
  writeFileSync(join(dir, '.light-kit/rules.md'), '# Project rules\n\n| R-002 | confirmed | 3 | Keep this project row. |\n');
  install(dir, ['claude']);
  assert.doesNotMatch(read('.light-kit/templates/rules.md'), /Keep this template row/);
  assert.match(read('.light-kit/templates/rules.md'), /\| `pending` \|/);
  assert.match(read('.light-kit/rules.md'), /Keep this project row/);
});

test('install into empty dir, then second run changes nothing', () => {
  const dir = tmp();
  const first = install(dir, CLIENT_NAMES);
  assert.ok(first.written.length > 30);
  assert.ok(existsSync(join(dir, '.claude/agents/light-orchestrator.md')));
  assert.ok(existsSync(join(dir, '.light-kit/workflows/full.md')));
  const second = install(dir, CLIENT_NAMES);
  assert.equal(second.written.length, 0);
});

test('existing instruction files are preserved', () => {
  const dir = tmp();
  mkdirSync(join(dir, '.github'));
  writeFileSync(join(dir, 'CLAUDE.md'), '# Mine\nkeep this\n');
  writeFileSync(join(dir, '.github/copilot-instructions.md'), 'copilot mine\n');
  install(dir, ['claude', 'copilot']);
  const claude = readFileSync(join(dir, 'CLAUDE.md'), 'utf8');
  assert.match(claude, /^# Mine\nkeep this\n/);
  assert.ok(claude.includes(START) && claude.includes(END));
  const before = claude;
  install(dir, ['claude', 'copilot']);
  assert.equal(readFileSync(join(dir, 'CLAUDE.md'), 'utf8'), before);
});

test('unmanaged files are skipped, not overwritten', () => {
  const dir = tmp();
  mkdirSync(join(dir, '.claude/agents'), { recursive: true });
  writeFileSync(join(dir, '.claude/agents/light-developer.md'), 'my own developer agent');
  const r = install(dir, ['claude']);
  assert.ok(r.skipped.includes('.claude/agents/light-developer.md'));
  assert.equal(readFileSync(join(dir, '.claude/agents/light-developer.md'), 'utf8'), 'my own developer agent');
});

test('dry run writes nothing', () => {
  const dir = tmp();
  install(dir, ['claude'], { dryRun: true });
  assert.equal(existsSync(join(dir, 'CLAUDE.md')), false);
});

test('re-install keeps a filled-in project profile', () => {
  const dir = tmp();
  install(dir, ['claude']);
  const profile = join(dir, '.light-kit/project-profile.md');
  writeFileSync(profile, '# Project profile\nTypeScript, vitest\n');
  install(dir, ['claude']);
  assert.match(readFileSync(profile, 'utf8'), /TypeScript, vitest/);
  assert.doesNotMatch(readFileSync(join(dir, 'CLAUDE.md'), 'utf8'), /Languages and frameworks/);
});

test('bootstrap workflow and skill are generated', () => {
  const dir = tmp();
  install(dir, ['claude']);
  assert.ok(existsSync(join(dir, '.light-kit/workflows/bootstrap.md')));
  assert.ok(existsSync(join(dir, '.claude/skills/light-bootstrap/SKILL.md')));
  assert.ok(existsSync(join(dir, '.claude/skills/light-codebase-map/SKILL.md')));
});

test('adopt assessment: skill, standardize workflow and skill are generated and wired', () => {
  const dir = tmp();
  install(dir, ['claude']);
  assert.ok(existsSync(join(dir, '.claude/skills/light-project-assessment/SKILL.md')));
  assert.ok(existsSync(join(dir, '.light-kit/workflows/standardize.md')));
  assert.ok(existsSync(join(dir, '.claude/skills/light-standardize/SKILL.md')));
  const init = readFileSync(join(dir, '.claude/skills/light-init/SKILL.md'), 'utf8');
  assert.match(init, /project-assessment/);
  assert.match(init, /Do not change any project code now/);
  assert.doesNotMatch(init, /ask which items to accept/);
  assert.match(readFileSync(join(dir, '.light-kit/workflows/standardize.md'), 'utf8'), /skip items marked `rejected`/);
  const skill = readFileSync(join(dir, '.claude/skills/light-project-assessment/SKILL.md'), 'utf8');
  assert.match(skill, /Never propose:\*\* refactors/);
  assert.match(skill, /Behavior-preserving/);
});

test('tech debt and review cycle: skills, workflow steps, templates and config are wired', () => {
  const dir = tmp();
  install(dir, ['claude']);
  const read = (p) => readFileSync(join(dir, p), 'utf8');
  assert.match(read('.claude/skills/light-tech-debt/SKILL.md'), /Resolve it/);
  assert.match(read('.claude/skills/light-tech-debt/SKILL.md'), /Defer only with a reason/);
  const cycle = read('.claude/skills/light-review-cycle/SKILL.md');
  assert.match(cycle, /default \*\*1\*\*/);
  assert.match(cycle, /Stop early/);
  assert.match(cycle, /--review-turns N/);
  for (const w of ['direct', 'standard', 'full', 'bootstrap', 'standardize']) {
    const text = read(`.light-kit/workflows/${w}.md`);
    assert.match(text, /implement — agent: light-developer — skill: light-tech-debt/, w);
    assert.match(text, /fix — agent: light-developer — skill: light-review-cycle/, w);
  }
  assert.match(read('.light-kit/workflows/standardize.md'), /never fix debt beyond the backlog items/);
  assert.match(read('.light-kit/templates/50-implementation.md'), /## Technical debt/);
  assert.match(read('.light-kit/templates/50-implementation.md'), /## Review rounds/);
  assert.match(read('.light-kit/templates/60-conclusion.md'), /Deferred technical debt and open findings/);
  assert.match(read('.light-kit/templates/status.md'), /review_turns/);
  assert.match(read('.light-kit/project-profile.md'), /Review turns: 1/);
  assert.match(read('.claude/skills/light-request/SKILL.md'), /--review-turns/);
  assert.match(read('.claude/skills/light-init/SKILL.md'), /Review turns/);
  assert.match(read('.claude/skills/light-init/SKILL.md'), /without asking/);
  assert.match(read('.claude/agents/light-developer.md'), /tech-debt/);
  assert.match(read('.claude/agents/light-developer.md'), /review-cycle/);
  assert.match(read('.claude/agents/light-reviewer.md'), /Technical debt/);
  assert.match(read('.claude/agents/light-orchestrator.md'), /Review turns/);
  assert.match(read('.claude/agents/light-tech-writer.md'), /Deferred technical debt/);
  assert.match(read('CLAUDE.md'), /Finish properly/);
});

test('concise communication rules live in the global instructions of every client, not in each agent', () => {
  const dir = tmp();
  install(dir, ['claude', 'codex', 'cursor']);
  const read = (p) => readFileSync(join(dir, p), 'utf8');
  for (const f of ['CLAUDE.md', 'AGENTS.md']) {
    assert.match(read(f), /## Communication \(saves tokens\)/, f);
    assert.match(read(f), /no greetings, praise, apologies, filler/, f);
    assert.match(read(f), /Never trade clarity or safety for brevity/, f);
  }
  // stated once in the global instructions, not repeated in each agent
  for (const a of ['orchestrator', 'developer', 'reviewer', 'tech-writer']) assert.doesNotMatch(read(`.claude/agents/light-${a}.md`), /Be concise/, a);
  assert.match(read('.cursor/rules/light-kit-core.mdc') ?? '', /Communication/);
  assert.match(read('.light-kit/project-profile.md'), /Style: concise/);
  const home = tmp();
  install(home, ['claude'], { level: 'user' });
  assert.match(readFileSync(join(home, '.claude/CLAUDE.md'), 'utf8'), /## Communication \(saves tokens\)/);
});

test('approval summaries: skill, global rule, gates and agents are wired', () => {
  const dir = tmp();
  install(dir, ['claude']);
  const read = (p) => readFileSync(join(dir, p), 'utf8');
  const skill = read('.claude/skills/light-approval-summary/SKILL.md');
  assert.match(skill, /One screen/);
  assert.match(skill, /Functional first/);
  assert.match(skill, /Trade-offs go in a table/);
  assert.match(skill, /same aspects for every option/);
    for (const w of ['full', 'bootstrap']) {
    assert.match(read(`.light-kit/workflows/${w}.md`), /Decision point:\*\* record/, w);
    assert.doesNotMatch(read(`.light-kit/workflows/${w}.md`), /wait for approval|approval-summary/, w);
  }
  assert.match(skill, /Decide yourself/);
  assert.match(skill, /genuinely equivalent/);
  assert.match(read('CLAUDE.md'), /Decide, don't ask/);
  // the rule is global: no agent repeats it
  for (const a of ['orchestrator', 'product-owner', 'business-analyst', 'architect', 'ux-designer', 'tech-lead', 'tech-writer'])
    assert.doesNotMatch(read(`.claude/agents/light-${a}.md`), /approval-summary|equivalent options|Decide, don't ask/, a);
  assert.match(read('CLAUDE.md'), /Everything the user reads/);
  assert.match(read('.claude/skills/light-codebase-map/SKILL.md'), /In plain words/);
  assert.match(read('.claude/skills/light-project-assessment/SKILL.md'), /approval-summary/);
});

test('commit rules forbid trailers and AI attribution in the instructions', () => {
  const dir = tmp();
  install(dir, ['claude']);
  const read = (f) => readFileSync(join(dir, f), 'utf8');
  assert.match(read('CLAUDE.md'), /Clean commit messages/);
  assert.match(read('CLAUDE.md'), /never any AI attribution/);
  assert.match(read('.claude/skills/light-commit/SKILL.md'), /Only the description of the change/);
  assert.doesNotMatch(read('.claude/skills/light-commit/SKILL.md'), /Request: specs|Task: </);
  assert.doesNotMatch(read('.light-kit/project-profile.md'), /trailer "Request/);
});

test('everything the client shows carries the light- prefix', () => {
  const dir = tmp();
  install(dir, ['claude', 'copilot', 'cursor', 'codex']);
  const names = (p) => readdirSync(join(dir, p));
  for (const p of ['.claude/agents', '.claude/skills', '.github/agents', '.github/skills',
    '.cursor/rules', '.codex/agents', '.agents/skills'])
    for (const n of names(p)) assert.match(n, /^light-/, `${p}/${n}`);
  const loaded = loadKit();
  for (const d of [...loaded.agents, ...loaded.skills]) assert.match(d.meta.name, /^light-/, d.meta.name);
  // no bare names left in the instructions
  const claudeMd = readFileSync(join(dir, 'CLAUDE.md'), 'utf8');
  assert.match(claudeMd, /light-orchestrator/);
  assert.match(claudeMd, /`light-init`/);
  assert.doesNotMatch(claudeMd, /`init`|`commit` skill|apply the `triage`/);
  const orch = readFileSync(join(dir, '.claude/agents/light-orchestrator.md'), 'utf8');
  assert.match(orch, /name: light-orchestrator/);
  assert.match(orch, /`light-project-scope` skill/);
  const wf = readFileSync(join(dir, '.light-kit/workflows/full.md'), 'utf8');
  assert.match(wf, /agents: light-product-owner, light-business-analyst/);
  assert.match(wf, /skill: light-discovery/);
  assert.doesNotMatch(wf, /agents?: (?!light-)[a-z]/);
});

test('upgrade removes obsolete generated files but never your own', () => {
  const dir = tmp();
  mkdirSync(join(dir, '.claude/agents'), { recursive: true });
  mkdirSync(join(dir, '.claude/skills/commit'), { recursive: true });
  mkdirSync(join(dir, '.claude/commands'), { recursive: true });
  writeFileSync(join(dir, '.claude/agents/developer.md'), '---\nname: developer\n---\n<!-- light-kit:generated -->\nold');
  writeFileSync(join(dir, '.claude/skills/commit/SKILL.md'), '---\nname: commit\n---\n<!-- light-kit:generated -->\nold');
  writeFileSync(join(dir, '.claude/commands/init.md'), '---\n---\n<!-- light-kit:generated -->\nold');
  writeFileSync(join(dir, '.claude/agents/mine.md'), 'my own agent');
  writeFileSync(join(dir, '.claude/commands/deploy.md'), 'my own command');
  const preview = install(dir, ['claude'], { dryRun: true });
  assert.deepEqual(preview.removed.sort(), ['.claude/agents/developer.md', '.claude/commands/init.md', '.claude/skills/commit/SKILL.md']);
  assert.ok(existsSync(join(dir, '.claude/agents/developer.md'))); // dry run keeps everything
  const r = install(dir, ['claude']);
  assert.equal(r.removed.length, 3);
  assert.equal(existsSync(join(dir, '.claude/agents/developer.md')), false);
  assert.equal(existsSync(join(dir, '.claude/skills/commit')), false); // emptied folder removed too
  assert.ok(existsSync(join(dir, '.claude/agents/light-developer.md')));
  assert.equal(readFileSync(join(dir, '.claude/agents/mine.md'), 'utf8'), 'my own agent');
  assert.equal(readFileSync(join(dir, '.claude/commands/deploy.md'), 'utf8'), 'my own command');
  assert.equal(install(dir, ['claude']).removed.length, 0); // idempotent
});

test('brainstorm template: a signed header with one runs entry and one usage row per round, plus total', () => {
  const dir = tmp();
  install(dir, ['claude']);
  const text = readFileSync(join(dir, '.light-kit/templates/brainstorm.md'), 'utf8');
  const placeholder = '<input> input · <cache read> cache read · <cache write> cache write · <output> output · <total> total';
  assert.ok(text.startsWith('---\nstep: brainstorm\nruns:\n  - agent: light-brainstormer\n    mode: <session|subagent|unknown>\n    part: round 1\n    model: <model id or unknown>\n    thinking: <reasoning setting or unknown>\n    level: <easy|medium|hard|unknown>\n'
    + `usage:\n  - step: round-1\n    tokens: ${placeholder}\n    time: <time spent or unknown>\n  - step: total\n    tokens: ${placeholder}\n    time: <time spent or unknown>\n---\n`), text.slice(0, 600));
  // Each round names the request it was run for, right after its depth; the pinned round lines stay as they were.
  assert.match(text, /## Round 1 — <YYYY-MM-DD>\nCode at: <commit>\nDepth: <quick\|full>\nRequest: <specs\/NNN-slug or none>\n/);
});

test('artifact headers: every artifact template starts with the runs header and the rule is global', () => {
  const dir = tmp();
  install(dir, ['claude']);
  const read = (p) => readFileSync(join(dir, p), 'utf8');
  // The step template's placeholder takes its labels and order from the line the hook prints, so a
  // change in `formatUsage` fails here instead of leaving the templates on the old shape.
  const labels = formatUsage({ input: 1, cacheRead: 2, cacheWrite: 3, output: 4 })
    .split(' · ').map((cell) => cell.replace(/^[\d,]+\s+/, ''));
  const placeholder = labels.map((label) => `<${label}> ${label}`).join(' · ');
  const runEntry = '  - agent: <agent>\n    mode: <session\\|subagent\\|unknown>\n    part: <what this run produced>\n    model: <model id or unknown>\n    thinking: <reasoning setting or unknown>\n    level: <easy\\|medium\\|hard\\|unknown>\n';
  const headerStart = new RegExp(`^---\\nstep: <step>\\nruns:\\n${runEntry}usage:\\n`);
  const conclusionStart = new RegExp(`^---\\nstep: <step>\\nruns:\\n${runEntry}usage:\\n  - step: <step>\\n`);
  for (const t of ['00-request', '10-understanding', '20-discovery', '30-design', '40-plan', '50-implementation', '60-conclusion']) {
    const text = read(`.light-kit/templates/${t}.md`);
    const conclusion = t === '60-conclusion';
    assert.match(text, conclusion ? conclusionStart : headerStart, t);
    assert.doesNotMatch(text, /## Token usage/, t);
    const indent = conclusion ? '    ' : '  ';
    assert.equal(text.match(new RegExp(`^${indent}tokens: (.+)$`, 'm'))?.[1], placeholder, t);
    assert.match(text, new RegExp(`^${indent}time: <time spent or unknown>$`, 'm'), t);
    if (conclusion) assert.match(text, /^  - step: total\n    tokens: .+\n    time: <time spent or unknown>$/m, t);
    else assert.doesNotMatch(text, /^  - step: <step>$/m, t); // the step sits once, at the top of the header
  }
  assert.match(read('.light-kit/templates/60-conclusion.md'), /^  - step: <step>$/m);
  assert.doesNotMatch(read('.light-kit/templates/status.md'), /runs:|usage:/); // state file, not an artifact
  assert.match(read('CLAUDE.md'), /Sign your artifacts/);
  assert.match(read('CLAUDE.md'), /not the agent that only invoked it/);
  assert.match(read('CLAUDE.md'), /`part:`/);
  assert.match(read('CLAUDE.md'), /token-usage/);
  assert.match(read('CLAUDE.md'), /otherwise `unknown`, never a guess/);
  for (const s of ['light-codebase-map', 'light-project-assessment', 'light-audit']) assert.match(read(`.claude/skills/${s}/SKILL.md`), /`runs:` header/, s);
  assert.match(read('.claude/skills/light-model-routing/SKILL.md'), /`runs:` header/);
  assert.doesNotMatch(read('.light-kit/templates/50-implementation.md'), /task N: level/);
});

test('verification evidence: the conclusion template maps each acceptance criterion to evidence', () => {
  const dir = tmp();
  install(dir, ['claude']);
  const text = readFileSync(join(dir, '.light-kit/templates/60-conclusion.md'), 'utf8');
  const section = text.match(/^## Verification evidence\n([\s\S]*?)^## Deferred technical debt/m)?.[1] ?? '';
  assert.match(section, /^\| AC \| Evidence type \| Artifact or command \| Commit \| Result \|\n\|---\|---\|---\|---\|---\|$/m);
  assert.ok(section.includes('specs/<NNN-slug>/evidence/'));
  assert.ok(section.includes(EVIDENCE_RULE));
});

test('verification evidence: the tester picks typed evidence by change kind, safely', () => {
  const dir = tmp();
  install(dir, ['claude']);
  const text = readFileSync(join(dir, '.claude/agents/light-tester.md'), 'utf8');
  assert.match(text, /^\| UI \|/m);
  assert.match(text, /^\| API \|/m);
  assert.ok(text.includes(EVIDENCE_RULE));
  assert.ok(text.includes('specs/<NNN-slug>/evidence/'));
  assert.match(text, /at most 500 KB each/);
  assert.match(text, /test data only, never production or staging/);
  assert.match(text, /Redact `Authorization` headers/);
  assert.ok(text.includes(EVIDENCE_LOG_LINE));
  assert.match(text, /rule trigger/);
});

test('verification evidence: the tech-writer fills the table only from collected evidence', () => {
  const dir = tmp();
  install(dir, ['claude']);
  const read = (p) => readFileSync(join(dir, p), 'utf8');
  const writer = read('.claude/agents/light-tech-writer.md');
  assert.match(writer, /only from the evidence recorded in `50-implementation.md`/);
  assert.match(writer, /Never add, describe or reword evidence that was not collected/);
  assert.ok(writer.includes('Use the latest line per acceptance criterion that is not marked `superseded by`.'));
  assert.ok(writer.includes('an acceptance criterion with nothing recorded gets `not captured — no evidence recorded` and is listed under **Deferred technical debt and open findings**'));
  assert.ok(writer.includes(EVIDENCE_RULE));
  assert.match(writer, /Deferred technical debt/);
  const log = read('.light-kit/templates/50-implementation.md');
  const section = log.match(/^## Verification \(commands run and results\)\n([\s\S]*?)^## Review rounds/m)?.[1] ?? '';
  assert.ok(section.includes(EVIDENCE_LOG_LINE));
});

test('verification evidence: the required/advised rule reads the same everywhere', () => {
  const dir = tmp();
  install(dir, ['claude']);
  const sources = {
    '.light-kit/templates/60-conclusion.md': readFileSync(join(dir, '.light-kit/templates/60-conclusion.md'), 'utf8'),
    '.claude/agents/light-tester.md': readFileSync(join(dir, '.claude/agents/light-tester.md'), 'utf8'),
    '.claude/agents/light-tech-writer.md': readFileSync(join(dir, '.claude/agents/light-tech-writer.md'), 'utf8'),
    'docs/usage.md': readFileSync(new URL('../docs/usage.md', import.meta.url), 'utf8'),
  };
  for (const [path, text] of Object.entries(sources)) assert.ok(text.includes(EVIDENCE_RULE), path);
  for (const path of ['.claude/agents/light-tester.md', 'docs/usage.md']) {
    assert.ok(sources[path].includes(EVIDENCE_LOG_LINE), path);
    assert.ok(sources[path].includes(EVIDENCE_STORAGE), path);
    assert.ok(sources[path].includes(EVIDENCE_SECURITY), path);
  }
  assert.ok(sources['docs/usage.md'].includes(EVIDENCE_TABLE_HEADER));
  assert.ok(sources['.light-kit/templates/60-conclusion.md'].includes(EVIDENCE_TABLE_HEADER));
});

test('evidence failures: the tester flags, re-captures and owns evidence', () => {
  const dir = tmp();
  install(dir, ['claude']);
  const text = readFileSync(join(dir, '.claude/agents/light-tester.md'), 'utf8');
  const section = text.match(/^## Evidence\n([\s\S]*)$/m)?.[1] ?? '';
  for (const s of [EVIDENCE_RESULT_WORD, EVIDENCE_FAILURE, EVIDENCE_ROLE, EVIDENCE_FIX_BY_CAUSE, EVIDENCE_INTEGRITY]) assert.ok(section.includes(s), s);
  assert.ok(section.includes(EVIDENCE_RECAPTURE + ' Report each evidence failure as a finding that names its AC.'));
  assert.ok(!section.includes('After each fix, capture again'));
});

test('evidence failures: an open one blocks approval and done', () => {
  const dir = tmp();
  install(dir, ['claude']);
  const read = (p) => readFileSync(join(dir, p), 'utf8');
  const checklist = read('.claude/skills/light-review-checklist/SKILL.md');
  const item = checklist.match(/^10\. \*\*Verification evidence\*\*.*$/m)?.[0] ?? '';
  assert.ok(item.includes('**Verification evidence** — every acceptance criterion has a latest evidence line (not marked `superseded by`) that starts with `pass`, or a `not captured — <reason>` line you accept (the user accepts it for a required evidence kind), and the re-capture check after the last fix round is logged.'));
  assert.ok(!item.includes('on the head commit'));
  assert.ok(item.includes(EVIDENCE_FAILURE));
  assert.ok(item.includes('Staleness comes from the logged re-capture check; never `approve` while an evidence failure is open.'));
  const cycle = read('.claude/skills/light-review-cycle/SKILL.md');
  const section = (name) => cycle.match(new RegExp(`^## ${name}[^\\n]*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm'))?.[1] ?? '';
  assert.ok(section('Turns').includes(EVIDENCE_RECAPTURE));
  const findings = section('Findings');
  assert.ok(findings.includes(EVIDENCE_FAILURE));
  assert.ok(findings.includes('A review with an open evidence failure ends `Verdict: changes requested`.'));
  const fixes = section('Fixes');
  assert.ok(fixes.includes(EVIDENCE_ROLE));
  assert.ok(fixes.includes(EVIDENCE_FIX_BY_CAUSE));
  assert.ok(fixes.includes(EVIDENCE_INTEGRITY));
  assert.ok(!fixes.includes('The developer never edits or deletes evidence.'));
  assert.ok(section('Escalate').includes(EVIDENCE_DONE));
});

test('evidence failures: developer, orchestrator, tech-writer and templates agree', () => {
  const dir = tmp();
  install(dir, ['claude']);
  const read = (p) => readFileSync(join(dir, p), 'utf8');
  const developer = read('.claude/agents/light-developer.md');
  assert.ok(developer.includes(EVIDENCE_FIX_BY_CAUSE));
  assert.ok(developer.includes(EVIDENCE_ROLE));
  assert.ok(developer.includes('Never edit or delete recorded evidence; when no tester step runs, you are the evidence role.'));
  const orchestrator = read('.claude/agents/light-orchestrator.md');
  const step6 = orchestrator.match(/^6\. .*$/m)?.[0] ?? '';
  assert.ok(step6.includes(EVIDENCE_ROLE));
  assert.ok(step6.includes(EVIDENCE_RECAPTURE));
  assert.ok((orchestrator.match(/^For `direct` requests.*$/m)?.[0] ?? '').includes('No tester step runs, so the developer is the evidence role, and the `state: done` rule of step 8 applies before the short conclusion.'));
  const step8 = orchestrator.match(/^8\. .*$/m)?.[0] ?? '';
  assert.ok(step8.includes(EVIDENCE_DONE));
  const writer = read('.claude/agents/light-tech-writer.md');
  assert.ok(writer.includes(EVIDENCE_RESULT_WORD));
  assert.ok(writer.includes('A row whose result starts with `fail` is copied as is and also listed under **Deferred technical debt and open findings**; never reword it to pass.'));
  const conclusion = read('.light-kit/templates/60-conclusion.md');
  const evidence = conclusion.match(/^## Verification evidence\n([\s\S]*?)^## Deferred technical debt/m)?.[1] ?? '';
  assert.ok(evidence.includes(EVIDENCE_RESULT_WORD));
  const log = read('.light-kit/templates/50-implementation.md');
  const verification = log.match(/^## Verification \(commands run and results\)\n(<!--[\s\S]*?-->)\n^## Review rounds/m)?.[1] ?? '';
  assert.ok(verification.includes(EVIDENCE_RESULT_WORD));
  assert.ok(verification.includes(EVIDENCE_ROLE));
  assert.ok(verification.includes(EVIDENCE_INTEGRITY));
});

test('evidence failures: each canonical sentence reads the same everywhere', () => {
  const dir = tmp();
  install(dir, ['claude']);
  const read = (p) => (p === 'docs/usage.md' ? readFileSync(new URL('../docs/usage.md', import.meta.url), 'utf8') : readFileSync(join(dir, p), 'utf8'));
  const tester = '.claude/agents/light-tester.md';
  const checklist = '.claude/skills/light-review-checklist/SKILL.md';
  const cycle = '.claude/skills/light-review-cycle/SKILL.md';
  const developer = '.claude/agents/light-developer.md';
  const orchestrator = '.claude/agents/light-orchestrator.md';
  const writer = '.claude/agents/light-tech-writer.md';
  const log = '.light-kit/templates/50-implementation.md';
  const conclusion = '.light-kit/templates/60-conclusion.md';
  const docs = 'docs/usage.md';
  const carriers = [
    [EVIDENCE_FAILURE, [tester, checklist, cycle, docs]],
    [EVIDENCE_ROLE, [tester, developer, cycle, orchestrator, log, docs]],
    [EVIDENCE_FIX_BY_CAUSE, [tester, cycle, developer, docs]],
    [EVIDENCE_RESULT_WORD, [tester, writer, log, conclusion, docs]],
    [EVIDENCE_INTEGRITY, [tester, cycle, log, docs]],
    [EVIDENCE_RECAPTURE, [tester, cycle, orchestrator, docs]],
    [EVIDENCE_DONE, [cycle, orchestrator, docs]],
  ];
  for (const [sentence, paths] of carriers) for (const path of paths) assert.ok(read(path).includes(sentence), path);
});


// Request 065: a typed /light-brainstorm runs in the light-brainstormer agent on Claude only.
const FORK_KEYS = ['context', 'agent', 'background'];
const fmLines = (text) => Object.fromEntries((text.match(/^---\n([\s\S]*?)\n---\n/)?.[1] ?? '').split('\n').map((l) => l.match(/^([\w-]+): (.*)$/)).filter(Boolean).map((m) => [m[1], m[2]]));

test('Claude forks light-brainstorm into light-brainstormer; no other skill or client gets the fork keys', () => {
  const kit = loadKit();
  // The source carries the pairing, so a build that copied it to every client or skill would fail below (R-009).
  assert.deepEqual(kit.skills.filter((s) => s.meta.agent).map((s) => s.meta.name), ['light-brainstorm']);
  const claude = build(kit, ['claude']);
  const fm = fmLines(claude.find((f) => f.path === '.claude/skills/light-brainstorm/SKILL.md').content);
  assert.deepEqual([fm.context, fm.agent, fm.background], ['fork', 'light-brainstormer', 'false']);
  for (const f of claude.filter((x) => /^\.claude\/skills\//.test(x.path) && !x.path.includes('/light-brainstorm/')))
    for (const k of FORK_KEYS) assert.equal(fmLines(f.content)[k], undefined, `${f.path}: ${k}`);
  const others = { copilot: '.github/skills/light-brainstorm/SKILL.md', codex: '.agents/skills/light-brainstorm/SKILL.md', cursor: '.cursor/rules/light-brainstorm.mdc' };
  for (const [c, path] of Object.entries(others)) {
    const f = build(kit, [c]).find((x) => x.path === path);
    assert.ok(f, path);
    for (const k of FORK_KEYS) assert.equal(fmLines(f.content)[k], undefined, `${c}: ${k}`);
  }
});

test('lint reports a skill whose agent names no kit agent', () => {
  const kit = loadKit();
  assert.deepEqual(lint(kit).filter((e) => /names no agent/.test(e)), []);
  const broken = { ...kit, skills: kit.skills.map((s) => (s.meta.name === 'light-brainstorm' ? { ...s, meta: { ...s.meta, agent: 'light-nope' } } : s)) };
  assert.ok(lint(broken).some((e) => /light-brainstorm.*names no agent light-nope/.test(e)), lint(broken).join('\n'));
});

test('the forked light-brainstormer cannot start skills or agents on Claude', () => {
  const agent = build(loadKit(), ['claude']).find((f) => f.path === '.claude/agents/light-brainstormer.md');
  assert.equal(fmLines(agent.content).tools, 'Read, Grep, Glob, Write, Edit');
});

// Canonical fork sentences (R-012), request 065: each is written verbatim in the skill and the agent.
const FORK_COMMIT = "Without a given commit and without a shell, read `.git/HEAD` instead: a hash there is the commit; `ref: refs/heads/<branch>` names it, in `.git/refs/heads/<branch>` or on that ref's line in `.git/packed-refs`. Write that hash, or `unknown` when none of these can be read.";
const FORK_QUESTIONS = "In a fork (the skill run inside the light-brainstormer agent, which returns once), do not stop to ask: adopt each question's proposed default, write the map, and list the questions with their defaults in your reply.";
const FORK_SKILL_TEXT = "When the `light-brainstorm` skill text is already your task, do not read its `SKILL.md` again.";
const FORK_REFERENCE = "In a fork (no orchestrator), add the `00-request.md` reference line yourself as the skill says: it is the only specs edit allowed.";

test('light-brainstormer can run the skill as a fork: commit without a shell, no mid-run questions, no second read', () => {
  const dir = tmp();
  install(dir, ['claude']);
  for (const p of ['.claude/skills/light-brainstorm/SKILL.md', '.claude/agents/light-brainstormer.md']) {
    const text = readFileSync(join(dir, p), 'utf8');
    for (const s of [FORK_COMMIT, FORK_QUESTIONS, FORK_SKILL_TEXT, FORK_REFERENCE]) assert.ok(text.includes(s), `${p}: ${s}`);
  }
});

// Canonical fork-channel sentence (R-012, R-018), request 065: the same text in both hook docs.
const FORK_CHANNEL = "On Claude Code, a skill run as a fork (`/light-brainstorm`, which runs in the light-brainstormer agent) leaves no `Agent` call: on stop, and before a header is reconciled, the hook counts each fork's agent once from the session's `subagents/agent-<id>.meta.json` files that carry no `toolUseId` (an `Agent`-tool spawn carries one and is counted by its call), against the request the fork's prompt names, else the working request. Forks count from the first such scan, whose time the stats keep as `forksSince`: a fork whose record is older, such as one that ran before this version or before a reinstall, is not counted, and `backfill-usage` does not import forks.";

test('the fork counting channel is documented with the same sentence in both hook docs', () => {
  for (const p of ['../docs/safety-hooks.md', '../kit/hooks/README.md'])
    assert.ok(readFileSync(new URL(p, import.meta.url), 'utf8').includes(FORK_CHANNEL), p);
});

// 066: one wording of rule 12's model/thinking sentence, everywhere it is written (R-012).
const RUNS_FILL_RULE = "Write the mode, the model and the reasoning setting when you know them, otherwise `unknown`, never a guess; in Claude Code the `runs-fill` hook replaces an `unknown` or empty value with the run's mode, model and effort from the session record.";
// 068: where a run happened, and what counts as an agent run.
const MODE_FIELD = "`mode:` says where the run happened: `session` when the main session did the role's work itself, `subagent` when the role ran as a subagent.";
const USAGE_SPLIT = "Only an observed run (a call, a fork or a manual record) counts as an agent run; a role credited in a `runs:` header counts apart: under `session` when its `mode:` is `session`, otherwise under `unconfirmed` when no observed run matches it.";
const repoText = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const repoFiles = (dir) => readdirSync(new URL(`../${dir}`, import.meta.url), { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? repoFiles(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));

test('rule 12: the runs-fill sentence is the same in the core rules, the usage guide and the hook README', () => {
  for (const p of ['kit/instructions/core.md', 'docs/usage.md', 'kit/hooks/README.md']) {
    assert.ok(repoText(p).includes(RUNS_FILL_RULE), p);
    assert.ok(repoText(p).includes(MODE_FIELD), p);
  }
});

test('the split between agent runs and header credits is worded the same in the core rules and both hook docs, and no file keeps the old rule', () => {
  for (const p of ['kit/instructions/core.md', 'kit/hooks/README.md', 'docs/safety-hooks.md']) assert.ok(repoText(p).includes(USAGE_SPLIT), p);
  const OLD = /fills? an agent (that|the) .*credit|raises each agent's count/;
  assert.match("fills an agent that a request artifact's `runs:` header credits but no call covered", OLD);
  for (const p of [...repoFiles('kit'), ...repoFiles('docs')].filter((f) => /\.(md|mjs)$/.test(f))) assert.doesNotMatch(repoText(p), OLD, p);
});

test('the runs-fill README row says what happens to an entry several runs share (review F-1.10)', () => {
  const row = repoText('kit/hooks/README.md').split('\n').find((l) => l.startsWith('| `runs-fill`'));
  assert.match(row, /An entry several runs share \(`light-model-routing` allows it for tasks on the same model and level\) gets the effort of the run whose write filled it; a later run with another effort that writes it again gets a mismatch message\./);
});

test('rule 12: no kit source keeps the old "reported by the client" wording', () => {
  const OLD = /when the client or the session context reports them/;
  // The pattern matches the old rule text, so a file still holding it fails.
  assert.match('Write only what you know (the model and the reasoning setting when the client or the session context reports them); otherwise', OLD);
  for (const p of [...repoFiles('kit'), ...repoFiles('docs')].filter((f) => /\.(md|mjs|json)$/.test(f))) assert.doesNotMatch(repoText(p), OLD, p);
});

test('orchestrator: passes no model or thinking values for a subagent\'s runs header', () => {
  assert.ok(repoText('kit/agents/light-orchestrator.md').includes('Do not pass model or thinking values for the `runs:` header in a subagent\'s task; the agent writes what it knows and the hook fills the rest.'));
});
