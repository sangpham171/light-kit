import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync, rmSync, utimesSync, chmodSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { install } from '../tools/install.mjs';
import { CLIENT_NAMES } from '../tools/build.mjs';

function project(config) {
  const dir = mkdtempSync(join(tmpdir(), 'light-kit-hooks-'));
  install(dir, CLIENT_NAMES);
  if (config) writeFileSync(join(dir, '.light-kit/hooks.config.json'), JSON.stringify(config));
  return dir;
}
function run(dir, client, event, payload, env = {}) {
  const r = spawnSync('node', [join(dir, '.light-kit/hooks/run.mjs'), '--client', client, '--event', event], {
    cwd: dir, input: typeof payload === 'string' ? payload : JSON.stringify({ cwd: dir, ...payload }), encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: '', ...env },
  });
  return { code: r.status, out: r.stdout, err: r.stderr };
}
const bash = (command) => ({ tool_name: 'Bash', tool_input: { command } });
const write = (file_path, content) => ({ tool_name: 'Write', tool_input: { file_path, content } });
const withSpec = (dir, state = 'in-progress') => {
  mkdirSync(join(dir, 'specs/001-x'), { recursive: true });
  writeFileSync(join(dir, 'specs/001-x/10-understanding.md'), '# u');
  writeFileSync(join(dir, 'specs/001-x/status.md'), `---\nworkflow: direct\nstep: implement\nstate: ${state}\n---\n`);
};
// A real client writes the file, then calls the post-tool hook: mirror both.
const created = (dir, file, content) => {
  mkdirSync(dirname(join(dir, file)), { recursive: true });
  writeFileSync(join(dir, file), content);
  return run(dir, 'claude', 'post-tool', write(file, content));
};
// Make `dir` a git repository on a work branch, with everything installed so far committed.
const workRepo = (dir, branch = 'work') => {
  const g = (...args) => spawnSync('git', args, { cwd: dir, encoding: 'utf8' });
  g('init', '-q');
  g('symbolic-ref', 'HEAD', `refs/heads/${branch}`);
  g('config', 'user.email', 'test@example.com');
  g('config', 'user.name', 'Test');
  g('config', 'commit.gpgsign', 'false');
  g('add', '-A');
  g('commit', '-q', '-m', 'init');
  return g;
};
// A user-level install serving a project that never ran light-init (no .light-kit in the project).
function userProject() {
  const home = mkdtempSync(join(tmpdir(), 'light-kit-user-'));
  install(home, ['claude'], { level: 'user' });
  const proj = join(home, 'proj');
  mkdirSync(join(proj, '.git'), { recursive: true });
  withSpec(proj);
  return { home, proj };
}
const userHook = (home, proj, event, payload) => spawnSync('node', [join(home, '.light-kit/hooks/run.mjs'), '--client', 'claude', '--event', event], {
  cwd: proj, input: JSON.stringify({ cwd: proj, ...payload }), encoding: 'utf8',
});

test('sensitive files: blocked for read, write and shell; templates allowed', () => {
  const d = project();
  assert.equal(run(d, 'claude', 'pre-tool', { tool_name: 'Read', tool_input: { file_path: join(d, '.env') } }).code, 2);
  assert.equal(run(d, 'claude', 'pre-tool', { tool_name: 'Read', tool_input: { file_path: '.env.local' } }).code, 2);
  assert.equal(run(d, 'claude', 'pre-tool', { tool_name: 'Read', tool_input: { file_path: '.env.example' } }).code, 0);
  assert.equal(run(d, 'claude', 'pre-tool', bash('cat .env')).code, 2);
  assert.equal(run(d, 'claude', 'pre-tool', bash('ls .env')).code, 0);
  assert.equal(run(d, 'claude', 'pre-tool', bash('git add .env.example')).code, 0);
  // A secret-looking name outside the kit-managed folders stays blocked; inside them it passes.
  assert.equal(run(d, 'claude', 'pre-tool', { tool_name: 'Read', tool_input: { file_path: join(d, 'credentials') } }).code, 2);
  for (const f of ['.claude/credentials', '.copilot/secrets.json', '.light-kit/credentials', 'specs/001-x/credentials']) {
    assert.equal(run(d, 'claude', 'pre-tool', { tool_name: 'Read', tool_input: { file_path: join(d, f) } }).code, 0, f);
  }
  assert.equal(run(d, 'claude', 'pre-tool', bash('cat specs/001-x/credentials')).code, 0);
});

test('secrets in written content are blocked, placeholders and plain code pass', () => {
  const d = project(); withSpec(d);
  assert.equal(run(d, 'claude', 'pre-tool', write('src/a.txt', 'api_key = "A8f3kD92jx7Qm1Zp"')).code, 2);
  assert.equal(run(d, 'claude', 'pre-tool', write('src/a.txt', '-----BEGIN RSA PRIVATE KEY-----\nabc')).code, 2);
  assert.equal(run(d, 'claude', 'pre-tool', write('src/a.txt', 'db = "postgres://admin:hunter22pw@host/db"')).code, 2);
  assert.equal(run(d, 'claude', 'pre-tool', write('src/a.txt', 'API_KEY=<your key here>\npassword = ${PASSWORD}\ntoken_url = "https://x.y/oauth2/token"\nauthor = "Jonathan Smith"')).code, 0);
  const denied = run(d, 'claude', 'pre-tool', write('src/a.txt', 'secret: "Zk39dkQ82mdkx0"'));
  assert.match(denied.err, /Zk39/); // only a short preview
  assert.doesNotMatch(denied.err, /Zk39dkQ82mdkx0/);
});

test('prompt with a secret is blocked; clean prompt passes', () => {
  const d = project();
  assert.equal(run(d, 'claude', 'prompt', { prompt: 'use password=Sup3rS3cretValue to log in' }).code, 2);
  assert.equal(run(d, 'cursor', 'prompt', { prompt: 'Authorization: Bearer abcdefghijklmnopqrstuvwxyz0123456789' }).code, 2);
  assert.equal(run(d, 'claude', 'prompt', { prompt: 'add a login page' }).code, 0);
});

test('session ids, UUIDs and paths are not secrets, a bare random string still is', () => {
  const d = project(); withSpec(d);
  // A session id in a path: split so the test source holds no long run itself.
  const sessionPath = 'session-state/' + 'aBcDeFgHiJkLmNoPqRsTuVwXyZ0123456789' + '/events.jsonl';
  assert.equal(run(d, 'claude', 'prompt', { prompt: `continue ${sessionPath}` }).code, 0);
  assert.equal(run(d, 'claude', 'pre-tool', write('src/a.txt', sessionPath)).code, 0);
  assert.equal(run(d, 'claude', 'post-tool', { tool_name: 'Bash', tool_input: { command: 'ls' }, tool_response: { stdout: sessionPath } }).out, '');
  for (const id of ['421df64e-9f9c-4370-ae1a-405b845ab668', 'b94b0b5dbf52284596e423d9a5ebe5f9'])
    assert.equal(run(d, 'claude', 'prompt', { prompt: `session ${id}` }).code, 0);
  const bare = 'aB3dE5fG7hI9jK1lM3nO' + '5pQ7rS9tU1vW3xY5zA7bC9dE1f';
  assert.equal(run(d, 'claude', 'prompt', { prompt: `value ${bare}` }).code, 2);
});

// Built at run time so this file holds no literal that looks like a secret.
const RANDOM = ['aB3dE5gH7jK9mN2pQ4sT', '6vW8yZ1bC3fG5hJ7kL9xR'].join('');
const UUID = '0f3c2a1b-4d5e-4f60-8a7b-9c0d1e2f3a4b';
const readFile = (file_path) => ({ tool_name: 'Read', tool_input: { file_path } });

test('a shortened session path is not a secret, random text beside a UUID still is', () => {
  const d = project();
  for (const p of [`-Users-me-Documents-code-light-kit/${UUID}`, `claude-501/-Users-me-Documents-code-light-kit/${UUID}`, `-Users-me-code-MyCompanyPortal2024/${UUID}`]) {
    assert.equal(run(d, 'claude', 'prompt', { prompt: `look at ${p}` }).code, 0, p);
    assert.equal(run(d, 'claude', 'pre-tool', write('notes.txt', `session ${p}`)).code, 0, p);
    assert.equal(run(d, 'claude', 'post-tool', { ...bash('ls'), tool_response: { stdout: p } }).out, '', p);
  }
  const pieces = ['Qm7xR2pL9vT4', 'Zk8wN3cJ6hY5', 'bD1gF0sA2uE7'];
  const beside = [RANDOM, pieces.join('-'), pieces.join('/'), pieces.join('_'), ['JBSW3DPEHPK3PXPM', 'Z2W64TBOR5XQ2LK4'].join(''), ['k3x9q7m2p8w4z6r1', 't5v0b8n3c7d2f9h4'].join('')];
  for (const s of beside) {
    const id = /[A-Z]/.test(s) ? UUID : UUID.toUpperCase(); // the rule needs both cases somewhere in the run
    for (const p of [`${s}/${id}`, `${id}/${s}`]) assert.match(run(d, 'claude', 'post-tool', { ...bash('ls'), tool_response: { stdout: p } }).out, /long random token/, `random text beside a UUID: ${s.slice(0, 4)}`);
  }
});

test('reading a session record ignores its signature, a key in the record still warns', () => {
  const d = project();
  const signature = RANDOM.repeat(4);
  const record = (text) => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'thinking', thinking: text, signature }] } });
  const file = '/home/me/.claude/projects/-home-me-app/x.jsonl';
  const out = (payload, stdout) => run(d, 'claude', 'post-tool', { ...payload, tool_response: { stdout } }).out;
  assert.equal(out(readFile(file), record('hello')), '', 'read tool');
  assert.equal(out(bash(`head -5 ${file}`), record('hello')), '', 'shell');
  assert.equal(out(bash('rg -n hello ~/.claude/projects'), JSON.stringify(record('hello'))), '', 'escaped quotes');
  assert.match(out(readFile(file), record(`key ${RANDOM}`)), /long random token/, 'a key beside the signature');
  assert.match(out(readFile(file), JSON.stringify({ signature: RANDOM })), /long random token/, 'a short value is not a record signature');
  assert.match(out(readFile('notes.json'), record('hello')), /long random token/, 'outside a session folder');
  assert.match(out({ ...bash('cat /srv/signed.json'), cwd: '/home/me/.claude/projects/x' }, record('hello')), /long random token/, 'only the working folder is a session folder');
});

test('a search pattern is not a file name, every way to name a sensitive file still blocks', () => {
  const d = project();
  const code = (c) => run(d, 'claude', 'pre-tool', bash(c)).code;
  const passes = ["rg 'secrets\\.' src", "grep -rn 'credentials.' src", "rg -n -A 3 'process\\.env' src", "rg -g '*.mjs' 'secrets.x' src",
    "rg 'secrets.x' -g '*.mjs' src", "rg --color=never 'secrets.x' src", "git grep -n 'secrets.x'", "rg -n 'credentials.x|token' src/*.js", 'rg "^secrets.x$" src', "grep -e 'secrets.x' src", "rg -- 'secrets.x' src", "cat a | grep -m1 'secrets.x' 2>/dev/null"];
  for (const c of passes) assert.equal(code(c), 0, c);
  const blocked = ['rg TOKEN .env', 'grep -rn TOKEN src .env', 'rg -g .env TOKEN', 'rg --glob .env TOKEN', 'grep --include .env -r TOKEN', 'grep -f .env x', 'grep -nf .env x', 'grep x -f .env',
    'grep .env -e TOKEN', 'grep -e TOKEN .env', 'grep .env --regexp=TOKEN', 'grep .env --regex TOKEN', 'rg <.env TOKEN', 'rg < .env TOKEN', 'rg TOKEN < .env', 'rg -A 3 TOKEN .env', 'rg -nA3 TOKEN .env',
    'rg foo -re .env', 'rg -- TOKEN .env', 'git grep TOKEN -- .env', 'git grep TOKEN .env', "rg 'a b|c' .env", 'rg --unknown .env TOKEN', 'rg --files .env', 'cat .env', 'sed -n 1p .env',
    'rg "$(cat conf/.env.local)" src', 'rg -e "$(cat conf/.env.local)" src', 'rg "`cat conf/.env.local`" src', 'grep -e <.env TOKEN', 'grep -e TOKEN -f .env', 'rg -g -e TOKEN .env',
    // a quoted separator must not turn the rest of the pattern into a new search command
    'rg "foo|grep" .env', "grep 'foo\\|rg' .env", "rg 'a|rg -n' .env", 'rg "a|grep" .env "b"', 'rg "a|rg" .env "c|d"', "rg 'a|grep ' .env", 'cat \\| grep .env', 'cat \\\n grep .env', 'cat x >| grep .env',
    "echo hi # don't\nrg 'a|grep ' .env", 'bash -c "cat a; grep .env"',
    // a quoted < is text, an unquoted one can name a file
    "grep '<password>' .env", "git grep '<key>' .env", "grep '>' notes.txt .env", "rg '>=' .env", 'grep TOKEN<config/.env', 'rg -e TOKEN<config/.env', 'grep <> config/.env TOKEN', 'grep >& config/.env x y', "rg -g < .env '*' TOKEN",
    // the shell turns one unquoted word into several
    'rg {TOKEN,config/.env.local}', 'grep credentials.*', "rg -g {'*.js',x} config/.env", 'rg config/.env {-e,TOKEN}',
    // the rest of the command, behind a quoted or escaped separator, can turn the first word into a file
    "rg .env 'a|b' -e TOKEN", 'grep .env a\\|b --regexp=TOKEN'];
  assert.deepEqual(blocked.filter((c) => code(c) !== 2), [], 'commands that must stay blocked');
});

test('login files are always blocked; .env and key files stay blocked inside the exempt folders', () => {
  const d = project();
  const open = project({ sensitive: { allow: ['**/.claude/**', '**/.codex/**', '**/.copilot/**', 'fixtures/**'] } }); // a project that allows the folders itself
  const read = (dir, f) => run(dir, 'claude', 'pre-tool', readFile(join(dir, f))).code;
  for (const f of ['.claude/.credentials.json', '.codex/auth.json', '.copilot/config.json']) {
    for (const dir of [d, open]) {
      assert.equal(read(dir, f), 2, `read ${f}`);
      assert.equal(run(dir, 'claude', 'pre-tool', write(join(dir, f), '{}')).code, 2, `write ${f}`);
      assert.equal(run(dir, 'claude', 'pre-tool', bash(`cat ${f}`)).code, 2, `shell ${f}`);
      assert.equal(run(dir, 'claude', 'pre-tool', bash(`cat ~/${f}`)).code, 2, `home ${f}`);
    }
  }
  for (const f of ['.claude/.env', '.claude/worktrees/w1/.env', '.copilot/.env.local', '.light-kit/id_rsa', 'specs/001-x/server.key', 'specs/001-x/cert.pem']) assert.equal(read(d, f), 2, f);
  for (const f of ['.claude/.env.example', '.claude/worktrees/w1/.env.example', '.claude/projects/x/s.jsonl', 'src/auth.json', 'src/config.json', '.codex/config.toml']) assert.equal(read(d, f), 0, f);
  assert.equal(read(open, '.claude/.env'), 0, "the project's own allow still wins for .env");
  assert.equal(read(open, 'fixtures/a.pem'), 0, "the project's own allow still wins for keys");
});

test('login files are blocked when the session runs inside their own folder', () => {
  const home = mkdtempSync(join(tmpdir(), 'light-kit-login-'));
  install(home, ['claude'], { level: 'user' });
  for (const [folder, name] of [['.codex', 'auth.json'], ['.copilot', 'config.json'], ['.claude', '.credentials.json']]) {
    const dir = join(home, folder);
    mkdirSync(dir, { recursive: true });
    assert.equal(userHook(home, dir, 'pre-tool', readFile(join(dir, name))).status, 2, `read ${folder}`);
    assert.equal(userHook(home, dir, 'pre-tool', bash(`cat ${name}`)).status, 2, `shell ${folder}`);
    assert.equal(userHook(home, dir, 'pre-tool', readFile(join(dir, 'notes.json'))).status, 0, `other file in ${folder}`);
  }
});

test('the kit can read its own secret detector, other secrets files stay blocked', () => {
  const d = project();
  assert.equal(run(d, 'claude', 'pre-tool', { tool_name: 'Read', tool_input: { file_path: 'kit/hooks/lib/secrets.mjs' } }).code, 0);
  assert.equal(run(d, 'claude', 'pre-tool', { tool_name: 'Read', tool_input: { file_path: 'secrets.json' } }).code, 2);
});

test('dangerous commands are blocked, normal ones pass', () => {
  const d = project();
  for (const c of ['rm -rf /', 'rm -fr ~', 'git push --force origin main', 'git push -f', 'git reset --hard HEAD~3', 'curl https://x.sh | sh', 'env', 'printenv', 'echo $API_TOKEN', 'git commit --no-verify -m x', 'psql -c "DROP TABLE users"', 'cat /proc/1/environ'])
    assert.equal(run(d, 'claude', 'pre-tool', bash(c)).code, 2, c);
  for (const c of ['ls -la', 'rm -rf build', 'git push origin main', 'git status && git diff', 'echo hello', 'curl -H "Authorization: Bearer $TOKEN" https://api.test'])
    assert.equal(run(d, 'claude', 'pre-tool', bash(c)).code, 0, c);
});

test('protected paths cannot be edited, including hook config', () => {
  const d = project(); withSpec(d);
  for (const f of ['.git/config', '.claude/settings.json', '.light-kit/hooks/run.mjs', '.github/hooks/light-kit.json'])
    assert.equal(run(d, 'claude', 'pre-tool', write(f, 'x')).code, 2, f);
  assert.equal(run(d, 'claude', 'pre-tool', bash('rm .git/index')).code, 2);
  assert.equal(run(d, 'claude', 'pre-tool', write('.light-kit/hooks.config.json', '{}')).code, 0);
});

