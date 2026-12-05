# Project rules

Rules learned from errors and bugs that already happened. They stop the same failure from happening again.
Agents read this file before every task and update it after one (see the `light-rules` skill).
Style, stack and workflow preferences belong in `.light-kit/project-profile.md`, not here.

## States

| State | Meaning | Agent behaviour |
|---|---|---|
| `pending` | Violated fewer times than the promotion threshold, or added before any violation. On probation. | Advisory: check it, mention it when it applies, but do not block work on it. |
| `confirmed` | Violated the promotion threshold or more times. Critical. | Mandatory: never break it. If it conflicts with the task, stop and ask the user. |

`Count` is the number of tasks in which the rule was violated, not the number of instances inside a task. A rule added after an incident starts at `Count: 1` — the incident itself counts. A rule added before any violation starts at `0`. The promotion threshold in `.light-kit/project-profile.md` (default 3) is the number of violated tasks that promotes a rule. When `Count` reaches it and `State` is `pending`, set `State` to `confirmed` in the same update.

## When to update

Write or update a rule when a failure appears, not only after a review:

- the user reports a bug, a regression, or that something still does not work after earlier work;
- a test, build, lint, format or manual check fails;
- a review, tester or security finding exposes a mistake;
- the user corrects the agent or rejects an output;
- implementation or discovery shows the same error that happened before;
- a new request is caused by a defect in earlier work;
- a `confirmed` rule cannot be followed.

Record it in the same request or exchange, with the report and the earlier request as evidence.

## Rules