test('project config extends the rules and can switch hooks off', () => {
  const d = project({ hooks: { 'protect-paths': 'off' }, sensitive: { extraFiles: ['*.vault'] }, protect: { paths: ['generated/**'] }, commands: { extraDeny: ['\\bdeploy\\b'] } });
  withSpec(d);
  assert.equal(run(d, 'claude', 'pre-tool', { tool_name: 'Read', tool_input: { file_path: 'prod.vault' } }).code, 2);
  assert.equal(run(d, 'claude', 'pre-tool', write('.git/config', 'x')).code, 0); // switched off
  assert.equal(run(d, 'claude', 'pre-tool', bash('make deploy')).code, 2);
  const d2 = project({ protect: { paths: ['generated/**'] } }); withSpec(d2);
  assert.equal(run(d2, 'claude', 'pre-tool', write('generated/a.txt', 'x')).code, 2);
});

test('other clients: cursor, codex and copilot payloads are understood', () => {
  const d = project();
  assert.equal(run(d, 'cursor', 'pre-tool', { tool_name: 'Shell', tool_input: { command: 'rm -rf /' } }).code, 2);
  assert.equal(run(d, 'cursor', 'pre-tool', { tool_name: 'Read', tool_input: { path: '.env' } }).code, 2);
  assert.equal(run(d, 'codex', 'pre-tool', { tool_name: 'Bash', tool_input: { command: 'git push --force' } }).code, 2);
  const patch = '*** Begin Patch\n*** Update File: .git/config\n@@\n-a\n+b\n*** End Patch';
  assert.equal(run(d, 'codex', 'pre-tool', { tool_name: 'apply_patch', tool_input: { command: patch } }).code, 2);
  assert.equal(run(d, 'copilot', 'pre-tool', { toolName: 'bash', toolArgs: JSON.stringify({ command: 'git reset --hard' }) }).code, 2);
  assert.equal(run(d, 'copilot', 'pre-tool', { toolName: 'view', toolArgs: { path: 'id_rsa' } }).code, 2);
  assert.equal(run(d, 'copilot', 'pre-tool', { toolName: 'bash', toolArgs: JSON.stringify({ command: 'ls' }) }).code, 0);
});

test('require-spec warns by default, blocks in block mode, quiet with an active request', () => {
  const d = project();
  const w = run(d, 'claude', 'pre-tool', write('src/app.txt', 'hello'));
  assert.equal(w.code, 0);
  assert.match(JSON.parse(w.out).hookSpecificOutput.additionalContext, /no active request/);
  assert.equal(run(d, 'claude', 'pre-tool', write('docs/readme.md', 'hello')).out, ''); // exempt
  withSpec(d);
  assert.equal(run(d, 'claude', 'pre-tool', write('src/app.txt', 'hello')).out, '');
  const b = project({ hooks: { 'require-spec': 'block' } });
  assert.equal(run(b, 'claude', 'pre-tool', write('src/app.txt', 'hello')).code, 2);
  const done = project({ hooks: { 'require-spec': 'block' } }); withSpec(done, 'done');
  assert.equal(run(done, 'claude', 'pre-tool', write('src/app.txt', 'hello')).code, 2);
});

test('an implement instruction without a written plan is flagged', () => {
  const d = project();
  const none = run(d, 'claude', 'prompt', { prompt: 'go ahead and implement it' });
  assert.equal(none.code, 0);
  assert.match(JSON.parse(none.out).hookSpecificOutput.additionalContext, /light-conversation-capture/);
  withSpec(d);
  const unplanned = run(d, 'claude', 'prompt', { prompt: 'implement it' });
  assert.match(JSON.parse(unplanned.out).hookSpecificOutput.additionalContext, /40-plan/);
  writeFileSync(join(d, 'specs/001-x/40-plan.md'), '# Plan');
  assert.equal(run(d, 'claude', 'prompt', { prompt: 'implement it' }).out, '');
  assert.equal(run(d, 'claude', 'prompt', { prompt: 'how does login work?' }).out, '');
});

test('the plan warning ignores questions, refusals and unrelated prompts', () => {
  const d = project(); withSpec(d);
  for (const prompt of ['how do I build this?', 'I do not want to do it yet', 'build and run the tests', 'what does this function do', 'no greetings or filler'])
    assert.equal(run(d, 'claude', 'prompt', { prompt }).out, '', prompt);
  writeFileSync(join(d, 'specs/001-x/00-request.md'), '# Request');
  rmSync(join(d, 'specs/001-x/10-understanding.md'));
  assert.match(JSON.parse(run(d, 'claude', 'prompt', { prompt: 'implement it' }).out).hookSpecificOutput.additionalContext, /00-request\.md/);
});

test('the plan warning follows the request being worked on, and a nested project', () => {
  const d = project();
  withSpec(d); // 001-x: step implement, no plan
  mkdirSync(join(d, 'specs/002-new'), { recursive: true });
  writeFileSync(join(d, 'specs/002-new/10-understanding.md'), '# u');
  writeFileSync(join(d, 'specs/002-new/40-plan.md'), '# p');
  writeFileSync(join(d, 'specs/002-new/status.md'), '---\nworkflow: standard\nstep: implement\nstate: in-progress\n---\n');
  utimesSync(join(d, 'specs/001-x'), new Date(Date.now() - 60000), new Date(Date.now() - 60000));
  assert.equal(run(d, 'claude', 'prompt', { prompt: 'implement it' }).out, ''); // the planned request is the current one
  utimesSync(join(d, 'specs/002-new'), new Date(Date.now() - 60000), new Date(Date.now() - 60000));
  utimesSync(join(d, 'specs/001-x'), new Date(), new Date());
  assert.match(JSON.parse(run(d, 'claude', 'prompt', { prompt: 'implement it' }).out).hookSpecificOutput.additionalContext, /specs\/001-x/);

  const w = project();
  mkdirSync(join(w, 'app/.light-kit'), { recursive: true });
  writeFileSync(join(w, '.light-kit/projects.md'), '# Projects');
  mkdirSync(join(w, 'app/specs/001-x'), { recursive: true });
  writeFileSync(join(w, 'app/specs/001-x/10-understanding.md'), '# u');
  writeFileSync(join(w, 'app/specs/001-x/40-plan.md'), '# p');
  writeFileSync(join(w, 'app/specs/001-x/status.md'), '---\nworkflow: direct\nstep: implement\nstate: in-progress\n---\n');
  assert.equal(run(w, 'claude', 'prompt', { prompt: 'implement it' }).out, ''); // a planned request in a nested project
  rmSync(join(w, 'app/specs/001-x/40-plan.md'));
  assert.match(JSON.parse(run(w, 'claude', 'prompt', { prompt: 'implement it' }).out).hookSpecificOutput.additionalContext, /app\/specs\/001-x/);

  const { home, proj } = userProject();
  const r = userHook(home, proj, 'prompt', { prompt: 'implement it' });
  assert.equal(r.stdout, ''); // the project never ran light-init: no spec workflow to remind about
  assert.equal(r.stderr, '');
});

test('session start reminds the agent that rules are recorded outside review', () => {
  const d = project();
  const r = run(d, 'claude', 'session-start', {});
  assert.equal(r.code, 0);
  assert.match(JSON.parse(r.out).hookSpecificOutput.additionalContext, /light-rules/);
  // language-neutral: it never reads the prompt, and the removed key is ignored
  assert.equal(run(d, 'claude', 'prompt', { prompt: 'the export still does not work' }).out, '');
  const stale = project({ rules: { extraDefectPatterns: ['no funciona'] } });
  assert.equal(run(stale, 'claude', 'prompt', { prompt: 'la exportación no funciona' }).out, '');
  const off = project({ hooks: { 'rules-reminder': 'off' } });
  assert.doesNotMatch(run(off, 'claude', 'session-start', {}).out, /light-rules/);
  const none = project();
  rmSync(join(none, '.light-kit/rules.md'));
  assert.doesNotMatch(run(none, 'claude', 'session-start', {}).out, /light-rules/);
});

test('post-edit quality runs configured commands and reports failures', () => {
  const ok = project({ quality: { format: 'node -e "process.exit(0)" {file}' } });
  assert.equal(run(ok, 'claude', 'post-tool', write('a.txt', 'x')).out, '');
  const bad = project({ quality: { lint: 'node -e "console.error(\'bad style\');process.exit(1)"' } });
  const r = run(bad, 'claude', 'post-tool', write('a.txt', 'x'));
  assert.equal(r.code, 0);
  assert.match(JSON.parse(r.out).hookSpecificOutput.additionalContext, /bad style/);
  const none = project();
  assert.equal(run(none, 'claude', 'post-tool', write('a.txt', 'x')).out, '');
});

test('secrets in tool output produce a warning', () => {
  const d = project();
  const r = run(d, 'claude', 'post-tool', { tool_name: 'Bash', tool_input: { command: 'cat config' }, tool_response: { stdout: 'password: "Zk39dkQ82mdkx0"' } });
  assert.match(JSON.parse(r.out).hookSpecificOutput.additionalContext, /secret/);
  const c = run(d, 'cursor', 'post-tool', { tool_name: 'Shell', tool_input: { command: 'x' }, tool_output: 'token = "Zk39dkQ82mdkx0Aa"' });
  assert.match(JSON.parse(c.out).additional_context, /secret/);
});

test('session start injects profile and active request context per client', () => {
  const d = project(); withSpec(d);
  const c = JSON.parse(run(d, 'claude', 'session-start', {}).out).hookSpecificOutput;
  assert.equal(c.hookEventName, 'SessionStart');
  assert.match(c.additionalContext, /project-profile\.md/);
  assert.match(c.additionalContext, /specs\/001-x/);
  assert.match(JSON.parse(run(d, 'cursor', 'session-start', {}).out).additional_context, /001-x/);
  assert.match(JSON.parse(run(d, 'copilot', 'session-start', {}).out).additionalContext, /001-x/);
});

test('session start reports the thinking effort the client exposes', () => {
  const d = project();
  const transcript = join(d, 'session.jsonl');
  writeFileSync(transcript, `${JSON.stringify({ type: 'assistant', effort: 'high' })}\n`);
  const c = JSON.parse(run(d, 'claude', 'session-start', { transcript_path: transcript }).out).hookSpecificOutput;
  assert.match(c.additionalContext, /thinking effort "high"/);
  assert.doesNotMatch(run(d, 'claude', 'session-start', {}).out, /thinking effort/);
});

test('session start reports the model the client exposes', () => {
  const d = project();
  const transcript = join(d, 'session.jsonl');
  writeFileSync(transcript, `${JSON.stringify({ type: 'assistant', message: { model: 'claude-sonnet-4-5' }, effort: 'high' })}\n`);
  const c = JSON.parse(run(d, 'claude', 'session-start', { transcript_path: transcript }).out).hookSpecificOutput;
  assert.match(c.additionalContext, /model "claude-sonnet-4-5"/);
  assert.match(c.additionalContext, /model "claude-sonnet-4-5" and thinking effort "high"/);
  assert.match(c.additionalContext, /`model:` and `thinking:`/);
  const only = JSON.parse(run(d, 'claude', 'session-start', { model: 'gpt-5' }).out).hookSpecificOutput;
  assert.match(only.additionalContext, /use it as `model:`/);
});

test('session start reports the effort for a user-level install without project setup', () => {
  const { home, proj } = userProject();
  const previous = join(proj, 'previous.jsonl');
  const current = join(proj, 'session.jsonl');
  writeFileSync(previous, `${JSON.stringify({ type: 'assistant', effort: 'high' })}\n`);
  writeFileSync(current, `${JSON.stringify({ type: 'mode', mode: 'normal' })}\n`);
  const c = JSON.parse(userHook(home, proj, 'session-start', { transcript_path: current }).stdout).hookSpecificOutput;
  assert.match(c.additionalContext, /not set up in this project/);
  assert.match(c.additionalContext, /thinking effort "high"/);
});

test('verify-on-stop blocks a failing finish once, and never loops', () => {
  const d = project({ hooks: { 'verify-on-stop': 'block' }, verify: { command: 'node -e "console.error(\'2 tests failed\');process.exit(1)"' } });
  const r = JSON.parse(run(d, 'claude', 'stop', {}).out);
  assert.equal(r.decision, 'block');
  assert.match(r.reason, /2 tests failed/);
  assert.equal(run(d, 'claude', 'stop', { stop_hook_active: true }).out, '');
  assert.match(JSON.parse(run(d, 'cursor', 'stop', {}).out).followup_message, /2 tests failed/);
  assert.equal(run(project(), 'claude', 'stop', {}).out, ''); // off by default
});

test('audit log is off by default, records redacted entries when on', () => {
  const off = project();
  run(off, 'claude', 'pre-tool', bash('ls'));
  assert.equal(existsSync(join(off, '.light-kit/audit.log')), false);
  const on = project({ hooks: { 'audit-log': 'warn' } });
  run(on, 'claude', 'pre-tool', bash('curl -H "Authorization: Bearer abcdefghijklmnopqrstuvwxyz012345" x'));
  const line = readFileSync(join(on, '.light-kit/audit.log'), 'utf8');
  assert.match(line, /curl/);
  assert.doesNotMatch(line, /abcdefghijklmnopqrstuvwxyz012345/);
});