| ID | State | Count | Rule | Prevents | Check before | Last violated | Evidence |
|---|---|---|---|---|---|---|---|
| R-001 | pending | 1 | Check each earlier request's open debt against the change and state in `50-implementation.md` and `60-conclusion.md` whether it is resolved or still open. | 039 TD-1 was labelled "not introduced" while it stayed open for `.light-kit/rules.md`, and the conclusion read as if it were closed. | Before writing the implementation log and the conclusion. | 2026-11-22 | `specs/040-init-updates-existing-kit/50-implementation.md`, review F-1.1 |
| R-002 | pending | 2 | Sanitize every nested row when reading a best-effort state file, not only the top-level shape; a malformed value must be dropped or restart the file empty, never throw. | A parseable state file with a non-object request row made the new hook error on every agent or skill call instead of restarting empty. | Before writing a reader for hook state under `.light-kit/`. | 2026-12-02 | `specs/042-agent-skill-usage/50-implementation.md`, review F-1.1; `specs/059-smaller-context-per-call/50-implementation.md`, review F-1.2 (rules-index accepted rule rows with extra cells and shifted their columns) |
| R-003 | pending | 2 | Do not detect user intent from language-specific keywords: no word list is universal. Use a language-neutral signal or let the agent judge the message. | The `rules-reminder` hook matched only English (043), then only English and Vietnamese (044), while every other language passed silently. | Before adding a text heuristic that reads the user's prompt. | 2026-11-22 | `specs/043-rule-triggers`, `specs/044-multilingual-rules-reminder`, `specs/045-universal-rules-reminder/00-request.md`, user report |
| R-004 | pending | 1 | Commit every state or generated file the request's tooling or hooks wrote before the conclusion checkpoint, not only the source changes. | Request 042 left its new stats files staged and request 045 left both stats files and `usage.json` uncommitted. | Before writing `60-conclusion.md`, and in the final checkpoint. | 2026-11-22 | `specs/046-usage-state-commit`, user report; `specs/042-agent-skill-usage`, `specs/045-universal-rules-reminder` |
| R-005 | pending | 1 | Write each rule as the general failure mode, not the incident: it must apply wherever the same class of mistake can recur, in any file, feature, command or step. | Rules narrowed to one use case never fired elsewhere: R-004 named three hook state files, so the same class of mistake stayed unguarded in every other area. | Before adding or changing any rule. | 2026-11-22 | user correction, this exchange; `specs/047-generic-rules/00-request.md` |
| R-006 | pending | 2 | Start a new tracking, logging or reporting mechanism with the history it is meant to capture, or make its first record say that its history begins at install. | The `agent-skill-usage` stats started empty although 20+ agent and skill calls already existed in the session records, so the file read as a complete history when it held only the calls made after install. | Before shipping a metrics, log or report mechanism. | 2026-12-02 | user report, this exchange; `specs/042-agent-skill-usage` (no import), `specs/048-usage-history`; `specs/058-usage-calls-and-report/50-implementation.md`, review F-1.1 (steps begun before calls were counted looked fully recorded) |
| R-007 | pending | 2 | Compare real paths, not normalized strings, when deciding whether a script is the entry point or whether two paths name the same file. | The installed `record-usage.mjs` exited 0 without writing: `/var/...` in `argv[1]` did not equal the `/private/var/...` module URL of a temp project. | Before writing an `import.meta.url` entry-point guard or any path equality. | 2026-11-22 | failed test in `specs/049-usage-record-script`; `tests/agent-skill-usage.test.mjs`; same string guard found in `tools/backfill-usage.mjs` by review F-1.1, `specs/051-agent-skill-usage-per-spec/50-implementation.md` |
| R-008 | pending | 1 | Keep the opening `---` when creating a frontmattered file by hand; a file without it parses as empty metadata instead of failing. | `status.md` for requests 047 and 048 had no opening delimiter, so their `state: done` was invisible and both stayed active in the session hooks. | After writing a `status.md` or any artifact with a header. | 2026-11-22 | this exchange; `specs/047-generic-rules/status.md`, `specs/048-usage-history/status.md` |
| R-009 | confirmed | 4 | Make every assertion able to fail: build the fixture that violates it, or confirm it fails when that state exists. A negative assertion over a fixture that cannot produce the forbidden value only looks like coverage. | `assert.doesNotMatch(ownTable, /002-y/)` passed although the test never created a `002-y` request, so the isolation claim was untested. | Before writing a test or adding an assertion, negative ones especially. | 2026-12-02 | `specs/051-agent-skill-usage-per-spec/50-implementation.md`, review F-1.5; `specs/054-confirmed-rule-lint/50-implementation.md`, review F-1.7 (a negative assertion whose regex could not match the forbidden output); `specs/058-usage-calls-and-report/50-implementation.md`, review F-1.2 (medians asserted over one value) and F-1.3 (a malformed-state fixture no guard read); `specs/062-skill-usage-channels/50-implementation.md`, review F-1.2 (usage tests read the real HOME, so a broken project-level lookup still passed) and F-T.1 (no fixture pinned the command-name boundary); check: `.light-kit/rule-checks/R-009.mjs` (manual) |
| R-010 | pending | 2 | When a mechanism can be switched off by config, make every entry point — hook, manual command, importer — read the same switch; adding an output path without it makes `off` only partly true. | `record-usage.mjs` and `backfill-usage.mjs` kept writing the aggregate and the new per-request files while `hooks.agent-skill-usage` was `off`. | Before adding a CLI, script or second writer to an existing switchable mechanism. | 2026-12-02 | `specs/051-agent-skill-usage-per-spec/50-implementation.md`, review F-1.2; `specs/054-confirmed-rule-lint/50-implementation.md`, review F-1.4 (`check-rules.mjs` read only the project config layer) |
| R-011 | pending | 2 | Derive a recorded state from the record the work already leaves, or verify the two agree; never let it depend only on a manual step someone must remember. | The `agent-skill-usage` state missed `light-developer` for request 095 although `50-implementation.md` credited it, because the manual `record-usage` call was forgotten; the same gap can hit any agent or skill. | Before shipping a tracker, log, report or state file whose entries are written by hand. | 2026-11-22 | user report, this exchange; `ai-it-team/specs/095-generated-app-section-layout/50-implementation.md` vs `.light-kit/agent-skill-usage.json`; `specs/053-usage-record-reconcile/00-request.md`; `specs/062-skill-usage-channels/00-request.md` (skills applied from memory or by a user-typed command were counted only through a manual `record-usage` call nobody ran) |
| R-012 | confirmed | 7 | Write an agreed rule, definition or limit with the same scope everywhere it appears (spec, instructions, docs); never add or drop a qualifier, exception or condition while transcribing it. | The brainstorm skill defined a security leak as sending data to an external party "without the user's consent", an exception absent from the decided definition and the docs, so a leaking change could be recommended whenever consent was assumed. | Before writing a decided rule or definition into a second file. | 2026-12-05 | `specs/055-brainstorm-self-questions/50-implementation.md`, review F-1.2; `specs/056-verification-evidence/50-implementation.md`, review F-1.3 (the 500 KB limit scoped to images in the tester but to "screenshots and long outputs" in the docs); `specs/057-evidence-failure-loop/50-implementation.md`, review F-1.3 (checklist item 10 added "on the head commit" to the decided failure definition); `specs/058-usage-calls-and-report/50-implementation.md`, review F-1.5 (docs said calls "between its artifact writes" where the decided attribution is "since the previous artifact write"); `specs/059-smaller-context-per-call/50-implementation.md`, review F-1.3 (core rule 15 dropped the user-level path and the fallback of the decided rules-reading sentence); `specs/060-tdd-implementation/50-implementation.md`, review F-1.4 (the checklist demanded a red line for every goal, dropping the decided `tdd: n/a` exception); `specs/062-skill-usage-channels/50-implementation.md`, review F-1.7 (the `record-usage.mjs` header kept the old list of uncounted uses after the channels changed); check: `.light-kit/rule-checks/R-012.mjs` (manual) |
| R-013 | confirmed | 5 | Ask an agent or step only for what its own inputs and tools let it produce; a fallback that needs facts or work another role holds (a reason, a substitute, a measurement) must name a fixed value and route the gap to the open-findings list instead. | The tech-writer was told to write `not captured — <reason>` with substitute evidence while also being forbidden to add evidence, so it could only invent the reason or hide a missing required capture in one table row. | Before writing an instruction, template field or fallback for an agent. | 2026-12-05 | `specs/056-verification-evidence/50-implementation.md`, review F-1.2; `specs/057-evidence-failure-loop/50-implementation.md`, review F-1.1 (only the tester could write evidence, absent in the direct workflow) and F-1.2 (the reviewer, with no shell, had to judge staleness); `specs/059-smaller-context-per-call/50-implementation.md`, review F-1.1 (a 15-line report cap applied to the reviewer, whose report is the only record of its findings); `specs/060-tdd-implementation/50-implementation.md`, review F-1.1 (an opt-in no agent could trigger), F-1.2 (the developer told to change its own model tier) and F-1.13 (redaction rules in a file the developer is never told to read); `specs/061-brainstorm-reuse/50-implementation.md`, review F-1.1–F-1.3 (brainstormer and discovery agents, with no shell, told to read `HEAD` and run `git diff`; scores never passed to the brainstormer); check: `.light-kit/rule-checks/R-013.mjs` (manual) |
| R-014 | pending | 1 | Verify a claimed cause of an anomaly in data (an outlier, a spike, a mismatch) against the raw record before reporting it or planning work on it; until then, label it a hypothesis. | Brainstorm Round 2 reported ai-it-team's 064 usage as misattributed and recommended changing attribution; the session record showed it was real pre-request work, so a request would have changed correct code. | Before writing a cause into a brainstorm, report, finding or plan. | 2026-12-02 | `brainstorms/2026-12-02-token-consumption.md` Round 2; `specs/058-usage-calls-and-report/20-discovery.md` |
| R-015 | pending | 1 | Before committing a change to a shared module, run the tests of every module that uses it (or the full suite), not only the test file of the feature. | Request 058 task 1 changed `deltaUsage` and was committed after only the hook tests ran; `tests/usage.test.mjs` failed until a later commit. | Before each `git commit` that touches a library or shared helper. | 2026-12-02 | `specs/058-usage-calls-and-report/50-implementation.md`, decisions |
| R-016 | pending | 1 | Run every command or procedure an instruction prescribes on each state it must handle (new or untracked files, missing modules, empty input) before shipping the instruction; a step that only works on the common state strands whoever follows it. | The `light-tdd` skill prescribed `git stash push -- <files>`, which refuses a new untracked file, and a red run that could not fail on behaviour when the code was a new module (the test failed on its import). | Before writing a command, procedure or recipe into a skill, agent or doc. | 2026-12-05 | `specs/060-tdd-implementation/50-implementation.md`, Decisions (stash on an untracked file) and review F-1.3/F-1.10 (new-module red run) and F-2.1 (the fix kept a "set aside only the body" step no command performs) |
| R-017 | pending | 1 | Give every behaviour a task changes its own goal and failing-first test, including edits in the task's secondary files; a change no goal names ships unverified. | Task 2 of 061 changed the triage "score twice" rule and the routing reason sentence, but its goals named only the canonical sentences, so neither had an assertion until review. | Before writing a task's goals, and before ticking it: diff the task's files against its goals. | 2026-12-05 | `specs/061-brainstorm-reuse/50-implementation.md`, review F-1.7 and F-1.8 |
| R-018 | pending | 1 | Before shipping a tracker of uses or events, list every channel through which the tracked thing can happen (each client, each tool that can do it, user-typed commands, implicit use with no call) and either capture each or state in the output which channels it does not see. | The `agent-skill-usage` hook counted skills only from `Skill` tool calls and Read-tool reads, so user-typed `/light-*` commands, shell reads of `SKILL.md` and skills applied from memory showed 0 and looked unused. | Before writing or extending a hook, log or report that counts uses. | 2026-12-05 | user report, this exchange; `brainstorms/2026-12-05-skill-usage-undercount.md`; `specs/051-agent-skill-usage-per-spec/00-request.md`, `specs/053-usage-record-reconcile/00-request.md` |
| R-019 | pending | 1 | When one check or module must act on another's decision (blocked, skipped, enabled), call that owner's exported predicate instead of re-deriving the decision; a copy drifts as soon as either side changes. | The usage hook re-derived "prompt blocked" as "secret found and mode not off", while the secret check blocks only in `block` mode, so a warned prompt that ran was not counted. | Before a check, hook or module reads a condition another check owns. | 2026-12-05 | `specs/062-skill-usage-channels/50-implementation.md`, review F-1.1 |