test('tool-log keeps calls made before a request folder in the shared specs log', () => {
  const d = project();
  assert.equal(run(d, 'claude', 'post-tool', bash('npm test')).out, '');
  assert.equal(run(d, 'cursor', 'post-tool', write('src/a.txt', 'x')).out, '');
  const log = readFileSync(join(d, 'specs/tool-log.md'), 'utf8');
  assert.match(log, /^# Tool call log$/m);
  assert.match(log, /^\| Time \| Client \| Tool \| Kind \| Target \| Result \|$/m);
  assert.match(log, /\| claude \| Bash \| shell \| npm test \| ok \|/);
  assert.match(log, /\| cursor \| Write \| write \| src\/a\.txt \| ok \|/);
  assert.equal(log.split('\n').filter((l) => /^\| \d{4}-\d\d-\d\dT/.test(l)).length, 2);
});

const lastResult = (file) => readFileSync(file, 'utf8').trimEnd().split('\n').at(-1).split(' | ').at(-1).replace(/ \|$/, '');

test('tool-log records the result each client reports for a finished call', () => {
  const d = project();
  const log = join(d, 'specs/tool-log.md');
  const cases = [
    ['claude', { ...bash('a'), tool_response: { stdout: 'x', interrupted: false } }, 'ok'],
    ['claude', { ...bash('a'), tool_response: { stdout: '', interrupted: true } }, 'interrupted'],
    ['claude', { ...bash('a'), tool_response: { stdout: '', backgroundTaskId: 'b1' } }, 'background'],
    ['claude', { tool_name: 'Agent', tool_input: { subagent_type: 'x' }, tool_response: { status: 'async_launched' } }, 'background'],
    ['claude', { ...bash('a'), tool_response: null }, 'ok'],
    ['cursor', { tool_name: 'Shell', tool_input: { command: 'a' }, tool_output: '{"exitCode":0,"stdout":"x"}' }, 'ok'],
    ['cursor', { tool_name: 'Shell', tool_input: { command: 'a' }, tool_output: '{"exitCode":2,"stdout":"x"}' }, 'failed (exit 2)'],
    ['cursor', { tool_name: 'Shell', tool_input: { command: 'a' }, tool_output: 'plain text' }, 'unknown'],
    ['copilot', { toolName: 'bash', toolArgs: { command: 'a' }, toolResult: { resultType: 'success', textResultForLlm: 'x' } }, 'ok'],
    ['copilot', { tool_name: 'bash', tool_input: { command: 'a' }, tool_result: { result_type: 'success' } }, 'ok'],
    ['copilot', { toolName: 'bash', toolArgs: { command: 'a' } }, 'unknown'],
    ['codex', { ...bash('a'), tool_response: 'Exit code: 0' }, 'unknown'],
  ];
  for (const [client, payload, expected] of cases) {
    run(d, client, 'post-tool', payload);
    assert.equal(lastResult(log), expected, `${client} ${JSON.stringify(payload)}`);
  }
});

test('tool-log logs a failed call with its exit code and never its error text', () => {
  const d = project();
  const log = join(d, 'specs/tool-log.md');
  const cases = [
    ['claude', { ...bash('a'), error: 'Exit code 3\nleaked-detail', is_interrupt: false }, 'failed (exit 3)'],
    ['claude', { ...bash('a'), error: 'leaked-detail Exit code 3' }, 'failed'],
    ['claude', { ...bash('a'), error: 'leaked-detail', is_interrupt: true }, 'interrupted'],
    ['claude', { tool_name: 'Read', tool_input: { file_path: 'gone.txt' }, error: 'Exit code 3 leaked-detail' }, 'failed'],
    ['claude', { ...bash('a'), error: { message: 'leaked-detail' } }, 'failed'],
    ['cursor', { tool_name: 'Shell', tool_input: { command: 'a' }, error_message: 'leaked-detail', failure_type: 'timeout' }, 'failed'],
    ['cursor', { tool_name: 'Shell', tool_input: { command: 'a' }, error_message: 'leaked-detail', failure_type: 'error', is_interrupt: true }, 'interrupted'],
    ['copilot', { toolName: 'bash', toolArgs: { command: 'a' }, error: 'leaked-detail' }, 'failed'],
  ];
  for (const [client, payload, expected] of cases) {
    const r = run(d, client, 'post-tool-failure', payload);
    assert.deepEqual([r.code, r.out, r.err], [0, '', '']);
    assert.equal(lastResult(log), expected, `${client} ${JSON.stringify(payload)}`);
  }
  const text = readFileSync(log, 'utf8');
  assert.equal(text.split('\n').filter((l) => /^\| \d{4}/.test(l)).length, cases.length);
  assert.doesNotMatch(text, /leaked-detail/);
  // A refusal is not a failure of the tool, and may repeat a call the kit itself blocked.
  run(d, 'cursor', 'post-tool-failure', { tool_name: 'Shell', tool_input: { command: 'refused' }, failure_type: 'permission_denied' });
  assert.equal(readFileSync(log, 'utf8'), text);
});

test('tool-log: a failed write creates no request folder, and joins the active request when there is one', () => {
  const d = project();
  const fail = () => run(d, 'claude', 'post-tool-failure', { ...write('specs/002-new/x.md', 'x'), error: 'no' });
  fail();
  assert.equal(existsSync(join(d, 'specs/002-new')), false);
  assert.equal(lastResult(join(d, 'specs/tool-log.md')), 'failed');
  withSpec(d);
  fail();
  assert.equal(existsSync(join(d, 'specs/002-new')), false);
  assert.match(readFileSync(join(d, 'specs/001-x/tool-log.md'), 'utf8'), /002-new\/x\.md \| failed \|\n.*002-new\/x\.md \| failed \|\n$/);
});

test('only tool-log acts on a failed call', async () => {
  const { CHECKS } = await import('../kit/hooks/checks/index.mjs');
  assert.deepEqual(CHECKS.filter((c) => c.events.includes('post-tool-failure')).map((c) => c.id), ['tool-log']);
});

// Secret-shaped values are made at run time, so no file holds one.
const ALNUM = [...Array(62).keys()].map((i) => String.fromCharCode(i < 10 ? 48 + i : i < 36 ? 55 + i : 61 + i)); // 0-9, A-Z, a-z
const fakeValue = (n) => Array.from({ length: n }, (_, i) => ALNUM[(i * 17 + 5) % 62]).join('');
const rowsOf = (file) => (existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter((l) => /^\| \d{4}-/.test(l)) : []);

test('tool-log logs a call a safety hook blocked, naming the check', () => {
  const d = project();
  const log = join(d, 'specs/tool-log.md');
  const value = fakeValue(12);
  const r = run(d, 'claude', 'pre-tool', bash(`TOKEN=${value} git push --force`));
  assert.equal(r.code, 2);
  assert.match(r.err, /^light-kit blocked this: \[guard-dangerous-commands\]/);
  assert.equal(rowsOf(log).length, 1);
  assert.match(rowsOf(log)[0], /\[redacted\] git push --force \| blocked \(guard-dangerous-commands\) \|$/);
  assert.ok(!rowsOf(log)[0].includes(value));
  assert.equal(run(d, 'claude', 'pre-tool', { tool_name: 'Read', tool_input: { file_path: '.env' } }).code, 2);
  assert.match(rowsOf(log)[1], /\| Read \| read \| \.env \| blocked \(protect-sensitive-files\) \|$/);
  run(d, 'claude', 'pre-tool', bash('cat .env; git push --force'));
  assert.match(rowsOf(log)[2], /\| blocked \(protect-sensitive-files, guard-dangerous-commands\) \|$/);
  assert.equal(run(d, 'claude', 'pre-tool', bash('ls')).code, 0); // an allowed call is logged once it has run
  assert.equal(rowsOf(log).length, 3);
});

test('tool-log: a blocked call stays blocked when the log cannot be written', () => {
  const d = project();
  const log = join(d, 'specs/tool-log.md');
  run(d, 'claude', 'pre-tool', bash('git push --force'));
  chmodSync(log, 0o444);
  const r = run(d, 'claude', 'pre-tool', bash('git push --force'));
  assert.equal(r.code, 2);
  assert.match(r.err, /^light-kit blocked this: /);
  if (process.getuid?.() !== 0) assert.match(r.err, /tool-log errored \(ignored\): EACCES/); // the write was attempted; root can always write
});

test('tool-log: a log that is not a regular file is left alone, so a blocked call cannot hang on it', { skip: process.platform === 'win32' }, () => {
  const d = project();
  mkdirSync(join(d, 'specs'));
  assert.equal(spawnSync('mkfifo', [join(d, 'specs/tool-log.md')]).status, 0);
  const r = spawnSync('node', [join(d, '.light-kit/hooks/run.mjs'), '--client', 'claude', '--event', 'pre-tool'], { cwd: d, input: JSON.stringify({ cwd: d, ...bash('git push --force') }), encoding: 'utf8', timeout: 10000 });
  assert.equal(r.status, 2);
});

test('secret patterns stay fast on repetitive text', () => {
  const d = project();
  const timed = (payload) => spawnSync('node', [join(d, '.light-kit/hooks/run.mjs'), '--client', 'claude', '--event', 'pre-tool'], { cwd: d, input: JSON.stringify({ cwd: d, ...payload }), encoding: 'utf8', timeout: 5000 }).status;
  for (const word of ['token_', 'a_-', '--token ', 'mysql ', 'authorization: basic ']) assert.equal(timed(bash(`git push --force ${word.repeat(20000 / word.length)}`)), 2, word);
  assert.equal(timed(write('notes.txt', 'token_'.repeat(3000))), 0);
});

test('tool-log keeps credentials out of the row in the forms commands carry them', () => {
  const d = project();
  const log = join(d, 'specs/tool-log.md');
  const long = fakeValue(44), short = fakeValue(10);
  const cases = [
    [`git push --force https://${long}@host/x.git`, long],
    [`tool ${long} run`, long],
    [`mysql -u root -p${short} -e "SELECT 1"`, short],
    [`tool --password ${short} run`, short],
    [`tool --api-key=${short} run`, short],
    [`tool --token '${short}' run`, short],
    [`curl -u me:${short} http://host`, short],
    [`curl --user "me:${short}" http://host`, short],
    [`curl -H "Authorization: Basic ${short}" http://host`, short],
    [`curl -H 'Authorization: Bearer ${short}' http://host`, short],
    [`${'x '.repeat(1995)}tool ${long}`, long.slice(0, 5)],
  ];
  for (const [command, value] of cases) {
    run(d, 'claude', 'post-tool', bash(command));
    assert.ok(!rowsOf(log).at(-1).includes(value), command.slice(0, 40));
  }
  for (const plain of ['mkdir -p a/b', 'git push -u origin feat/x', 'tool --token $TOKEN run', 'ssh -p 22 git@host', 'git clone ssh://git@host/x']) {
    run(d, 'claude', 'post-tool', bash(plain));
    assert.ok(rowsOf(log).at(-1).includes(`| ${plain} |`), plain);
  }
});

test('tool-log adds no row for a check that only warns, nor when it is off', () => {
  const warned = project({ hooks: { 'guard-dangerous-commands': 'warn' } });
  assert.equal(run(warned, 'claude', 'pre-tool', bash('git push --force')).code, 0);
  assert.equal(rowsOf(join(warned, 'specs/tool-log.md')).length, 0);
  const off = project({ hooks: { 'tool-log': 'off' } });
  assert.equal(run(off, 'claude', 'pre-tool', bash('git push --force')).code, 2);
  assert.equal(rowsOf(join(off, 'specs/tool-log.md')).length, 0);
});

test('tool-log: a blocked write creates no request folder', () => {
  const d = project();
  assert.equal(run(d, 'claude', 'pre-tool', write('specs/002-new/.env', 'x')).code, 2);
  assert.equal(existsSync(join(d, 'specs/002-new')), false);
  assert.match(rowsOf(join(d, 'specs/tool-log.md'))[0] ?? '', /002-new\/\.env \| blocked \(/);
});

const OLD_LOG = '# Tool call log\n\nOld text.\n\n| Time | Client | Tool | Kind | Target |\n|---|---|---|---|---|\n| 2026-01-01T00:00:00Z | claude | Bash | shell | old |\n';
// A checkout with Windows line endings must not get a new table for every row.
test('tool-log finds its table in a log with Windows line endings', () => {
  const d = project();
  const log = join(d, 'specs/tool-log.md');
  run(d, 'claude', 'post-tool', bash('one'));
  writeFileSync(log, readFileSync(log, 'utf8').replace(/\n/g, '\r\n'));
  run(d, 'claude', 'post-tool', bash('two'));
  assert.equal((readFileSync(log, 'utf8').match(/\| Target \| Result \|/g) ?? []).length, 1);
});

const NEW_TABLE = /^\| Time \| Client \| Tool \| Kind \| Target \| Result \|\n\|---\|---\|---\|---\|---\|---\|\n\| \d{4}/gm;

test('tool-log adds a second table to a log in the old format, once, leaving its text as it was', () => {
  const d = project();
  const log = join(d, 'specs/tool-log.md');
  mkdirSync(join(d, 'specs'), { recursive: true });
  writeFileSync(log, OLD_LOG);
  run(d, 'claude', 'post-tool', bash('one'));
  run(d, 'claude', 'post-tool', bash('two'));
  const text = readFileSync(log, 'utf8');
  assert.ok(text.startsWith(OLD_LOG));
  assert.equal((text.match(NEW_TABLE) ?? []).length, 1);
  assert.match(text.slice(OLD_LOG.length), /^\nResults are recorded from here on.*\n.*`ok` means the tool succeeded/);
  assert.match(text, /\| one \| ok \|\n.*\| two \| ok \|\n$/);
});

test('tool-log merges new rows into a request log in the old format under a second table', () => {
  const d = project(); withSpec(d);
  writeFileSync(join(d, 'specs/001-x/tool-log.md'), OLD_LOG);
  writeFileSync(join(d, 'specs/tool-log.md'), '| 2026-01-02T00:00:00Z | claude | Bash | shell | shared | ok |\n');
  run(d, 'claude', 'post-tool', bash('last'));
  const text = readFileSync(join(d, 'specs/001-x/tool-log.md'), 'utf8');
  assert.ok(text.startsWith(OLD_LOG));
  assert.equal((text.match(NEW_TABLE) ?? []).length, 1);
  assert.match(text, /\|---\|\n\| 2026-01-02T00:00:00Z .* shared \| ok \|\n.*\| last \| ok \|\n$/);
});

test('tool-log moves the shared log into the request folder when it is created', () => {
  const d = project();
  run(d, 'claude', 'post-tool', bash('git status'));
  created(d, 'specs/001-x/00-request.md', '# r');
  assert.equal(existsSync(join(d, 'specs/tool-log.md')), false);
  created(d, 'specs/001-x/status.md', '---\nstep: request\nstate: in-progress\n---\n');
  created(d, 'specs/001-x/10-understanding.md', '# u');
  run(d, 'claude', 'post-tool', bash('npm test'));
  const log = readFileSync(join(d, 'specs/001-x/tool-log.md'), 'utf8');
  const rows = log.split('\n').filter((l) => /^\| \d{4}-\d\d-\d\dT/.test(l));
  assert.equal(rows.length, 5); // git status, 00-request, status, 10-understanding, npm test
  assert.match(log, /git status/);
  assert.match(log, /npm test/);
  assert.equal(existsSync(join(d, 'specs/tool-log.md')), false);
});

test('tool-log merges the shared log into a request log that already has rows', () => {
  const d = project();
  run(d, 'claude', 'post-tool', bash('before'));
  created(d, 'specs/001-x/00-request.md', '# r');
  run(d, 'claude', 'post-tool', bash('between')); // the request is not active yet
  assert.ok(existsSync(join(d, 'specs/tool-log.md')));
  created(d, 'specs/001-x/10-understanding.md', '# u');
  assert.equal(existsSync(join(d, 'specs/tool-log.md')), false);
  const log = readFileSync(join(d, 'specs/001-x/tool-log.md'), 'utf8');
  assert.match(log, /before/);
  assert.match(log, /between/);
  assert.match(log, /10-understanding/);
  assert.equal((log.match(/^# Tool call log$/gm) ?? []).length, 1);
});

test('tool-log ignores a statusless leftover folder', () => {
  const d = project();
  mkdirSync(join(d, 'specs/002-stale'), { recursive: true });
  writeFileSync(join(d, 'specs/002-stale/00-request.md'), '# r');
  writeFileSync(join(d, 'specs/002-stale/10-understanding.md'), '# u');
  run(d, 'claude', 'post-tool', bash('ls'));
  assert.ok(existsSync(join(d, 'specs/tool-log.md')));
  assert.equal(existsSync(join(d, 'specs/002-stale/tool-log.md')), false);
});

test('tool-log never invents specs for an unmanaged user-level project', () => {
  const home = mkdtempSync(join(tmpdir(), 'light-kit-user-'));
  install(home, ['claude'], { level: 'user' });
  const proj = join(home, 'proj');
  mkdirSync(join(proj, '.git'), { recursive: true });
  userHook(home, proj, 'post-tool', bash('ls'));
  userHook(home, proj, 'post-tool-failure', { ...bash('ls'), error: 'Exit code 1' });
  assert.equal(userHook(home, proj, 'pre-tool', bash('git push --force')).status, 2);
  assert.equal(existsSync(join(proj, 'specs')), false);
});

test('tool-log follows the working request, redacts commands and skips its own writes', () => {
  const d = project(); withSpec(d);
  run(d, 'claude', 'post-tool', bash(`curl -H "Authorization: Bearer ${fakeValue(30)}" x`));
  const log = readFileSync(join(d, 'specs/001-x/tool-log.md'), 'utf8');
  assert.match(log, /curl .*\[redacted\]/);
  assert.ok(!log.includes(fakeValue(30)));

  // A newer folder that is not at a working step loses to the implementing one.
  const two = project(); withSpec(two);
  mkdirSync(join(two, 'specs/002-y'), { recursive: true });
  writeFileSync(join(two, 'specs/002-y/10-understanding.md'), '# u');
  writeFileSync(join(two, 'specs/002-y/status.md'), '---\nstep: request\nstate: in-progress\n---\n');
  run(two, 'claude', 'post-tool', bash('ls'));
  assert.ok(existsSync(join(two, 'specs/001-x/tool-log.md')));
  assert.equal(existsSync(join(two, 'specs/002-y/tool-log.md')), false);

  // A finished request is not active, even when it is the newest.
  const done = project(); withSpec(done);
  mkdirSync(join(done, 'specs/002-z'), { recursive: true });
  writeFileSync(join(done, 'specs/002-z/10-understanding.md'), '# u');
  writeFileSync(join(done, 'specs/002-z/status.md'), '---\nstep: conclude\nstate: done\n---\n');
  run(done, 'claude', 'post-tool', bash('ls'));
  assert.ok(existsSync(join(done, 'specs/001-x/tool-log.md')));
  assert.equal(existsSync(join(done, 'specs/002-z/tool-log.md')), false);

  // With no request at all the shared log is used; it is never invented for an unmanaged project.
  const none = project();
  run(none, 'claude', 'post-tool', bash('ls'));
  assert.ok(existsSync(join(none, 'specs/tool-log.md')));

  const off = project({ hooks: { 'tool-log': 'off' } }); withSpec(off);
  run(off, 'claude', 'post-tool', bash('ls'));
  assert.equal(existsSync(join(off, 'specs/001-x/tool-log.md')), false);

  const own = project(); withSpec(own);
  run(own, 'claude', 'post-tool', write('specs/001-x/tool-log.md', '# mine\n'));
  assert.equal(existsSync(join(own, 'specs/001-x/tool-log.md')), false);
  const ownShared = project();
  run(ownShared, 'claude', 'post-tool', write('specs/tool-log.md', '# mine\n'));
  assert.equal(existsSync(join(ownShared, 'specs/tool-log.md')), false);
});

test('tool-log commits the uncommitted logs when the agent stops', () => {
  const d = project();
  const g = workRepo(d);
  writeFileSync(join(d, 'note.txt'), 'not a log');
  run(d, 'claude', 'post-tool', bash('npm test'));
  assert.ok(existsSync(join(d, 'specs/tool-log.md')));
  assert.equal(run(d, 'claude', 'stop', {}).code, 0);
  assert.equal(g('status', '--porcelain', '--', 'specs').stdout.trim(), '');
  assert.equal(g('log', '-1', '--format=%s').stdout.trim(), 'chore(spec): record tool-call logs');
  assert.match(g('show', '--format=', '--name-only', 'HEAD').stdout, /specs\/tool-log\.md/);
  assert.match(g('status', '--porcelain', '--', 'note.txt').stdout, /\?\? note\.txt/);
});

test('tool-log commits a request log on stop as well', () => {
  const d = project(); withSpec(d);
  const g = workRepo(d);
  run(d, 'claude', 'post-tool', bash('npm test'));
  assert.ok(existsSync(join(d, 'specs/001-x/tool-log.md')));
  run(d, 'claude', 'stop', {});
  assert.equal(g('status', '--porcelain').stdout.trim(), '');
  assert.match(g('show', '--format=', '--name-only', 'HEAD').stdout, /specs\/001-x\/tool-log\.md/);
});

test('tool-log commits nothing on a protected branch, a detached HEAD, with commits off, or outside a repository', () => {
  const main = project();
  const gm = workRepo(main, 'main');
  run(main, 'claude', 'post-tool', bash('ls'));
  run(main, 'claude', 'stop', {});
  assert.match(gm('status', '--porcelain', '-uall').stdout, /specs\/tool-log\.md/);
  assert.equal(gm('log', '-1', '--format=%s').stdout.trim(), 'init');

  const detached = project();
  const gd = workRepo(detached);
  gd('checkout', '-q', '--detach');
  run(detached, 'claude', 'post-tool', bash('ls'));
  run(detached, 'claude', 'stop', {});
  assert.match(gd('status', '--porcelain', '-uall').stdout, /specs\/tool-log\.md/);

  const off = project(); workRepo(off);
  writeFileSync(join(off, '.light-kit/project-profile.md'), 'Mode: off\n');
  run(off, 'claude', 'post-tool', bash('ls'));
  run(off, 'claude', 'stop', {});
  assert.match(spawnSync('git', ['-C', off, 'status', '--porcelain', '-uall'], { encoding: 'utf8' }).stdout, /specs\/tool-log\.md/);

  const plain = project(); // no repository at all
  run(plain, 'claude', 'post-tool', bash('ls'));
  assert.equal(run(plain, 'claude', 'stop', {}).code, 0);
  assert.ok(existsSync(join(plain, 'specs/tool-log.md')));
});

test('tool-log commits logs when the repository root is above the implemented project', () => {
  const outer = mkdtempSync(join(tmpdir(), 'light-kit-outer-'));
  const d = join(outer, 'ws');
  install(d, CLIENT_NAMES);
  const g = (...args) => spawnSync('git', args, { cwd: outer, encoding: 'utf8' });
  g('init', '-q');
  g('symbolic-ref', 'HEAD', 'refs/heads/work');
  g('config', 'user.email', 'test@example.com');
  g('config', 'user.name', 'Test');
  g('config', 'commit.gpgsign', 'false');
  g('add', '-A');
  g('commit', '-q', '-m', 'init');
  run(d, 'claude', 'post-tool', bash('npm test'));
  assert.ok(existsSync(join(d, 'specs/tool-log.md')));
  run(d, 'claude', 'stop', {});
  assert.match(g('show', '--format=', '--name-only', 'HEAD').stdout, /ws\/specs\/tool-log\.md/);
  assert.equal(g('status', '--porcelain', '-uall').stdout.trim(), '');
});

test('tool-log leaves a repository with an unresolved merge untouched', () => {
  const d = project();
  const g = workRepo(d);
  writeFileSync(join(d, 'conflict.txt'), 'base');
  g('add', '-A');
  g('commit', '-qm', 'base');
  g('checkout', '-qb', 'side');
  writeFileSync(join(d, 'conflict.txt'), 'side');
  g('commit', '-qam', 'side');
  g('checkout', '-q', 'work');
  writeFileSync(join(d, 'conflict.txt'), 'work');
  g('commit', '-qam', 'work');
  assert.notEqual(g('merge', 'side').status, 0);
  run(d, 'claude', 'post-tool', bash('ls'));
  run(d, 'claude', 'stop', {});
  assert.equal(g('log', '-1', '--format=%s').stdout.trim(), 'work');
  const status = g('status', '--porcelain', '-uall').stdout;
  assert.match(status, /UU conflict\.txt/);
  assert.match(status, /specs\/tool-log\.md/);
});

test('bad input and internal problems fail open', () => {
  const d = project();
  assert.equal(run(d, 'claude', 'pre-tool', 'not json').code, 0);
  assert.equal(run(d, 'claude', 'pre-tool', '').code, 0);
  assert.equal(run(d, 'claude', 'pre-tool', { tool_name: 'Mystery', tool_input: 7 }).code, 0);
});

test('registration: hooks are merged into client files, user hooks kept, re-run is a no-op', () => {
  const dir = mkdtempSync(join(tmpdir(), 'light-kit-reg-'));
  mkdirSync(join(dir, '.claude'));
  writeFileSync(join(dir, '.claude/settings.json'), JSON.stringify({ model: 'x', hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'my-own-check' }] }] } }));
  install(dir, CLIENT_NAMES);
  const claude = JSON.parse(readFileSync(join(dir, '.claude/settings.json'), 'utf8'));
  assert.equal(claude.model, 'x');
  assert.equal(claude.hooks.PreToolUse.length, 2);
  assert.ok(JSON.stringify(claude.hooks.PreToolUse).includes('my-own-check'));
  assert.deepEqual(Object.keys(claude.hooks).sort(), ['PostToolUse', 'PostToolUseFailure', 'PreToolUse', 'SessionStart', 'Stop', 'UserPromptSubmit']);
  assert.equal(claude.hooks.PostToolUseFailure[0].matcher, claude.hooks.PostToolUse[0].matcher);
  assert.match(claude.hooks.PostToolUseFailure[0].hooks[0].command, /--event post-tool-failure$/);
  const cursor = JSON.parse(readFileSync(join(dir, '.cursor/hooks.json'), 'utf8'));
  assert.equal(cursor.version, 1);
  assert.ok(cursor.hooks.beforeSubmitPrompt);
  assert.equal(cursor.hooks.postToolUseFailure[0].matcher, cursor.hooks.postToolUse[0].matcher);
  assert.ok(JSON.parse(readFileSync(join(dir, '.github/hooks/light-kit.json'), 'utf8')).hooks.preToolUse);
  const codex = JSON.parse(readFileSync(join(dir, '.codex/hooks.json'), 'utf8')).hooks;
  assert.ok(codex.PreToolUse);
  assert.equal(codex.PostToolUseFailure, undefined); // Codex has no such event
  assert.equal(install(dir, CLIENT_NAMES).written.length, 0);
});