## Before a task

1. Read the rules through `node .light-kit/hooks/rules-index.mjs` (`~/.light-kit/hooks/` with a user-level install), which prints each rule's ID, State, Count, Rule and Check before; read `.light-kit/rules.md` itself when you record a change or when the command is unavailable.
2. Treat every `confirmed` rule as a hard constraint on the approach, the code and the verification. Pass the applicable ones to any agent you delegate to.
3. Treat `pending` rules as warnings: include the applicable ones in the plan or the acceptance check.
4. If a `confirmed` rule cannot be followed, stop before acting and ask the user. Never work around it.

## After a task

Run this at the end of every task, and immediately after any trigger above.

1. Check every rule that applied against the result and its verification.
2. **Violated:** add 1 to `Count`, set `Last violated` to today, and add the evidence (request id, file, test or commit). One task counts once per rule, however many instances it had.
3. **Reached the threshold:** when `Count` reaches the promotion threshold in `.light-kit/project-profile.md` (default 3), set `State` to `confirmed` in the same edit and report the promotion.
   In the same task, write the rule's executable check, `.light-kit/rule-checks/R-NNN.mjs` (see **Executable checks**). The `rule-checks` hook blocks finishing until every confirmed rule has one and no check fails on the task's changes.
4. **New repeatable error or bug:** add a row with a new `R-NNN` id, `pending`, `Count: 1`, today's date and the evidence. The incident is the first violation.
5. **Nothing happened:** leave the file unchanged and write `rules: no change` in the task log.
6. Never renumber or delete a row, and never rewrite a `confirmed` rule. If a rule is wrong or obsolete, propose the change to the user; only the user can demote or remove it.
7. An exception the user explicitly approves is recorded in `Evidence` as `exception approved YYYY-MM-DD: <reason>` and does not increment `Count`.

## Executable checks

Every `confirmed` rule has a check file, `.light-kit/rule-checks/R-NNN.mjs` (Node ESM, no dependencies):

```js
// R-NNN: <the rule, copied from rules.md>
export const files = ['src/**/*.ts'];            // globs it applies to; default every file
export function check({ path, text }) {         // path is project-relative; may be async
  return [];                                    // one { line, message } per violation
}
```

- Detect the general failure mode the rule names, not only the original incident.
- Prove it can fail: run it on a fixture or a file that violates the rule and see it report (`node .light-kit/hooks/check-rules.mjs <file>`), then on the current changes and see it pass, or fix what it finds.
- A rule that no file content can reveal (timing, process, conversation) exports `manual = '<why no check is possible>'` instead of `check`; reviewers then verify the rule by hand.
- The `rule-checks` hook runs the checks on the task's changes (since the active request's `base_commit`, plus uncommitted files): after each edit it reports violations in the edited file, and on stop it blocks finishing while a check fails or a confirmed rule has no check file. Fix the code; never weaken or delete a check to get past it — changing a check is changing a confirmed rule, which only the user approves.
- `node .light-kit/hooks/check-rules.mjs --all` checks every file, for a cleanup or CI (`~/.light-kit/hooks/check-rules.mjs` with a user-level install).

## Writing a rule

- One failure mode per rule.
- Write the general failure mode, not the incident: the rule must apply wherever the same class of mistake can recur — any file, feature, command or step, not only where it first happened.
- If a rule only makes sense for the one case that produced it, widen it to the class of case it belongs to. The specific incident belongs in `Prevents` and `Evidence`.
- Say what to do, not what went wrong: `Check the response status before parsing the body`, not `be careful with APIs`.
- `Prevents` names the error or bug the rule stops.
- `Check before` says when the rule applies: a file, a command, a step or a moment.
- Keep it specific enough to check: name the class of case precisely. A vague rule is not added.
- Use the next free `R-NNN`; never reuse an id.

Example row:

| R-001 | pending | 1 | Run the full test suite before every commit. | A broken test reached a commit twice. | Before each `git commit`. | 2026-11-20 | `specs/036-example/50-implementation.md` |