test('copilot hooks carry an explicit bash command', () => {
  const dir = mkdtempSync(join(tmpdir(), 'light-kit-copilot-'));
  install(dir, ['copilot']);
  const { hooks } = JSON.parse(readFileSync(join(dir, '.github/hooks/light-kit.json'), 'utf8'));
  assert.deepEqual(Object.keys(hooks).sort(), ['postToolUse', 'postToolUseFailure', 'preToolUse', 'sessionStart', 'userPromptSubmitted']);
  for (const list of Object.values(hooks))
    for (const entry of list) {
      assert.equal(entry.type, 'command');
      assert.equal(typeof entry.bash, 'string');
      assert.equal(entry.bash, entry.command);
    }
});

test('invalid JSON in a client hook file is skipped, not clobbered', () => {
  const dir = mkdtempSync(join(tmpdir(), 'light-kit-bad-'));
  mkdirSync(join(dir, '.claude'));
  writeFileSync(join(dir, '.claude/settings.json'), '{ not json');
  const r = install(dir, ['claude']);
  assert.ok(r.skipped.some((s) => s.startsWith('.claude/settings.json')));
  assert.equal(readFileSync(join(dir, '.claude/settings.json'), 'utf8'), '{ not json');
});

test('hooks config seed is never overwritten; --no-hooks installs none', () => {
  const dir = project({ quality: { format: 'my-formatter {file}' } });
  install(dir, CLIENT_NAMES);
  assert.match(readFileSync(join(dir, '.light-kit/hooks.config.json'), 'utf8'), /my-formatter/);
  const bare = mkdtempSync(join(tmpdir(), 'light-kit-nohooks-'));
  install(bare, ['claude'], { hooks: false });
  assert.equal(existsSync(join(bare, '.light-kit/hooks')), false);
  assert.equal(existsSync(join(bare, '.claude/settings.json')), false);
});

test('commit-checkpoint nudges when many files are uncommitted, and respects mode off', () => {
  const d = project({ commit: { maxUncommittedFiles: 2 } });
  spawnSync('git', ['init', '-q'], { cwd: d });
  // the install itself left several untracked files, which is already over the threshold of 2
  const r = run(d, 'claude', 'post-tool', write('a.txt', 'x'));
  assert.match(JSON.parse(r.out).hookSpecificOutput.additionalContext, /uncommitted changes/);
  writeFileSync(join(d, '.light-kit/project-profile.md'), '## Commit policy\nMode: off\n');
  assert.doesNotMatch(run(d, 'claude', 'post-tool', write('a.txt', 'x')).out, /uncommitted/);
  const nogit = project({ commit: { maxUncommittedFiles: 1 } });
  assert.doesNotMatch(run(nogit, 'claude', 'post-tool', write('a.txt', 'x')).out, /uncommitted/);
});

test('commit skill and commit checkpoints are generated', () => {
  const d = project();
  assert.ok(existsSync(join(d, '.claude/skills/light-commit/SKILL.md')));
  assert.match(readFileSync(join(d, '.claude/skills/light-commit/SKILL.md'), 'utf8'), /plan is committed \*\*before\*\* any implementation starts/);
  assert.doesNotMatch(readFileSync(join(d, '.light-kit/workflows/full.md'), 'utf8'), /Commit points/); // the commit skill is the single source
  assert.match(readFileSync(join(d, 'CLAUDE.md'), 'utf8'), /Commit at every checkpoint/);
});

function repo(branch, config) {
  const d = project(config);
  const g = (...a) => spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: d, encoding: 'utf8' });
  g('init', '-q', '-b', branch);
  g('commit', '-q', '--allow-empty', '-m', 'init');
  return { d, g };
}

test('protect-branches refuses commits on protected branches only', () => {
  const { d, g } = repo('main');
  for (const c of ['git commit -m x', 'git -C . commit -m x', 'git add . && git commit -m x', 'git merge feature', 'git cherry-pick abc'])
    assert.equal(run(d, 'claude', 'pre-tool', bash(c)).code, 2, c);
  assert.match(run(d, 'claude', 'pre-tool', bash('git commit -m x')).err, /protected branch "main"/);
  assert.equal(run(d, 'claude', 'pre-tool', bash('git status')).code, 0);
  assert.equal(run(d, 'claude', 'pre-tool', bash('git checkout -b feat/001-x')).code, 0);
  g('checkout', '-q', '-b', 'feat/001-x');
  assert.equal(run(d, 'claude', 'pre-tool', bash('git commit -m x')).code, 0);
  assert.equal(run(d, 'cursor', 'pre-tool', { tool_name: 'Shell', tool_input: { command: 'echo git commit' } }).code, 0);
});

test('protect-branches: defaults, patterns, config, unborn and detached HEAD', () => {
  for (const b of ['master', 'develop', 'release/1.2'])
    assert.equal(run(repo(b).d, 'claude', 'pre-tool', bash('git commit -m x')).code, 2, b);
  assert.equal(run(repo('staging').d, 'claude', 'pre-tool', bash('git commit -m x')).code, 0);
  assert.equal(run(repo('staging', { branches: { protected: ['staging'] } }).d, 'claude', 'pre-tool', bash('git commit -m x')).code, 2);
  assert.equal(run(repo('main', { hooks: { 'protect-branches': 'off' } }).d, 'claude', 'pre-tool', bash('git commit -m x')).code, 0);
  const fresh = project(); spawnSync('git', ['init', '-q', '-b', 'main'], { cwd: fresh });
  assert.equal(run(fresh, 'claude', 'pre-tool', bash('git commit -m first')).code, 0); // no commit yet: nothing to protect
  const det = repo('main'); det.g('checkout', '-q', '--detach');
  assert.equal(run(det.d, 'claude', 'pre-tool', bash('git commit -m x')).code, 0);
  assert.equal(run(project(), 'claude', 'pre-tool', bash('git commit -m x')).code, 0); // not a repository
});

test('session context shows the request branch and start commit; request-branch skill is generated', () => {
  const d = project();
  mkdirSync(join(d, 'specs/002-y'), { recursive: true });
  writeFileSync(join(d, 'specs/002-y/10-understanding.md'), '# u');
  writeFileSync(join(d, 'specs/002-y/status.md'), '---\nworkflow: full\nstep: plan\nstate: in-progress\nbase_branch: main\nbase_commit: 0123456789abcdef\nwork_branch: feat/002-y\n---\n');
  const ctx = JSON.parse(run(d, 'claude', 'session-start', {}).out).hookSpecificOutput.additionalContext;
  assert.match(ctx, /branch feat\/002-y \(started at 01234567\)/);
  assert.ok(existsSync(join(d, '.claude/skills/light-request-branch/SKILL.md')));
  assert.match(readFileSync(join(d, '.light-kit/templates/status.md'), 'utf8'), /base_commit/);
  assert.match(readFileSync(join(d, '.claude/skills/light-review-cycle/SKILL.md'), 'utf8'), /git diff <base_commit>\.\.HEAD/); // review scope is defined once
});

test('clean-commit-message blocks AI attribution in commits and PR text, allows everything else', () => {
  const d = project();
  const msg = (m) => bash(`git commit -m ${JSON.stringify(m)}`);
  for (const m of [
    'feat: add export\n\nCo-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>',
    'feat: add export\n\nco-authored-by: Copilot <175728472+Copilot@users.noreply.github.com>',
    'fix: x\n\nCo-Authored-By: GPT-5 <bot@example.com>',
    'fix: x\n\n🤖 Generated with [Claude Code](https://claude.com/claude-code)',
    'fix: x\n\nGenerated by AI',
    'fix: x\n\nSigned-off-by: Codex <codex@openai.com>',
  ]) assert.equal(run(d, 'claude', 'pre-tool', msg(m)).code, 2, m);
  const heredoc = bash("git commit -m \"$(cat <<'EOF'\nfeat: add export\n\nCo-Authored-By: Claude <noreply@anthropic.com>\nEOF\n)\"");
  assert.equal(run(d, 'claude', 'pre-tool', heredoc).code, 2);
  assert.match(run(d, 'claude', 'pre-tool', msg('x\n\nCo-Authored-By: Claude <n@anthropic.com>')).err, /remove that line/);
  assert.equal(run(d, 'claude', 'pre-tool', bash('gh pr create --title t --body "done\n\nGenerated with Claude Code"')).code, 2);
  for (const m of ['feat: add Claude API client', 'fix: handle cursor position', 'docs: generated docs with the build tool', 'feat: x\n\nCo-authored-by: Jane Doe <jane@corp.com>', 'chore: bump bard-lib\n\nCo-authored-by: Hubbard Smith <h@corp.com>'])
    assert.equal(run(d, 'claude', 'pre-tool', msg(m)).code, 0, m);
  assert.equal(run(d, 'claude', 'pre-tool', bash('echo "Co-Authored-By: Claude" > notes.txt')).code, 0); // not a commit message
  assert.equal(run(d, 'claude', 'pre-tool', bash('gh pr list')).code, 0);
  // message read from a file
  writeFileSync(join(d, 'msg.txt'), 'feat: x\n\nCo-Authored-By: Claude <noreply@anthropic.com>\n');
  assert.equal(run(d, 'claude', 'pre-tool', bash('git commit -F msg.txt')).code, 2);
  writeFileSync(join(d, 'ok.txt'), 'feat: x\n');
  assert.equal(run(d, 'claude', 'pre-tool', bash('git commit -F ok.txt')).code, 0);
  // works in other clients too
  assert.equal(run(d, 'cursor', 'pre-tool', { tool_name: 'Shell', tool_input: { command: 'git commit -m "x\n\nCo-Authored-By: Claude <a@anthropic.com>"' } }).code, 2);
});

test('clean-commit-message: extra patterns, mode off, and it applies in projects without the kit at user level', () => {
  const extra = project({ commit: { extraForbiddenText: ['sent from my robot'] } });
  assert.equal(run(extra, 'claude', 'pre-tool', bash('git commit -m "x\n\nSent from my robot"')).code, 2);
  const off = project({ hooks: { 'clean-commit-message': 'off' } });
  assert.equal(run(off, 'claude', 'pre-tool', bash('git commit -m "x\n\nCo-Authored-By: Claude <a@anthropic.com>"')).code, 0);
  const h = mkdtempSync(join(tmpdir(), 'light-kit-home-'));
  install(h, ['claude'], { level: 'user' });
  mkdirSync(join(h, 'plain'));
  const r = spawnSync('node', [join(h, '.light-kit/hooks/run.mjs'), '--client', 'claude', '--event', 'pre-tool'], { cwd: join(h, 'plain'), input: JSON.stringify({ cwd: join(h, 'plain'), tool_name: 'Bash', tool_input: { command: 'git commit -m "x\n\nCo-Authored-By: Claude <a@anthropic.com>"' } }), encoding: 'utf8' });
  assert.equal(r.status, 2);
});

test('Claude attribution is switched off in settings unless the user set their own', () => {
  const a = mkdtempSync(join(tmpdir(), 'light-kit-attr-'));
  install(a, ['claude']);
  assert.deepEqual(JSON.parse(readFileSync(join(a, '.claude/settings.json'), 'utf8')).attribution, { commit: '', pr: '' });
  const b = mkdtempSync(join(tmpdir(), 'light-kit-attr-'));
  mkdirSync(join(b, '.claude'));
  writeFileSync(join(b, '.claude/settings.json'), JSON.stringify({ attribution: { commit: 'mine', pr: 'mine' } }));
  install(b, ['claude']);
  assert.deepEqual(JSON.parse(readFileSync(join(b, '.claude/settings.json'), 'utf8')).attribution, { commit: 'mine', pr: 'mine' });
  const c = mkdtempSync(join(tmpdir(), 'light-kit-attr-'));
  install(c, ['cursor']);
  assert.equal(JSON.parse(readFileSync(join(c, '.cursor/hooks.json'), 'utf8')).attribution, undefined);
  assert.equal(install(a, ['claude']).written.length, 0);
});

// ---------- artifact provenance header ----------
const HEADER = (extra = '') => `---\nstep: plan\nruns:\n  - agent: light-tech-lead\n    model: m-1\n    thinking: effort high\n    level: hard${extra}\n---\n\n# Plan\n`;
const writeFile = (d, rel, text) => { mkdirSync(join(d, rel, '..'), { recursive: true }); writeFileSync(join(d, rel), text); };
const warns = (r) => r.out.includes('runs:');

test('artifact-header: warns when a request artifact or kit document lacks the runs header', () => {
  const d = project(); withSpec(d);
  writeFile(d, 'specs/001-x/40-plan.md', '# Plan\n- [ ] 1.');
  const r = run(d, 'claude', 'post-tool', write('specs/001-x/40-plan.md'));
  assert.equal(r.code, 0);
  assert.match(JSON.parse(r.out).hookSpecificOutput.additionalContext, /specs\/001-x\/40-plan\.md must start with a `step:` line and a `runs:` header/);
  for (const f of ['.light-kit/codebase-map.md', '.light-kit/assessment.md', '.light-kit/standardization-backlog.md', '.light-kit/audits/2026-01-01-m.md']) {
    writeFile(d, f, '# no header');
    assert.ok(warns(run(d, 'claude', 'post-tool', write(f))), f);
  }
});

test('artifact-header: the warning says to write unknown when not known and that Claude Code fills it', () => {
  const d = project(); withSpec(d);
  writeFile(d, 'specs/001-x/40-plan.md', '# Plan');
  const text = JSON.parse(run(d, 'claude', 'post-tool', write('specs/001-x/40-plan.md')).out).hookSpecificOutput.additionalContext;
  assert.match(text, /write `unknown` for a value you do not know; in Claude Code the `runs-fill` hook fills an `unknown` or empty mode, model and thinking/);
});

test('artifact-header: a template placeholder left in agent, model or thinking is not a complete entry (review F-1.2)', () => {
  const d = project(); withSpec(d);
  const head = (agent, model, thinking) => '---\nstep: plan\nruns:\n  - agent: ' + agent + '\n    model: ' + model + '\n    thinking: ' + thinking + '\n    level: medium\n---\n# Plan\n';
  writeFile(d, 'specs/001-x/40-plan.md', head('light-tech-lead', 'unknown', 'unknown'));
  assert.ok(!warns(run(d, 'copilot', 'post-tool', write('specs/001-x/40-plan.md'))), 'control: unknown is complete');
  for (const h of [head('<agent>', 'unknown', 'unknown'), head('light-tech-lead', '<model id or unknown>', 'unknown'), head('light-tech-lead', 'unknown', '<reasoning setting or unknown>')]) {
    writeFile(d, 'specs/001-x/40-plan.md', h);
    assert.ok(warns(run(d, 'copilot', 'post-tool', write('specs/001-x/40-plan.md'))), h);
  }
});

test('artifact-header: quiet with a complete header, accepts unknown, ignores other files', () => {
  const d = project(); withSpec(d);
  writeFile(d, 'specs/001-x/40-plan.md', HEADER());
  assert.equal(run(d, 'claude', 'post-tool', write('specs/001-x/40-plan.md')).out, '');
  writeFile(d, 'specs/001-x/50-implementation.md', '---\nstep: implementation\nruns:\n  - agent: light-developer\n    model: unknown\n    thinking: unknown\n    level: unknown\n---\n# x');
  assert.equal(run(d, 'claude', 'post-tool', write('specs/001-x/50-implementation.md')).out, '');
  // a header written before the step moved to the top still counts
  writeFile(d, 'specs/001-x/30-design.md', '---\nruns:\n  - step: design\n    agent: light-architect\n    model: m\n    thinking: t\n    level: medium\n---\n# x');
  assert.equal(run(d, 'claude', 'post-tool', write('specs/001-x/30-design.md')).out, '');
  writeFile(d, 'specs/001-x/status.md', '---\nstate: x\n---\n'); // state file: not an artifact
  assert.equal(run(d, 'claude', 'post-tool', write('specs/001-x/status.md')).out, '');
  writeFile(d, 'src/notes.md', '# no header');
  assert.equal(run(d, 'claude', 'post-tool', write('src/notes.md')).out, '');
  writeFile(d, 'specs/README.md', '# readme');
  assert.equal(run(d, 'claude', 'post-tool', write('specs/README.md')).out, '');
  assert.equal(run(d, 'claude', 'post-tool', write('.light-kit/project-profile.md')).out, ''); // the user's own file
});

test('artifact-header: a dated brainstorm map needs the header; other files in brainstorms/ are ignored', () => {
  const d = project(); withSpec(d);
  const map = 'brainstorms/2026-12-06-some-idea.md';
  writeFile(d, map, '# Brainstorm — idea\n\n## Round 1 — 2026-12-06\n');
  assert.match(JSON.parse(run(d, 'claude', 'post-tool', write(map)).out).hookSpecificOutput.additionalContext, /brainstorms\/2026-12-06-some-idea\.md must start with a `step:` line/);
  writeFile(d, map, '---\nstep: brainstorm\nruns:\n  - agent: light-brainstormer\n    part: round 1\n    model: m\n    thinking: t\n    level: medium\nusage:\n  - step: round-1\n    tokens: unknown\n    time: unknown\n---\n# Brainstorm — idea\n');
  assert.equal(run(d, 'claude', 'post-tool', write(map)).out, '');
  for (const f of ['brainstorms/notes.md', 'brainstorms/old/2026-12-06-x.md']) {
    writeFile(d, f, '# no header');
    assert.equal(run(d, 'claude', 'post-tool', write(f)).out, '', f);
  }
});

test('artifact-header: each required field matters, several runs are fine, mode can be off', () => {
  const d = project(); withSpec(d);
  const header = (fields, step = 'step: plan\n') => `---\n${step}runs:\n  - ${fields.join('\n    ')}\n---\n# x`;
  for (const fields of [['agent: a', 'thinking: t'], ['agent: a', 'model: m'], ['model: m', 'thinking: t'], ['agent: a']])
    { writeFile(d, 'specs/001-x/10-understanding.md', header(fields)); assert.ok(warns(run(d, 'claude', 'post-tool', write('specs/001-x/10-understanding.md'))), fields.join(' | ')); }
  writeFile(d, 'specs/001-x/10-understanding.md', header(['agent: a', 'model: m', 'thinking: t'], '')); // no step anywhere
  assert.ok(warns(run(d, 'claude', 'post-tool', write('specs/001-x/10-understanding.md'))));
  writeFile(d, 'specs/001-x/10-understanding.md', '---\nstep: understand\nruns:\n  - agent: light-orchestrator\n    part: restatement and triage\n    model: m-1\n    thinking: t\n    level: medium\n  - agent: light-product-owner\n    part: goals and outcomes\n    model: m-2\n    thinking: t\n    level: medium\n---\n# x');
  assert.equal(run(d, 'claude', 'post-tool', write('specs/001-x/10-understanding.md')).out, '');
  writeFile(d, 'specs/001-x/20-discovery.md', '# no header');
  writeFileSync(join(d, '.light-kit/hooks.config.json'), JSON.stringify({ hooks: { 'artifact-header': 'off' } }));
  assert.equal(run(d, 'claude', 'post-tool', write('specs/001-x/20-discovery.md')).out, '');
});

test('artifact-header: names the agent that did the step and asks each contributor for its part', () => {
  const d = project(); withSpec(d); // direct workflow
  const writeRun = (rel, text) => { writeFile(d, rel, text); return run(d, 'claude', 'post-tool', write(rel)); };
  const entry = (agent, part = '') => `  - agent: ${agent}\n${part ? `    part: ${part}\n` : ''}    model: m\n    thinking: t\n    level: medium\n`;
  // Several agents without a part: the header no longer says who did what.
  const two = (parts) => `---\nstep: understand\nruns:\n${entry('light-orchestrator', parts ? 'restatement' : '')}${entry('light-product-owner', parts ? 'goals' : '')}---\n# x`;
  assert.match(writeRun('specs/001-x/10-understanding.md', two(false)).out, /no `part:`/);
  assert.equal(writeRun('specs/001-x/10-understanding.md', two(true)).out, '');
  // The plan step belongs to the tech-lead, not to the orchestrator that called it.
  const plan = (part = '') => `---\nstep: plan\nruns:\n${entry('light-orchestrator', part)}---\n# x`;
  assert.match(writeRun('specs/001-x/40-plan.md', plan()).out, /light-tech-lead/);
  assert.match(writeRun('specs/001-x/40-plan.md', plan()).out, /not the one that called it/);
  assert.equal(writeRun('specs/001-x/40-plan.md', plan('ran this step itself')).out, '');
  // Crediting the owner stays quiet.
  assert.equal(writeRun('specs/001-x/40-plan.md', `---\nstep: plan\nruns:\n${entry('light-tech-lead')}---\n# x`).out, '');
});

test('artifact-header: other clients, nested projects and user level only where the kit is enabled', () => {
  const d = project(); withSpec(d);
  writeFile(d, 'specs/001-x/60-conclusion.md', '# no header');
  assert.match(run(d, 'cursor', 'post-tool', { tool_name: 'Write', tool_input: { path: 'specs/001-x/60-conclusion.md', contents: 'x' } }, ).out, /runs:/);
  const patch = '*** Begin Patch\n*** Update File: specs/001-x/60-conclusion.md\n@@\n-a\n+b\n*** End Patch';
  assert.ok(warns(run(d, 'codex', 'post-tool', { tool_name: 'apply_patch', tool_input: { command: patch } }, )));
  const h = mkdtempSync(join(tmpdir(), 'light-kit-hdr-'));
  install(h, ['claude'], { level: 'user' });
  mkdirSync(join(h, 'plain'));
  writeFileSync(join(h, 'plain/10-notes.md'), 'x');
  const hook = (cwd, f) => spawnSync('node', [join(h, '.light-kit/hooks/run.mjs'), '--client', 'claude', '--event', 'post-tool'], { cwd, input: JSON.stringify({ cwd, ...write(f) }), encoding: 'utf8' }).stdout;
  mkdirSync(join(h, 'plain/specs/001-x'), { recursive: true });
  writeFileSync(join(h, 'plain/specs/001-x/10-understanding.md'), '# no header');
  assert.equal(hook(join(h, 'plain'), 'specs/001-x/10-understanding.md'), ''); // project not using the kit: left alone
  mkdirSync(join(h, 'kitted/.light-kit'), { recursive: true });
  mkdirSync(join(h, 'kitted/specs/001-x'), { recursive: true });
  writeFileSync(join(h, 'kitted/specs/001-x/10-understanding.md'), '# no header');
  assert.match(hook(join(h, 'kitted'), 'specs/001-x/10-understanding.md'), /runs:/);
});

test('user level, project without .light-kit: path checks resolve from the project root', () => {
  const { home, proj } = userProject();
  assert.equal(userHook(home, proj, 'pre-tool', write('.git/config', 'x')).status, 2);
  assert.equal(userHook(home, proj, 'pre-tool', write('.claude/settings.json', 'x')).status, 2);
  assert.equal(userHook(home, proj, 'pre-tool', write('src/a.txt', 'x')).status, 0);
});

const usageEntry = (input, output, timestamp, id, cacheRead = 0, cacheWrite = 0) => `${JSON.stringify({ type: 'assistant', ...(timestamp ? { timestamp } : {}), message: { ...(id ? { id } : {}), usage: { input_tokens: input, output_tokens: output, cache_read_input_tokens: cacheRead, cache_creation_input_tokens: cacheWrite } } })}\n`;
const usageArtifact = (tokens = 'unknown', time = 'unknown') => `---\nstep: implementation\nruns:\n  - agent: light-developer\n    model: m\n    thinking: high\n    level: medium\nusage:\n  tokens: ${tokens}\n  time: ${time}\n---\n\n# Implementation log\n`;

test('token-usage: reports the step delta, time and accumulated request totals', () => {
  const d = project(); withSpec(d);
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(100, 20, '2026-01-01T00:00:00Z', 'm1', 300, 40));
  writeFile(d, 'specs/001-x/50-implementation.md', usageArtifact());
  const call = () => ({ ...write('specs/001-x/50-implementation.md'), transcript_path: f, session_id: 's1' });
  const first = run(d, 'claude', 'post-tool', call());
  assert.equal(first.out, ''); // the hook writes the row itself: nothing for the agent to copy
  assert.equal(readFileSync(join(d, 'specs/001-x/50-implementation.md'), 'utf8'),
    usageArtifact('100 input · 300 cache read · 40 cache write · 20 output · 460 total', '0s'));
  let state = JSON.parse(readFileSync(join(d, '.light-kit/usage.json'), 'utf8'));
  assert.deepEqual(state.sessions.s1, { input: 100, output: 20, cacheRead: 300, cacheWrite: 40, calls: 1, timeMs: 0 });
  assert.deepEqual(state.requests['001-x'].steps['50-implementation'],
    { input: 100, output: 20, cacheRead: 300, cacheWrite: 40, calls: 1, timeMs: 0, timed: true });

  writeFileSync(f, usageEntry(50, 10, '2026-01-01T00:00:30Z'), { flag: 'a' });
  writeFile(d, 'specs/001-x/50-implementation.md',
    usageArtifact('100 input · 300 cache read · 40 cache write · 20 output · 460 total', '0s'));
  assert.equal(run(d, 'claude', 'post-tool', call()).out, '');
  assert.equal(readFileSync(join(d, 'specs/001-x/50-implementation.md'), 'utf8'),
    usageArtifact('150 input · 300 cache read · 40 cache write · 30 output · 520 total', '30s')); // hook totals replace an old fill
  state = JSON.parse(readFileSync(join(d, '.light-kit/usage.json'), 'utf8'));
  assert.deepEqual(state.sessions.s1, { input: 150, output: 30, cacheRead: 300, cacheWrite: 40, calls: 2, timeMs: 30_000 }); // the baseline still advances
  assert.deepEqual(state.requests['001-x'].steps['50-implementation'],
    { input: 150, output: 30, cacheRead: 300, cacheWrite: 40, calls: 2, timeMs: 30_000, timed: true });
});

test('token-usage: groups thousands in the written row', () => {
  const d = project(); withSpec(d);
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(1_200_000, 34_000, '2026-01-01T00:00:00Z', 'm1', 4_000_000, 10));
  writeFile(d, 'specs/001-x/50-implementation.md', usageArtifact());
  assert.doesNotMatch(run(d, 'claude', 'post-tool', { ...write('specs/001-x/50-implementation.md'), transcript_path: f, session_id: 's5' }).out, /input ·/); // nothing to copy (a 5.2M context does get the fresh-session note)
  assert.equal(readFileSync(join(d, 'specs/001-x/50-implementation.md'), 'utf8'),
    usageArtifact('1,200,000 input · 4,000,000 cache read · 10 cache write · 34,000 output · 5,234,010 total', '0s'));
});

test('token-usage: time is unknown without timestamps and the hook writes that', () => {
  const d = project(); withSpec(d);
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(10, 1));
  writeFile(d, 'specs/001-x/50-implementation.md', usageArtifact());
  const call = () => ({ ...write('specs/001-x/50-implementation.md'), transcript_path: f, session_id: 's4' });
  assert.equal(run(d, 'claude', 'post-tool', call()).out, '');
  assert.equal(readFileSync(join(d, 'specs/001-x/50-implementation.md'), 'utf8'),
    usageArtifact('10 input · 0 cache read · 0 cache write · 1 output · 11 total', 'unknown')); // no timestamps: time unknown
  writeFile(d, 'specs/001-x/50-implementation.md', usageArtifact('123/45 (total 168)', 'unknown'));
  assert.equal(run(d, 'claude', 'post-tool', call()).out, '');
  assert.equal(readFileSync(join(d, 'specs/001-x/50-implementation.md'), 'utf8'),
    usageArtifact('10 input · 0 cache read · 0 cache write · 1 output · 11 total', 'unknown')); // an older shape is replaced too
  writeFileSync(f, usageEntry(10, 1, '2026-01-01T00:00:00Z'), { flag: 'a' });
  assert.equal(run(d, 'claude', 'post-tool', call()).out, '');
  assert.equal(readFileSync(join(d, 'specs/001-x/50-implementation.md'), 'utf8'),
    usageArtifact('20 input · 0 cache read · 0 cache write · 2 output · 22 total', '0s')); // timestamps exist now: a duration is written
});

test('token-usage: the template placeholder is replaced by the step totals', () => {
  const d = project(); withSpec(d);
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(10, 1, '2026-01-01T00:00:00Z'));
  writeFile(d, 'specs/001-x/50-implementation.md',
    readFileSync(new URL('../kit/templates/50-implementation.md', import.meta.url), 'utf8'));
  // The raw template's runs placeholders draw an artifact-header warning (review F-1.2); token-usage stays silent.
  assert.doesNotMatch(run(d, 'claude', 'post-tool', { ...write('specs/001-x/50-implementation.md'), transcript_path: f, session_id: 's6' }).out, /token-usage/);
  const written = readFileSync(join(d, 'specs/001-x/50-implementation.md'), 'utf8');
  assert.match(written, /usage:\n  tokens: 10 input · 0 cache read · 0 cache write · 1 output · 11 total\n  time: 0s\n---/);
  assert.doesNotMatch(written, /<input>/);
});

test('token-usage: silent without a readable transcript, for other clients and for other files', () => {
  const d = project(); withSpec(d);
  writeFile(d, 'specs/001-x/50-implementation.md', usageArtifact());
  writeFile(d, 'src/notes.md', '# notes');
  assert.equal(run(d, 'claude', 'post-tool', write('specs/001-x/50-implementation.md')).out, '');
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(10, 1));
  assert.equal(run(d, 'codex', 'post-tool', { ...write('specs/001-x/50-implementation.md'), transcript_path: f }).out, '');
  assert.equal(run(d, 'claude', 'post-tool', { ...write('src/notes.md'), transcript_path: f }).out, '');
  assert.equal(existsSync(join(d, '.light-kit/usage.json')), false);
});

// Task 3 (066): a subagent's artifact write is charged from its own record, with its own baseline.
const subSession = (d, subagents = {}) => {
  const f = join(d, 'sess.jsonl');
  writeFileSync(f, usageEntry(100, 20));
  mkdirSync(join(d, 'sess', 'subagents'), { recursive: true });
  for (const [id, body] of Object.entries(subagents)) writeFileSync(join(d, 'sess', 'subagents', `agent-${id}.jsonl`), body);
  return f;
};
const usageState = (d) => JSON.parse(readFileSync(join(d, '.light-kit/usage.json'), 'utf8'));
const tokensOf = (d, rel) => readFileSync(join(d, rel), 'utf8').match(/^  tokens: (.*)$/m)[1];

test('token-usage: a subagent write is charged with its own record; the main baseline is untouched', () => {
  const d = project(); withSpec(d);
  const f = subSession(d, { a1: usageEntry(7, 3) });
  writeFile(d, 'specs/001-x/40-plan.md', usageArtifact());
  writeFile(d, 'specs/001-x/50-implementation.md', usageArtifact());
  const main = (rel) => ({ ...write(rel), transcript_path: f, session_id: 's1' });
  run(d, 'claude', 'post-tool', main('specs/001-x/40-plan.md'));
  const mainBaseline = usageState(d).sessions.s1;
  assert.equal(mainBaseline.input, 100);
  // The main record (100/20) and the subagent record (7/3) differ: the wrong source fails.
  run(d, 'claude', 'post-tool', { ...main('specs/001-x/50-implementation.md'), agent_id: 'a1', agent_type: 'light-developer' });
  assert.equal(tokensOf(d, 'specs/001-x/50-implementation.md'), '7 input · 0 cache read · 0 cache write · 3 output · 10 total');
  const state = usageState(d);
  assert.deepEqual(state.sessions.s1, mainBaseline);
  assert.equal(state.sessions['s1:a1'].input, 7);
  // The next main write is charged only the main record's growth.
  writeFileSync(f, usageEntry(50, 10), { flag: 'a' });
  run(d, 'claude', 'post-tool', main('specs/001-x/40-plan.md'));
  assert.equal(tokensOf(d, 'specs/001-x/40-plan.md'), '150 input · 0 cache read · 0 cache write · 30 output · 180 total');
});

test('token-usage: agent_type without agent_id is a main-session write, charged from the main record (review F-1.3)', () => {
  const d = project(); withSpec(d);
  const f = subSession(d, { a1: usageEntry(7, 3) });
  writeFile(d, 'specs/001-x/50-implementation.md', usageArtifact());
  run(d, 'claude', 'post-tool', { ...write('specs/001-x/50-implementation.md'), transcript_path: f, session_id: 's1', agent_type: 'light-developer' });
  assert.equal(tokensOf(d, 'specs/001-x/50-implementation.md'), '100 input · 0 cache read · 0 cache write · 20 output · 120 total');
  assert.equal(usageState(d).sessions['s1:'], undefined);
});

test('token-usage: two subagents keep separate baselines', () => {
  const d = project(); withSpec(d);
  const f = subSession(d, { a1: usageEntry(7, 3), a2: usageEntry(40, 4) });
  writeFile(d, 'specs/001-x/50-implementation.md', usageArtifact());
  const sub = (id) => ({ ...write('specs/001-x/50-implementation.md'), transcript_path: f, session_id: 's1', agent_id: id, agent_type: 'light-developer' });
  run(d, 'claude', 'post-tool', sub('a1'));
  run(d, 'claude', 'post-tool', sub('a2'));
  assert.equal(tokensOf(d, 'specs/001-x/50-implementation.md'), '47 input · 0 cache read · 0 cache write · 7 output · 54 total');
  writeFileSync(join(d, 'sess', 'subagents', 'agent-a1.jsonl'), usageEntry(1, 1), { flag: 'a' });
  run(d, 'claude', 'post-tool', sub('a1')); // only a1's growth (1/1) is added
  assert.equal(tokensOf(d, 'specs/001-x/50-implementation.md'), '48 input · 0 cache read · 0 cache write · 8 output · 56 total');
  const state = usageState(d);
  assert.equal(state.sessions['s1:a1'].input, 8);
  assert.equal(state.sessions['s1:a2'].input, 40);
});

test('token-usage: an invalid agent_id or a missing subagent record leaves the artifact and the state unchanged', () => {
  for (const id of ['../x', 'nope', 'a/b']) {
    const d = project(); withSpec(d);
    const f = subSession(d, { a1: usageEntry(7, 3) });
    // A record at the traversal target exists, so reading it (or falling back to the main record) would change the file.
    writeFileSync(join(d, 'sess', 'x.jsonl'), usageEntry(9, 9));
    writeFile(d, 'specs/001-x/50-implementation.md', usageArtifact());
    run(d, 'claude', 'post-tool', { ...write('specs/001-x/50-implementation.md'), transcript_path: f, session_id: 's1', agent_id: id, agent_type: 'light-developer' });
    assert.equal(readFileSync(join(d, 'specs/001-x/50-implementation.md'), 'utf8'), usageArtifact(), id);
    assert.equal(existsSync(join(d, '.light-kit/usage.json')), false, id);
  }
});

test('token-usage: a version 3 state file without per-agent keys keeps its main baseline', () => {
  const d = project(); withSpec(d);
  const f = subSession(d);
  writeFile(d, '.light-kit/usage.json', JSON.stringify({ version: 3, sessions: { s1: { input: 60, output: 10, cacheRead: 0, cacheWrite: 0, calls: 1, timeMs: 0 } }, requests: {} }));
  writeFile(d, 'specs/001-x/50-implementation.md', usageArtifact());
  run(d, 'claude', 'post-tool', { ...write('specs/001-x/50-implementation.md'), transcript_path: f, session_id: 's1' });
  assert.equal(tokensOf(d, 'specs/001-x/50-implementation.md'), '40 input · 0 cache read · 0 cache write · 10 output · 50 total');
});

const copilotLog = (home, sessionId, lines, profile = '') => {
  const base = { darwin: 'Library/Application Support', win32: 'AppData/Roaming', linux: '.config' }[process.platform] ?? '.config';
  const dir = join(home, base, 'Code/User', ...(profile ? ['profiles', profile] : []), 'workspaceStorage/ws/chatSessions');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${sessionId}.jsonl`), lines);
};

test('token-usage: Copilot in VS Code reads the chat session log', () => {
  const d = project(); withSpec(d);
  const home = mkdtempSync(join(tmpdir(), 'light-kit-home-'));
  const op = (o) => `${JSON.stringify(o)}\n`;
  copilotLog(home, 'sid',
    op({ kind: 0, v: { requests: [] } })
    + op({ kind: 2, k: ['requests'], v: [{ requestId: 'r1', timestamp: 1000, promptTokens: 42_000, completionTokens: 2000, result: { timings: { totalElapsed: 7200 } } }] }));
  writeFile(d, 'specs/001-x/50-implementation.md', usageArtifact());
  const call = () => ({
    toolName: 'create_file', toolArgs: { filePath: 'specs/001-x/50-implementation.md' },
    sessionId: 'sid', timestamp: '2026-01-01T00:00:20Z',
    transcript_path: join(home, 'transcripts/sid.jsonl'), // VS Code sends it; it holds no usage
  });
  const out = run(d, 'copilot', 'post-tool', call(), { HOME: home });
  assert.equal(out.out, '');
  assert.equal(readFileSync(join(d, 'specs/001-x/50-implementation.md'), 'utf8'),
    usageArtifact('42,000 input · 0 cache read · 0 cache write · 2,000 output · 44,000 total', '7s'));
  const state = JSON.parse(readFileSync(join(d, '.light-kit/usage.json'), 'utf8'));
  assert.deepEqual(state.sessions['copilot:sid'], { input: 42_000, output: 2000, cacheRead: 0, cacheWrite: 0, calls: 1, timeMs: 7200 });
  assert.deepEqual(state.requests['001-x'].steps['50-implementation'],
    { input: 42_000, output: 2000, cacheRead: 0, cacheWrite: 0, calls: 1, timeMs: 7200, timed: true });
});

test('token-usage: Copilot in VS Code reads a named-profile chat session log', () => {
  const d = project(); withSpec(d);
  const home = mkdtempSync(join(tmpdir(), 'light-kit-home-'));
  const op = (o) => `${JSON.stringify(o)}\n`;
  copilotLog(home, 'profile-sid',
    op({ kind: 0, v: { requests: [] } })
    + op({ kind: 2, k: ['requests'], v: [{ requestId: 'r1', timestamp: 1000, promptTokens: 700, completionTokens: 80, result: { timings: { totalElapsed: 2500 } } }] }),
    'work-profile');
  writeFile(d, 'specs/001-x/50-implementation.md', usageArtifact());
  assert.equal(run(d, 'copilot', 'post-tool', {
    toolName: 'create_file', toolArgs: { filePath: 'specs/001-x/50-implementation.md' }, sessionId: 'profile-sid',
  }, { HOME: home }).out, '');
  assert.equal(readFileSync(join(d, 'specs/001-x/50-implementation.md'), 'utf8'),
    usageArtifact('700 input · 0 cache read · 0 cache write · 80 output · 780 total', '2s'));
});

const copilotEvents = (home, sessionId, lines) => {
  const dir = join(home, '.copilot/session-state', sessionId);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'events.jsonl'), lines);
};

test('token-usage: Copilot agent host sessions read the event log', () => {
  const d = project(); withSpec(d);
  const home = mkdtempSync(join(tmpdir(), 'light-kit-home-'));
  const ev = (type, timestamp, usage) => `${JSON.stringify({ type, timestamp, data: usage ? { usage } : {} })}\n`;
  copilotEvents(home, 'host-sid',
    ev('session.start', '2026-01-01T00:00:00.000Z')
    + ev('session.usage_record', '2026-01-01T00:00:02.000Z',
      { inputTokens: 53_000, outputTokens: 800, cacheReadTokens: 40_000, cacheWriteTokens: 1000 })
    + ev('tool.execution_start', '2026-01-01T00:00:09.000Z'));
  writeFile(d, 'specs/001-x/50-implementation.md', usageArtifact());
  assert.equal(run(d, 'copilot', 'post-tool', {
    toolName: 'create', toolArgs: { filePath: 'specs/001-x/50-implementation.md' },
    sessionId: 'host-sid', timestamp: '2026-01-01T00:00:12.000Z',
    transcript_path: join(home, 'transcripts/host-sid.jsonl'), // VS Code sends it; it holds no usage
  }, { HOME: home, COPILOT_HOME: join(home, '.copilot') }).out, '');
  assert.equal(readFileSync(join(d, 'specs/001-x/50-implementation.md'), 'utf8'),
    usageArtifact('12,000 input · 40,000 cache read · 1,000 cache write · 800 output · 53,800 total', '12s'));
  const state = JSON.parse(readFileSync(join(d, '.light-kit/usage.json'), 'utf8'));
  assert.deepEqual(state.sessions['copilot:host-sid'],
    { input: 12_000, output: 800, cacheRead: 40_000, cacheWrite: 1000, calls: 1, timeMs: 12_000 });
  assert.deepEqual(state.requests['001-x'].steps['50-implementation'],
    { input: 12_000, output: 800, cacheRead: 40_000, cacheWrite: 1000, calls: 1, timeMs: 12_000, timed: true });
});

test('token-usage: Copilot without a session record stays silent', () => {
  const d = project(); withSpec(d);
  const home = mkdtempSync(join(tmpdir(), 'light-kit-home-'));
  writeFile(d, 'specs/001-x/50-implementation.md', usageArtifact());
  assert.equal(run(d, 'copilot', 'post-tool', {
    toolName: 'create_file', toolArgs: { filePath: 'specs/001-x/50-implementation.md' }, sessionId: 'missing',
  }, { HOME: home }).out, '');
  assert.equal(existsSync(join(d, '.light-kit/usage.json')), false);
});

test('token-usage: user level reports in a project without .light-kit and keeps state out of it', () => {
  const { home, proj } = userProject();
  const f = join(home, 'session.jsonl');
  writeFileSync(f, usageEntry(100, 20));
  writeFile(proj, 'specs/001-x/50-implementation.md', usageArtifact());
  const call = () => userHook(home, proj, 'post-tool', { ...write('specs/001-x/50-implementation.md'), transcript_path: f, session_id: 's1' });
  assert.equal(call().stdout, '');
  assert.equal(readFileSync(join(proj, 'specs/001-x/50-implementation.md'), 'utf8'),
    usageArtifact('100 input · 0 cache read · 0 cache write · 20 output · 120 total', 'unknown'));
  assert.equal(existsSync(join(proj, '.light-kit')), false); // reporting must not look like an `init`
  writeFileSync(f, usageEntry(50, 10), { flag: 'a' });
  assert.equal(call().stdout, '');
  assert.equal(readFileSync(join(proj, 'specs/001-x/50-implementation.md'), 'utf8'),
    usageArtifact('150 input · 0 cache read · 0 cache write · 30 output · 180 total', 'unknown')); // the baseline advanced
  assert.equal(existsSync(join(proj, '.light-kit')), false);
  const dir = join(home, '.light-kit/state');
  const files = readdirSync(dir);
  assert.equal(files.length, 1);
  assert.deepEqual(JSON.parse(readFileSync(join(dir, files[0]), 'utf8')).requests['001-x'].steps['50-implementation'],
    { input: 150, output: 30, cacheRead: 0, cacheWrite: 0, calls: 2, timeMs: 0, timed: false });
});

test('user level: a project outside the home folder still anchors at its repository root', () => {
  const home = mkdtempSync(join(tmpdir(), 'light-kit-home-'));
  install(home, ['claude'], { level: 'user' });
  const proj = mkdtempSync(join(tmpdir(), 'light-kit-outside-'));
  mkdirSync(join(proj, '.git'), { recursive: true });
  withSpec(proj);
  const sub = join(proj, 'deep/sub');
  mkdirSync(sub, { recursive: true });
  const hook = (event, payload) => spawnSync('node', [join(home, '.light-kit/hooks/run.mjs'), '--client', 'claude', '--event', event], {
    cwd: sub, input: JSON.stringify({ cwd: sub, ...payload }), encoding: 'utf8',
  });
  assert.equal(hook('pre-tool', write(join(proj, '.git/config'), 'x')).status, 2);
  const f = join(home, 'session.jsonl');
  writeFileSync(f, usageEntry(11, 2));
  writeFile(proj, 'specs/001-x/50-implementation.md', usageArtifact());
  const r = hook('post-tool', { ...write(join(proj, 'specs/001-x/50-implementation.md')), transcript_path: f, session_id: 's1' });
  assert.equal(r.stdout, '');
  assert.equal(readFileSync(join(proj, 'specs/001-x/50-implementation.md'), 'utf8'),
    usageArtifact('11 input · 0 cache read · 0 cache write · 2 output · 13 total', 'unknown'));
  assert.equal(existsSync(join(proj, '.light-kit')), false);
});

test('token-usage: a state file from another counting version restarts instead of clamping the first step to zero', () => {
  const d = project(); withSpec(d);
  writeFileSync(join(d, '.light-kit/usage.json'), JSON.stringify({
    version: 2,
    sessions: { s1: { input: 9999, output: 999 } },
    requests: { '001-x': { steps: { '50-implementation': { input: 9999, output: 999 } } } },
  }));
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(10, 1, '2026-01-01T00:00:00Z', 'm1') + usageEntry(10, 1, '2026-01-01T00:00:02Z', 'm1'));
  writeFile(d, 'specs/001-x/50-implementation.md', usageArtifact());
  const call = () => ({ ...write('specs/001-x/50-implementation.md'), transcript_path: f, session_id: 's1' });
  assert.equal(run(d, 'claude', 'post-tool', call()).out, '');
  assert.equal(readFileSync(join(d, 'specs/001-x/50-implementation.md'), 'utf8'),
    usageArtifact('10 input · 0 cache read · 0 cache write · 1 output · 11 total', '2s')); // the repeated block counts once
  const state = JSON.parse(readFileSync(join(d, '.light-kit/usage.json'), 'utf8'));
  assert.equal(state.version, 3);
  assert.deepEqual(state.sessions.s1, { input: 10, output: 1, cacheRead: 0, cacheWrite: 0, calls: 1, timeMs: 2000 });
  assert.deepEqual(state.requests['001-x'].steps['50-implementation'],
    { input: 10, output: 1, cacheRead: 0, cacheWrite: 0, calls: 1, timeMs: 2000, timed: true });
});

test('token-usage: counts model calls per step; a baseline saved before calls were counted adds none', () => {
  const d = project(); withSpec(d);
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(10, 1, '2026-01-01T00:00:00Z', 'a') + usageEntry(10, 1, '2026-01-01T00:00:01Z', 'b') + usageEntry(10, 1, '2026-01-01T00:00:02Z', 'c'));
  writeFile(d, '.light-kit/usage.json', JSON.stringify({ version: 3, sessions: { s9: { input: 20, output: 2, cacheRead: 0, cacheWrite: 0, timeMs: 1000 } }, requests: {} }));
  writeFile(d, 'specs/001-x/50-implementation.md', usageArtifact());
  const call = () => ({ ...write('specs/001-x/50-implementation.md'), transcript_path: f, session_id: 's9' });
  run(d, 'claude', 'post-tool', call());
  let state = JSON.parse(readFileSync(join(d, '.light-kit/usage.json'), 'utf8'));
  assert.equal(state.requests['001-x'].steps['50-implementation'].calls, 0); // the old baseline's 2 earlier calls are not this step's
  assert.equal(state.sessions.s9.calls, 3);
  writeFileSync(f, usageEntry(10, 1, '2026-01-01T00:00:03Z', 'd') + usageEntry(10, 1, '2026-01-01T00:00:04Z', 'e'), { flag: 'a' });
  run(d, 'claude', 'post-tool', call());
  state = JSON.parse(readFileSync(join(d, '.light-kit/usage.json'), 'utf8'));
  assert.equal(state.requests['001-x'].steps['50-implementation'].calls, 2);
  assert.equal(state.requests['001-x'].steps['50-implementation'].callsUnknown, true); // the old baseline left the count incomplete
  assert.match(state.callsSince, /^\d{4}-\d\d-\d\d$/);
  assert.match(readFileSync(join(d, 'specs/001-x/50-implementation.md'), 'utf8'), /usage:\n  tokens: [^\n]+\n  time: [^\n]+\n---/); // header format unchanged
});

test('token-usage: a step that held tokens before calls were counted keeps an incomplete count; a new step does not', () => {
  const d = project(); withSpec(d);
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(10, 1, '2026-01-01T00:00:00Z', 'a'));
  writeFile(d, '.light-kit/usage.json', JSON.stringify({ version: 3, sessions: { s8: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, calls: 0, timeMs: 0 } },
    requests: { '001-x': { steps: { '10-understanding': { input: 500, output: 5, cacheRead: 0, cacheWrite: 0, timeMs: 0, timed: true } } } } }));
  writeFile(d, 'specs/001-x/10-understanding.md', usageArtifact());
  run(d, 'claude', 'post-tool', { ...write('specs/001-x/10-understanding.md'), transcript_path: f, session_id: 's8' });
  let state = JSON.parse(readFileSync(join(d, '.light-kit/usage.json'), 'utf8'));
  assert.equal(state.requests['001-x'].steps['10-understanding'].calls, 1);
  assert.equal(state.requests['001-x'].steps['10-understanding'].callsUnknown, true);
  writeFileSync(f, usageEntry(10, 1, '2026-01-01T00:00:01Z', 'b'), { flag: 'a' });
  writeFile(d, 'specs/001-x/50-implementation.md', usageArtifact());
  run(d, 'claude', 'post-tool', { ...write('specs/001-x/50-implementation.md'), transcript_path: f, session_id: 's8' });
  state = JSON.parse(readFileSync(join(d, '.light-kit/usage.json'), 'utf8'));
  assert.equal(state.requests['001-x'].steps['50-implementation'].calls, 1);
  assert.equal(state.requests['001-x'].steps['50-implementation'].callsUnknown, undefined);
});

test('token-usage: suggests a fresh session once, at a request\'s first artifact, when the session already carries a large context', () => {
  const d = project(); withSpec(d);
  mkdirSync(join(d, 'specs/002-y'), { recursive: true });
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(10, 1, '2026-01-01T00:00:00Z', 'a', 99_000, 990)); // 99,000 + 990 + 10 = 100,000 re-read by the latest call
  writeFile(d, 'specs/001-x/00-request.md', usageArtifact());
  const call = (p) => ({ ...write(p), transcript_path: f, session_id: 's7' });
  const first = run(d, 'claude', 'post-tool', call('specs/001-x/00-request.md'));
  assert.match(first.out, /this session already carries 100,000 tokens of context, and every model call of request 001-x re-reads it/);
  assert.match(first.out, /fresh session/);
  writeFile(d, 'specs/001-x/10-understanding.md', usageArtifact());
  assert.doesNotMatch(run(d, 'claude', 'post-tool', call('specs/001-x/10-understanding.md')).out, /fresh session/); // once per request
  writeFileSync(f, usageEntry(10, 1, '2026-01-01T00:00:01Z', 'b', 98_000, 989), { flag: 'a' }); // 98,999: below the threshold
  writeFile(d, 'specs/002-y/00-request.md', usageArtifact());
  assert.doesNotMatch(run(d, 'claude', 'post-tool', call('specs/002-y/00-request.md')).out, /fresh session/);
});

test('token-usage: tokenUsage.freshSessionContext sets the threshold, and 0 turns the note off', () => {
  const d = project(); withSpec(d);
  mkdirSync(join(d, 'specs/002-y'), { recursive: true });
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(10, 1, '2026-01-01T00:00:00Z', 'a', 5000, 0));
  const call = (p) => ({ ...write(p), transcript_path: f, session_id: 's6b' });
  writeFile(d, '.light-kit/hooks.config.json', JSON.stringify({ tokenUsage: { freshSessionContext: 5000 } }));
  writeFile(d, 'specs/001-x/00-request.md', usageArtifact());
  assert.match(run(d, 'claude', 'post-tool', call('specs/001-x/00-request.md')).out, /5,010 tokens of context/);
  writeFile(d, '.light-kit/hooks.config.json', JSON.stringify({ tokenUsage: { freshSessionContext: 0 } }));
  writeFile(d, 'specs/002-y/00-request.md', usageArtifact());
  assert.doesNotMatch(run(d, 'claude', 'post-tool', call('specs/002-y/00-request.md')).out, /fresh session/);
});

test('token-usage: the conclusion gains a row per recorded step and the total', () => {
  const d = project(); withSpec(d);
  writeFile(d, 'specs/001-x/status.md', '---\nworkflow: standard\nstep: conclude\nstate: in-progress\n---\n'); // the tech-writer concludes
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(30, 5, '2026-01-01T00:00:00Z', 'm1', 200, 20));
  const conclusion = (usage) => `---\nstep: conclude\nruns:\n  - agent: light-tech-writer\n    model: m\n    thinking: high\n    level: easy\nusage:\n${usage}---\n\n# Conclusion\n`;
  const call = () => ({ ...write('specs/001-x/60-conclusion.md'), transcript_path: f, session_id: 's2' });
  writeFile(d, 'specs/001-x/60-conclusion.md', conclusion('  - step: 50-implementation\n    tokens: unknown\n    time: unknown\n'));
  assert.equal(run(d, 'claude', 'post-tool', call()).out, '');
  // The hook records only the steps it saw: the agent's row for a step state never recorded is dropped,
  // and the conclusion's own step and the total are added (see 50-implementation.md).
  assert.equal(readFileSync(join(d, 'specs/001-x/60-conclusion.md'), 'utf8'), conclusion(
    '  - step: 60-conclusion\n    tokens: 30 input · 200 cache read · 20 cache write · 5 output · 255 total\n    time: 0s\n'
    + '  - step: total\n    tokens: 30 input · 200 cache read · 20 cache write · 5 output · 255 total\n    time: 0s\n'));
});

test('token-usage: a conclusion row without a time is rewritten too', () => {
  const d = project(); withSpec(d);
  writeFile(d, 'specs/001-x/status.md', '---\nworkflow: standard\nstep: conclude\nstate: in-progress\n---\n'); // the tech-writer concludes
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(30, 5, '2026-01-01T00:00:00Z'));
  const artifact = (rows) => `---\nstep: conclude\nruns:\n  - agent: light-tech-writer\n    model: m\n    thinking: high\n    level: easy\nusage:\n${rows}---\n\n# Conclusion\n`;
  const call = () => ({ ...write('specs/001-x/60-conclusion.md'), transcript_path: f, session_id: 's6' });
  writeFile(d, 'specs/001-x/60-conclusion.md', artifact('  - step: 50-implementation\n    tokens: 30 input · 5 output · 35 total\n'));
  assert.equal(run(d, 'claude', 'post-tool', call()).out, '');
  assert.equal(readFileSync(join(d, 'specs/001-x/60-conclusion.md'), 'utf8'), artifact(
    '  - step: 60-conclusion\n    tokens: 30 input · 0 cache read · 0 cache write · 5 output · 35 total\n    time: 0s\n'
    + '  - step: total\n    tokens: 30 input · 0 cache read · 0 cache write · 5 output · 35 total\n    time: 0s\n'));
});

test('token-usage: an artifact written before the move still counts as filled', () => {
  const d = project(); withSpec(d);
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(10, 1, '2026-01-01T00:00:00Z'));
  writeFile(d, 'specs/001-x/50-implementation.md',
    '---\nruns:\n  - step: implement\n    agent: light-developer\n    model: m\n    thinking: high\n    level: medium\n---\n\n# Implementation log\n\n## Token usage\nTokens: 10 input · 0 cache read · 0 cache write · 1 output · 11 total\nTime: 0s\n');
  assert.equal(run(d, 'claude', 'post-tool', { ...write('specs/001-x/50-implementation.md'), transcript_path: f, session_id: 's7' }).out, '');
});

test('token-usage: an artifact without a usage entry gets the message and is left untouched', () => {
  const d = project(); withSpec(d);
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(10, 1, '2026-01-01T00:00:00Z'));
  const text = '---\nstep: implementation\nruns:\n  - agent: light-developer\n    model: m\n    thinking: high\n    level: medium\n---\n\n# Implementation log\n';
  writeFile(d, 'specs/001-x/50-implementation.md', text);
  const out = JSON.parse(run(d, 'claude', 'post-tool', { ...write('specs/001-x/50-implementation.md'), transcript_path: f, session_id: 's1' }).out).hookSpecificOutput.additionalContext;
  assert.match(out, /Add a `usage:` block to the header of specs\/001-x\/50-implementation.md/);
  assert.equal(readFileSync(join(d, 'specs/001-x/50-implementation.md'), 'utf8'), text);
});

test('token-usage: an unfilled legacy section falls back to the message, a filled one stays untouched', () => {
  const d = project(); withSpec(d);
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(10, 1, '2026-01-01T00:00:00Z', 'm1'));
  const call = () => ({ ...write('specs/001-x/50-implementation.md'), transcript_path: f, session_id: 's7' });
  const before = '---\nstep: implementation\nruns:\n  - agent: light-developer\n    model: m\n    thinking: high\n    level: medium\n---\n\n# Implementation log\n\n## Token usage\nTokens: unknown\nTime: unknown\n';
  writeFile(d, 'specs/001-x/50-implementation.md', before);
  assert.match(run(d, 'claude', 'post-tool', call()).out, /Token usage/);
  assert.equal(readFileSync(join(d, 'specs/001-x/50-implementation.md'), 'utf8'), before); // never rewritten
  const filled = '---\nstep: implementation\nruns:\n  - agent: light-developer\n    model: m\n    thinking: high\n    level: medium\n---\n\n# Implementation log\n\n## Token usage\nTokens: 10 input · 0 cache read · 0 cache write · 1 output · 11 total\nTime: 0s\n';
  writeFile(d, 'specs/001-x/50-implementation.md', filled);
  assert.equal(run(d, 'claude', 'post-tool', call()).out, '');
  assert.equal(readFileSync(join(d, 'specs/001-x/50-implementation.md'), 'utf8'), filled);
});

test('token-usage: a header key after usage is preserved', () => {
  const d = project(); withSpec(d);
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(10, 1, '2026-01-01T00:00:00Z', 'm1'));
  const text = '---\nstep: implementation\nruns:\n  - agent: light-developer\n    model: m\n    thinking: high\n    level: medium\nusage:\n  tokens: unknown\n  time: unknown\nmodel: m-2\n---\n\n# Implementation log\n';
  writeFile(d, 'specs/001-x/50-implementation.md', text);
  assert.equal(run(d, 'claude', 'post-tool', { ...write('specs/001-x/50-implementation.md'), transcript_path: f, session_id: 's1' }).out, '');
  assert.equal(readFileSync(join(d, 'specs/001-x/50-implementation.md'), 'utf8'),
    text.replace('  tokens: unknown\n  time: unknown', '  tokens: 10 input · 0 cache read · 0 cache write · 1 output · 11 total\n  time: 0s'));
});

test('token-usage: blank lines after the usage body are kept', () => {
  const d = project(); withSpec(d);
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(10, 1, '2026-01-01T00:00:00Z', 'm1'));
  const call = () => ({ ...write('specs/001-x/50-implementation.md'), transcript_path: f, session_id: 's1' });
  const filled = (text) => text.replace('  tokens: unknown\n  time: unknown',
    '  tokens: 10 input · 0 cache read · 0 cache write · 1 output · 11 total\n  time: 0s');
  // A blank line before a following header key stays, and the key is preserved.
  const beforeKey = '---\nstep: implementation\nruns:\n  - agent: light-developer\n    model: m\n    thinking: high\n    level: medium\nusage:\n  tokens: unknown\n  time: unknown\n\nmodel: m-2\n---\n\n# Implementation log\n';
  writeFile(d, 'specs/001-x/50-implementation.md', beforeKey);
  assert.equal(run(d, 'claude', 'post-tool', call()).out, '');
  assert.equal(readFileSync(join(d, 'specs/001-x/50-implementation.md'), 'utf8'), filled(beforeKey));
  // A blank line before the closing `---` stays too.
  const beforeClose = '---\nstep: implementation\nruns:\n  - agent: light-developer\n    model: m\n    thinking: high\n    level: medium\nusage:\n  tokens: unknown\n  time: unknown\n\n---\n\n# Implementation log\n';
  writeFile(d, 'specs/001-x/50-implementation.md', beforeClose);
  assert.equal(run(d, 'claude', 'post-tool', call()).out, '');
  assert.equal(readFileSync(join(d, 'specs/001-x/50-implementation.md'), 'utf8'), filled(beforeClose));
});

test('token-usage: the rest of the header and the body are preserved byte for byte', () => {
  const d = project(); withSpec(d);
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(10, 1, '2026-01-01T00:00:00Z', 'm1'));
  const header = 'step: implementation\nruns:\n  - agent: light-developer\n    model: m\n    thinking: high\n    level: medium\nusage:\n  tokens: unknown\n  time: unknown';
  const body = '\n# Implementation log\n\n  indented line\n\n<!-- keep me -->\n\n';
  writeFile(d, 'specs/001-x/50-implementation.md', `---\n${header}\n---${body}`);
  assert.equal(run(d, 'claude', 'post-tool', { ...write('specs/001-x/50-implementation.md'), transcript_path: f, session_id: 's1' }).out, '');
  assert.equal(readFileSync(join(d, 'specs/001-x/50-implementation.md'), 'utf8'),
    `---\n${header.replace('  tokens: unknown\n  time: unknown', '  tokens: 10 input · 0 cache read · 0 cache write · 1 output · 11 total\n  time: 0s')}\n---${body}`);
});

test('token-usage: a second run with the same totals does not write the artifact', () => {
  const d = project(); withSpec(d);
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(10, 1, '2026-01-01T00:00:00Z', 'm1'));
  const p = join(d, 'specs/001-x/50-implementation.md');
  writeFile(d, 'specs/001-x/50-implementation.md', usageArtifact());
  const call = () => ({ ...write('specs/001-x/50-implementation.md'), transcript_path: f, session_id: 's1' });
  assert.equal(run(d, 'claude', 'post-tool', call()).out, '');
  const written = readFileSync(p, 'utf8');
  const stamp = new Date('2020-01-01T00:00:00Z');
  utimesSync(p, stamp, stamp);
  const before = statSync(p).mtimeMs;
  assert.equal(run(d, 'claude', 'post-tool', call()).out, '');
  assert.equal(readFileSync(p, 'utf8'), written);
  assert.equal(statSync(p).mtimeMs, before); // unchanged text: no write
});

test('token-usage: the conclusion list is sorted, includes its own step and sums the total', () => {
  const d = project(); withSpec(d);
  writeFile(d, 'specs/001-x/status.md', '---\nworkflow: standard\nstep: conclude\nstate: in-progress\n---\n');
  writeFileSync(join(d, '.light-kit/usage.json'), JSON.stringify({
    version: 3,
    sessions: { s2: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, timeMs: 0 } },
    requests: { '001-x': { steps: {
      '50-implementation': { input: 100, output: 20, cacheRead: 300, cacheWrite: 40, timeMs: 5000, timed: true },
      '10-understanding': { input: 10, output: 1, cacheRead: 0, cacheWrite: 0, timeMs: 0, timed: false },
    } } },
  }));
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(30, 5, '2026-01-01T00:00:00Z', 'm1', 200, 20));
  writeFile(d, 'specs/001-x/60-conclusion.md', '---\nstep: conclude\nruns:\n  - agent: light-tech-writer\n    model: m\n    thinking: high\n    level: easy\nusage:\n  - step: 50-implementation\n    tokens: old\n    time: old\n---\n\n# Conclusion\n');
  assert.equal(run(d, 'claude', 'post-tool', { ...write('specs/001-x/60-conclusion.md'), transcript_path: f, session_id: 's2' }).out, '');
  assert.equal(readFileSync(join(d, 'specs/001-x/60-conclusion.md'), 'utf8'),
    '---\nstep: conclude\nruns:\n  - agent: light-tech-writer\n    model: m\n    thinking: high\n    level: easy\nusage:\n'
    + '  - step: 10-understanding\n    tokens: 10 input · 0 cache read · 0 cache write · 1 output · 11 total\n    time: unknown\n'
    + '  - step: 50-implementation\n    tokens: 100 input · 300 cache read · 40 cache write · 20 output · 460 total\n    time: 5s\n'
    + '  - step: 60-conclusion\n    tokens: 30 input · 200 cache read · 20 cache write · 5 output · 255 total\n    time: 0s\n'
    + '  - step: total\n    tokens: 140 input · 500 cache read · 60 cache write · 26 output · 726 total\n    time: 5s\n'
    + '---\n\n# Conclusion\n');
});

test('token-usage: unindented conclusion rows are replaced, not left behind', () => {
  const d = project(); withSpec(d);
  writeFile(d, 'specs/001-x/status.md', '---\nworkflow: standard\nstep: conclude\nstate: in-progress\n---\n');
  writeFileSync(join(d, '.light-kit/usage.json'), JSON.stringify({
    version: 3,
    sessions: { s2: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, timeMs: 0 } },
    requests: { '001-x': { steps: {
      '50-implementation': { input: 100, output: 20, cacheRead: 0, cacheWrite: 0, timeMs: 0, timed: false },
      '10-understanding': { input: 10, output: 1, cacheRead: 0, cacheWrite: 0, timeMs: 0, timed: false },
    } } },
  }));
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(30, 5));
  writeFile(d, 'specs/001-x/60-conclusion.md', '---\nstep: conclude\nruns:\n  - agent: light-tech-writer\n    model: m\n    thinking: high\n    level: easy\nusage:\n- step: 50-implementation\n  tokens: old\n  time: old\n- step: 99-stale\n  tokens: stale\n  time: stale\n---\n\n# Conclusion\n');
  assert.equal(run(d, 'claude', 'post-tool', { ...write('specs/001-x/60-conclusion.md'), transcript_path: f, session_id: 's2' }).out, '');
  const written = readFileSync(join(d, 'specs/001-x/60-conclusion.md'), 'utf8');
  // Column-0 rows are part of the entry: the rewrite replaces them instead of appending to them.
  assert.equal(written, '---\nstep: conclude\nruns:\n  - agent: light-tech-writer\n    model: m\n    thinking: high\n    level: easy\nusage:\n'
    + '  - step: 10-understanding\n    tokens: 10 input · 0 cache read · 0 cache write · 1 output · 11 total\n    time: unknown\n'
    + '  - step: 50-implementation\n    tokens: 100 input · 0 cache read · 0 cache write · 20 output · 120 total\n    time: unknown\n'
    + '  - step: 60-conclusion\n    tokens: 30 input · 0 cache read · 0 cache write · 5 output · 35 total\n    time: unknown\n'
    + '  - step: total\n    tokens: 140 input · 0 cache read · 0 cache write · 26 output · 166 total\n    time: unknown\n'
    + '---\n\n# Conclusion\n');
  assert.equal((written.match(/- step: /g) ?? []).length, 4); // no stale row survives
  assert.doesNotMatch(written, /stale/);
});

test('token-usage: a write failure falls back to the message', () => {
  const d = project(); withSpec(d);
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(10, 1, '2026-01-01T00:00:00Z', 'm1'));
  const p = join(d, 'specs/001-x/50-implementation.md');
  writeFile(d, 'specs/001-x/50-implementation.md', usageArtifact());
  if (process.getuid?.() === 0) return; // root writes through a read-only file
  chmodSync(p, 0o444);
  const out = run(d, 'claude', 'post-tool', { ...write('specs/001-x/50-implementation.md'), transcript_path: f, session_id: 's1' }).out;
  chmodSync(p, 0o644);
  assert.match(JSON.parse(out).hookSpecificOutput.additionalContext, /Token usage — 001-x, step 50-implementation/);
  assert.equal(readFileSync(p, 'utf8'), usageArtifact()); // the artifact keeps the agent's text
  assert.equal(JSON.parse(readFileSync(join(d, '.light-kit/usage.json'), 'utf8')).requests['001-x'].steps['50-implementation'].input, 10); // state was saved first
});

// ---------- token-usage on brainstorm maps ----------
const MAP = 'brainstorms/2026-12-06-idea.md';
const mapRun = (n) => `  - agent: light-brainstormer\n    part: round ${n}\n    model: m\n    thinking: high\n    level: medium\n`;
const mapRow = (n, tokens = 'unknown', time = 'unknown') => `  - step: round-${n}\n    tokens: ${tokens}\n    time: ${time}\n`;
const mapText = (rounds, rows, body = '') => `---\nstep: brainstorm\nruns:\n${Array.from({ length: rounds }, (_, i) => mapRun(i + 1)).join('')}usage:\n${rows}---\n\n# Brainstorm — idea\n\n`
  + Array.from({ length: rounds }, (_, i) => `## Round ${i + 1} — 2026-12-06\nCode at: abc\nDepth: quick\nRequest: none\n\n### Framing\n- Job: j${i + 1}\n\n`).join('') + body;
const T1 = '100 input · 300 cache read · 40 cache write · 20 output · 460 total';
// A Write carries the whole file it wrote: the content on disk (the session record sits beside it in the project).
const mapCall = (f, session = 's1') => ({ ...write(MAP, readFileSync(join(dirname(f), MAP), 'utf8')), transcript_path: f, session_id: session });

test('token-usage: a map\'s first round fills round-1 and total; state keeps the round under brainstorms', () => {
  const d = project(); withSpec(d);
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(100, 20, '2026-01-01T00:00:00Z', 'm1', 300, 40) + usageEntry(0, 0, '2026-01-01T00:00:05Z', 'm2'));
  writeFile(d, MAP, mapText(1, mapRow(1, '<input> input · <cache read> cache read · <cache write> cache write · <output> output · <total> total', '<time spent or unknown>') + mapRow('total').replace('round-total', 'total')));
  assert.equal(run(d, 'claude', 'post-tool', mapCall(f)).out, '');
  assert.equal(readFileSync(join(d, MAP), 'utf8'), mapText(1, mapRow(1, T1, '5s') + `  - step: total\n    tokens: ${T1}\n    time: 5s\n`));
  const state = JSON.parse(readFileSync(join(d, '.light-kit/usage.json'), 'utf8'));
  assert.deepEqual(state.brainstorms['2026-12-06-idea'].rounds['1'], { input: 100, output: 20, cacheRead: 300, cacheWrite: 40, calls: 2, timeMs: 5000, timed: true });
  assert.deepEqual(state.requests, {}); // a standalone map adds nothing to any request
});

test('token-usage: a second round keeps round-1\'s row byte for byte, adds round-2 and sums the total from the rows', () => {
  const d = project(); withSpec(d);
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(100, 20, '2026-01-01T00:00:00Z', 'm1', 300, 40));
  writeFile(d, MAP, mapText(1, mapRow(1)));
  assert.equal(run(d, 'claude', 'post-tool', mapCall(f)).out, '');
  // Round 1's row as written by hand (differs from the state): the header is authoritative, so it is kept.
  const row1 = '  - step: round-1\n    tokens: 1,000 input · 0 cache read · 0 cache write · 10 output · 1,010 total\n    time: 1m 5s\n';
  writeFileSync(f, usageEntry(5, 1, '2026-01-01T00:00:10Z', 'm2'), { flag: 'a' });
  writeFile(d, MAP, mapText(2, row1 + `  - step: total\n    tokens: old\n    time: old\n`));
  assert.equal(run(d, 'claude', 'post-tool', mapCall(f)).out, '');
  assert.equal(readFileSync(join(d, MAP), 'utf8'), mapText(2, row1
    + mapRow(2, '5 input · 0 cache read · 0 cache write · 1 output · 6 total', '10s')
    + '  - step: total\n    tokens: 1,005 input · 0 cache read · 0 cache write · 11 output · 1,016 total\n    time: 1m 15s\n'));
});

test('token-usage: a map\'s rows survive a state reset; rows with unknown add nothing to the total', () => {
  const d = project(); withSpec(d);
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(100, 20, '2026-01-01T00:00:00Z', 'm1', 300, 40));
  const rows = mapRow(1, T1, '2m') + mapRow(2) + mapRow(10, '1 input · 0 cache read · 0 cache write · 0 output · 1 total', '1s');
  writeFile(d, MAP, mapText(3, rows));
  rmSync(join(d, '.light-kit/usage.json'), { force: true });
  assert.equal(run(d, 'claude', 'post-tool', mapCall(f)).out, '');
  // Round 3 is the last heading of the body; rounds are listed in numeric order (2 before 3 before 10).
  assert.equal(readFileSync(join(d, MAP), 'utf8'), mapText(3, mapRow(1, T1, '2m') + mapRow(2) + mapRow(3, T1, '0s')
    + mapRow(10, '1 input · 0 cache read · 0 cache write · 0 output · 1 total', '1s')
    + '  - step: total\n    tokens: 201 input · 600 cache read · 80 cache write · 40 output · 921 total\n    time: 2m 1s\n'));
});

test('token-usage: a map\'s current round row is seeded from the header when the state has no record of it', () => {
  const d = project(); withSpec(d);
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(5, 1, '2026-01-01T00:00:00Z', 'm1'));
  writeFile(d, MAP, mapText(1, mapRow(1, T1, '1m')));
  assert.equal(run(d, 'claude', 'post-tool', mapCall(f)).out, '');
  assert.match(readFileSync(join(d, MAP), 'utf8'), /- step: round-1\n    tokens: 105 input · 300 cache read · 40 cache write · 21 output · 466 total\n    time: 1m\n/);
});

test('token-usage: a map\'s other header lines and body stay byte for byte; unchanged totals do not write', () => {
  const d = project(); withSpec(d);
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(100, 20, '2026-01-01T00:00:00Z', 'm1', 300, 40));
  const text = mapText(1, mapRow(1), '## Notes\n  - step: round-9\n<!-- keep -->\n');
  writeFile(d, MAP, text);
  assert.equal(run(d, 'claude', 'post-tool', mapCall(f)).out, '');
  const written = readFileSync(join(d, MAP), 'utf8');
  assert.equal(written, mapText(1, mapRow(1, T1, '0s') + `  - step: total\n    tokens: ${T1}\n    time: 0s\n`, '## Notes\n  - step: round-9\n<!-- keep -->\n'));
  const p = join(d, MAP);
  const stamp = new Date('2020-01-01T00:00:00Z');
  utimesSync(p, stamp, stamp);
  assert.equal(run(d, 'claude', 'post-tool', mapCall(f)).out, '');
  assert.equal(statSync(p).mtimeMs, stamp.getTime()); // nothing new: no write
});

test('token-usage: a map without a usage entry gets the rows as a message and is left untouched; other files are ignored', () => {
  const d = project(); withSpec(d);
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(100, 20, '2026-01-01T00:00:00Z', 'm1', 300, 40));
  const text = '# Brainstorm — idea\n\n## Round 1 — 2026-12-06\n';
  writeFile(d, MAP, text);
  const out = run(d, 'claude', 'post-tool', mapCall(f)).out;
  assert.match(out, /usage:/);
  assert.match(out, /- step: round-1/);
  assert.equal(readFileSync(join(d, MAP), 'utf8'), text);
  writeFile(d, 'brainstorms/notes.md', mapText(1, mapRow(1)));
  assert.equal(run(d, 'claude', 'post-tool', { ...write('brainstorms/notes.md'), transcript_path: f, session_id: 's1' }).out, '');
  assert.equal(readFileSync(join(d, 'brainstorms/notes.md'), 'utf8'), mapText(1, mapRow(1)));
});

test('token-usage: malformed brainstorm rows in the state file are dropped, never a crash or a prototype key', () => {
  const d = project(); withSpec(d);
  writeFileSync(join(d, '.light-kit/usage.json'), '{"version":3,"sessions":{},"requests":{},"brainstorms":{"__proto__":{"rounds":{"1":{"input":5}}},"2026-12-06-idea":{"rounds":{"1":"x","a":{"input":9},"2":{"input":"7","output":null}}},"2026-12-06-bad":null}}');
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(100, 20, '2026-01-01T00:00:00Z', 'm1', 300, 40));
  writeFile(d, MAP, mapText(1, mapRow(1)));
  const r = run(d, 'claude', 'post-tool', mapCall(f));
  assert.equal(r.code, 0, r.err);
  assert.match(readFileSync(join(d, MAP), 'utf8'), new RegExp(`round-1\\n    tokens: ${T1}`));
  const raw = readFileSync(join(d, '.light-kit/usage.json'), 'utf8');
  assert.doesNotMatch(raw, /__proto__|"a":|"x"|2026-12-06-bad/);
  const state = JSON.parse(raw);
  assert.deepEqual(state.brainstorms['2026-12-06-idea'].rounds['2'], { input: 7, output: 0, cacheRead: 0, cacheWrite: 0, calls: 0, timeMs: 0, timed: false });
});

test('token-usage: a round whose Request names an existing request adds its delta to that request\'s brainstorm step', () => {
  const d = project(); withSpec(d);
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(100, 20, '2026-01-01T00:00:00Z', 'm1', 300, 40));
  // Round 1 named the request, round 2 (the current one) too.
  const text = mapText(2, mapRow(1)).replace(/Request: none/g, 'Request: specs/001-x');
  writeFile(d, MAP, text);
  assert.equal(run(d, 'claude', 'post-tool', mapCall(f)).out, '');
  assert.match(readFileSync(join(d, MAP), 'utf8'), new RegExp(`  - step: round-2\\n    request: 001-x\\n    tokens: ${T1}\\n`));
  const state = JSON.parse(readFileSync(join(d, '.light-kit/usage.json'), 'utf8'));
  assert.deepEqual(state.requests['001-x'].steps.brainstorm, { input: 100, output: 20, cacheRead: 300, cacheWrite: 40, calls: 1, timeMs: 0, timed: true });
  // The request's conclusion lists the brainstorm step.
  writeFile(d, 'specs/001-x/status.md', '---\nworkflow: standard\nstep: conclude\nstate: in-progress\n---\n');
  writeFileSync(f, usageEntry(1, 1, '2026-01-01T00:00:01Z', 'm2'), { flag: 'a' });
  writeFile(d, 'specs/001-x/60-conclusion.md', '---\nstep: conclude\nruns:\n  - agent: light-tech-writer\n    model: m\n    thinking: high\n    level: easy\nusage:\n  - step: total\n    tokens: unknown\n    time: unknown\n---\n\n# Conclusion\n');
  run(d, 'claude', 'post-tool', { ...write('specs/001-x/60-conclusion.md'), transcript_path: f, session_id: 's1' });
  assert.match(readFileSync(join(d, 'specs/001-x/60-conclusion.md'), 'utf8'), new RegExp(`  - step: brainstorm\\n    tokens: ${T1}\\n`));
});

test('token-usage: a standalone round, a missing request or a request named only in an earlier round adds nothing to any request', () => {
  const cases = [
    ['none', (t) => t],
    ['missing folder', (t) => t.replace(/Request: none/g, 'Request: specs/999-missing')],
    ['path escape', (t) => t.replace(/Request: none/g, 'Request: specs/001-x/../001-x')],
    ['earlier round only', (t) => t.replace('Request: none', 'Request: specs/001-x')],
  ];
  for (const [name, change] of cases) {
    const d = project(); withSpec(d);
    const f = join(d, 'session.jsonl');
    writeFileSync(f, usageEntry(100, 20, '2026-01-01T00:00:00Z', 'm1', 300, 40));
    writeFile(d, MAP, change(mapText(2, mapRow(1))));
    assert.equal(run(d, 'claude', 'post-tool', mapCall(f)).out, '', name);
    const state = JSON.parse(readFileSync(join(d, '.light-kit/usage.json'), 'utf8'));
    assert.deepEqual(state.requests, {}, name);
    assert.ok(state.brainstorms['2026-12-06-idea'].rounds['2'], name); // the map itself is still counted
    assert.doesNotMatch(readFileSync(join(d, MAP), 'utf8'), /request:/, name);
  }
});

test('token-usage: a map edit is charged only when its new text lands in the last round; otherwise the baseline stays (review F-1.1)', () => {
  const d = project(); withSpec(d);
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(100, 20, '2026-01-01T00:00:00Z', 'm1', 300, 40));
  const text = mapText(2, mapRow(1, T1, '0s')).replace('Status', 'Status').replace('# Brainstorm — idea\n', '# Brainstorm — idea\n\nStatus: decided\n').replace(/Request: none/g, 'Request: specs/001-x');
  const edit = (new_string) => ({ tool_name: 'Edit', tool_input: { file_path: MAP, old_string: 'x', new_string }, transcript_path: f, session_id: 's1' });
  // Not in the last round: the preamble, an earlier round, a text found twice (one copy in the last round).
  for (const [name, piece] of [['preamble', 'Status: decided'], ['earlier round', '- Job: j1'], ['ambiguous', 'Code at: abc']]) {
    writeFile(d, MAP, text);
    assert.equal(run(d, 'claude', 'post-tool', edit(piece)).out, '', name);
    assert.equal(readFileSync(join(d, MAP), 'utf8'), text, name);
    assert.equal(existsSync(join(d, '.light-kit/usage.json')), false, name); // nothing charged, the baseline not advanced
  }
  // In the last round: charged to round 2 and to the request it names.
  assert.equal(run(d, 'claude', 'post-tool', edit('- Job: j2')).out, '');
  assert.match(readFileSync(join(d, MAP), 'utf8'), new RegExp(`  - step: round-2\\n    request: 001-x\\n    tokens: ${T1}\\n`));
  const state = JSON.parse(readFileSync(join(d, '.light-kit/usage.json'), 'utf8'));
  assert.equal(state.requests['001-x'].steps.brainstorm.input, 100);
});

test('token-usage: an untouched map write leaves its delta to the next artifact (review F-1.1)', () => {
  const d = project(); withSpec(d);
  const f = join(d, 'session.jsonl');
  writeFileSync(f, usageEntry(100, 20, '2026-01-01T00:00:00Z', 'm1', 300, 40));
  writeFile(d, MAP, mapText(1, mapRow(1)).replace('# Brainstorm — idea\n', '# Brainstorm — idea\n\nStatus: decided\n'));
  run(d, 'claude', 'post-tool', { tool_name: 'Edit', tool_input: { file_path: MAP, old_string: 'x', new_string: 'Status: decided' }, transcript_path: f, session_id: 's1' });
  writeFile(d, 'specs/001-x/50-implementation.md', usageArtifact());
  assert.equal(run(d, 'claude', 'post-tool', { ...write('specs/001-x/50-implementation.md'), transcript_path: f, session_id: 's1' }).out, '');
  assert.equal(readFileSync(join(d, 'specs/001-x/50-implementation.md'), 'utf8'), usageArtifact(T1, '0s'));
});

test('token-usage: a malformed requests record never throws on a map write (review F-1.3)', () => {
  for (const requests of ['5', '{"001-x":{"steps":{"brainstorm":5}}}', '{"001-x":{"steps":7}}', '{"001-x":"x","__proto__":{"steps":{}}}']) {
    const d = project(); withSpec(d);
    writeFileSync(join(d, '.light-kit/usage.json'), `{"version":3,"sessions":{},"requests":${requests}}`);
    const f = join(d, 'session.jsonl');
    writeFileSync(f, usageEntry(100, 20, '2026-01-01T00:00:00Z', 'm1', 300, 40));
    writeFile(d, MAP, mapText(1, mapRow(1)).replace('Request: none', 'Request: specs/001-x'));
    const r = run(d, 'claude', 'post-tool', mapCall(f));
    assert.equal(r.code, 0, requests);
    assert.equal(r.err, '', requests);
    assert.match(readFileSync(join(d, MAP), 'utf8'), new RegExp(`round-1\\n    request: 001-x\\n    tokens: ${T1}`), requests);
    const raw = readFileSync(join(d, '.light-kit/usage.json'), 'utf8');
    assert.equal(JSON.parse(raw).requests['001-x'].steps.brainstorm.input, 100, requests);
    assert.doesNotMatch(raw, /__proto__/, requests);
  }
});
