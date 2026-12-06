---
step: implement
runs:
  - agent: light-developer
    part: task 1
    model: claude-opus-5-5
    thinking: unknown
    level: medium
  - agent: light-tester
    part: task 2 tests
    model: claude-sonnet-5-5
    thinking: unknown
    level: hard
  - agent: light-developer
    part: tasks 2-6 code, docs and technical debt
    model: claude-opus-5-5
    thinking: unknown
    level: hard
  - agent: light-tester
    part: verification
    model: unknown
    thinking: unknown
    level: hard
  - agent: light-developer
    part: review round 1 fixes
    model: claude-opus-5-5
    thinking: unknown
    level: unknown
usage:
  tokens: 38 input · 1,599,491 cache read · 96,388 cache write · 6,484 output · 1,702,401 total
  time: 29m 37s
---

# Implementation log

## Progress
- Task 1 — fa94feb — refactor(hooks): share the subagent record locator and hook identity fields
- Task 2 — 2bb8aff — feat(hooks): fill model and thinking of the writing run from the Claude session record
- Task 3 — 1aa9839 — fix(hooks): charge a subagent's artifact write with its own usage record
- Task 4 — d5f3e33 — docs(kit): tell agents the runs-fill hook fills model and thinking in Claude Code
- Task 5 — be34582 — docs(hooks): document runs-fill and per-subagent usage
- Task 6 — 0e46055 — fix(kit): keep the orchestrator's fixed-agent sentence beside the routing line

## Test-first cycles
| Task | Test | Goal | Failure reason |
|---|---|---|---|
| 1 | subagentRecord: the regular record of a valid agent id, nothing for a traversal, a symlink or a missing file | a | lib returned undefined (stub) |
| 1 | subagentAgents: agent types of valid meta files only | b | lib returned undefined (stub) |
| 1 | normalize exposes a validated agent id, agent type and effort | c | ctx.agentId undefined |
| 1 | modelFromTranscript skips a <synthetic> last turn | d | returned `<synthetic>` |
| 2 | tests/runs-fill.test.mjs: subagent write fills last matching entry from its own record and effort (a) | a | no fill: file unchanged (model/thinking stay empty) |
| 2 | namespaced agent_type matches entry (b) | b | no fill: file unchanged |
| 2 | main write fills when no meta names the agent, not otherwise (c) | c | no fill: file unchanged |
| 2 | non-unknown value kept, mismatch message (d) | d | thinking not filled, no runs-fill message |
| 2 | 14 negative cases, each paired with a positive control (e): no record, no entry, bad type, traversal, symlink, malformed, synthetic-only, no effort, newline effort, copilot/cursor/codex, non-artifact path, Bash | e | the control fill does not happen (no runs-fill check) |
| 2 | mode off (f) | f | control fill does not happen |
| 2 | runs before artifact-header (g) | g | empty entry not filled |
| 2 | setRunFields unit | a | setRunFields is not exported from lib/runs.mjs |
| 3 | tests/hooks.test.mjs: subagent write charged with its own record, main baseline untouched | a, b | header got the main record's delta (0), not 7/3 |
| 3 | two subagents keep separate baselines | c | no `s1:a1`/`s1:a2` keys; tokens from the main record |
| 3 | invalid agent_id or missing record → artifact and state unchanged | d | the main record's usage was written |
| 3 | version 3 state without per-agent keys | e | passed before the change (regression guard, not a red test) |
| 4 | tests/kit.test.mjs: canonical sentence in core.md, docs/usage.md, hook README | a | sentence absent in all three |
| 4 | tests/hooks.test.mjs: artifact-header warning names `unknown` and runs-fill | b | old message "write `unknown` for what you cannot tell" |
| 4 | tests/kit.test.mjs: template pin `model: <model id or unknown>` | c | templates held `<model id>` |
| 4 | tests/kit.test.mjs: orchestrator line | d | line absent |
| 4 | tests/kit.test.mjs: old wording absent from kit/ and docs/ (pattern first proven on the old text) | e | core.md still held it |



| Task | Goal | Test or check | Result |
|---|---|---|---|
| 1 | a | tests/subagents.test.mjs (traversal ids, symlinked record, record one level up, missing, copilot, relative transcript) | pass |
| 1 | b | tests/subagents.test.mjs (malformed, oversized, symlinked, invalid agentType, invalid file name metas) | pass |
| 1 | c | tests/subagents.test.mjs (`{level:"high"}`, `"max"`, `ns:light-x`, invalid ids/types/efforts) | pass |
| 1 | d | tests/subagents.test.mjs (synthetic last, synthetic only) | pass |
| 1 | e | tests/agent-skill-usage.test.mjs unchanged | pass |
| 2 | a | tests/runs-fill.test.mjs (main and subagent records differ; earlier same-agent and later other-agent entries kept) | pass |
| 2 | b | tests/runs-fill.test.mjs (`ns:light-tester`) | pass |
| 2 | c | tests/runs-fill.test.mjs (meta names the last entry's agent → unchanged) | pass |
| 2 | d | tests/runs-fill.test.mjs (model and thinking mismatch, quote escaped) | pass |
| 2 | e | tests/runs-fill.test.mjs (14 negative cases, each after a positive control) | pass |
| 2 | f | tests/runs-fill.test.mjs (mode off) | pass |
| 2 | g | tests/runs-fill.test.mjs (empty entry filled, no header warning; warning without record) | pass |
| 3 | a, b | tests/hooks.test.mjs (main 100/20 vs subagent 7/3; next main write charged 50/10 only) | pass |
| 3 | c | tests/hooks.test.mjs (a1 and a2 records differ; a1 growth only) | pass |
| 3 | d | tests/hooks.test.mjs (`../x` with a record at the target, `nope`, `a/b`) | pass |
| 3 | e | tests/hooks.test.mjs (v3 state with `s1` only) | pass |
| 4 | a | tests/kit.test.mjs | pass |
| 4 | b | tests/hooks.test.mjs | pass |
| 4 | c | tests/kit.test.mjs (all 7 templates) | pass |
| 4 | d | tests/kit.test.mjs | pass |
| 4 | e | tests/kit.test.mjs (every .md/.mjs/.json under kit/ and docs/) | pass |
| 5 | a | kit/hooks/README.md `runs-fill` row: switch, value sources, entry choice, mismatch, Bash and other clients (read) | pass |
| 5 | b | kit/hooks/README.md token-usage notes: per-subagent baselines begin at install, from the record's start (R-006) | pass |
| 5 | c | docs/usage.md names `runs-fill` and its `off` switch | pass |
| 6 | suite | `npm test` | first run 1 fail (G4.4), pass after the fix |
| 6 | install | `npm run install-kit -- <scratch>`: `.light-kit/hooks/checks/runs-fill.mjs`, Claude `post-tool` registration and `runs-fill` in `hooks.config.json` present | pass |

## Technical debt
- TD-1 kit/hooks/checks/runs-fill.mjs, token-usage.mjs — "is this a subagent write" re-derived in both checks, and the namespaced agent match written twice in runs-fill — written per task — status: resolved (eae211d, completed by 6da2048 after review F-1.3: one `writerOf` decision used by both checks; `inSubagent` and `sameAgent` in lib/subagents.mjs, R-019; `npm test` pass, 424 tests, 423 pass, 0 fail, 1 skipped)
- TD-2 kit/hooks/checks/runs-fill.mjs — a template placeholder left in the header (`<model id or unknown>`) is treated as a written value: not filled, reported as a mismatch — the plan fills only `unknown` or empty values (D9) — status: resolved (dccd2a6, review F-1.2: a `<…>` placeholder reads as unset in runs-fill and artifact-header)
- TD-3 kit/hooks/checks/runs-fill.mjs — D4 leaves `unknown` in a main-session entry whose agent also ran as a subagent in the same session — accepted design trade-off (plan Risks) — status: deferred (needs a way to tell which run signed the entry; suggested follow-up only if users report unfilled entries); after F-1.1 the cross-session case narrows to a whole-file Write: an Edit fills only the entry it touches, but a Write counts every entry as written, so a main-session Write in a later session still fills the last entry of another run when it is `unknown` and no subagent of that agent ran in the session (the hook cannot see the file before the write)
- TD-4 kit/hooks/checks/runs-fill.mjs, token-usage.mjs — every main-session artifact write reads the whole main transcript twice (`modelFromTranscript`, `usageFromTranscript`) — review F-1.6 — status: deferred (no measured cost yet; suggested follow-up: read the transcript once per hook run, or only its tail for the model)
- TD-5 kit/hooks/checks/token-usage.mjs — `state.sessions` keeps one `<session>:<agent_id>` row per subagent and never prunes it, so the committed `.light-kit/usage.json` grows each request — review F-1.7 — status: deferred (each row is six numbers; pruning needs a decision on when a session's rows may go, for main-session rows too; suggested follow-up with that decision)
- noticed: kit/hooks/checks/token-usage.mjs keeps its own `headerOf` beside `lib/runs.mjs` `headerOf` (pre-existing duplicate, not this change).

## Decisions and deviations
- Probe fact (orchestrator, 2026-12-05): inside a subagent launched with effort high while the main session ran medium, the hook input carried effort {level:"high"}, equal to the subagent's meta effort and its record's per-entry effort. So hook-input effort is the subagent's own; the plan's assumption is confirmed.
- Task 1: `ctx.effort` accepts only `^[A-Za-z0-9_.-]{1,32}$` after trimming; anything else reads as ''. Reason: the value is later written into an artifact header (task 2), so a newline or control character must never reach it (R-020).
- Task 2: the tests' `post()` helper now also decodes Claude's JSON `additionalContext`. Reason: the mismatch message's JSON-quoted values reach stdout escaped a second time (`\"x-written\"`), so the raw-text assertion could never pass; the assertion text is unchanged and the raw output is still checked.
- Task 2: `runsOf` read an empty `model:` as the next line (`\s*` crossed the newline), so an empty field looked filled to runs-fill and artifact-header. Fixed to horizontal space only; covered by goal g.
- Task 2: the artifact path patterns moved to `lib/runs.mjs` (`RUNS_ARTIFACT`), used by artifact-header and runs-fill (R-019).
- Task 2: the check skips the whole entry when the record has no model or the hook input has no effort (the tests require no partial fill in those cases).
- Task 1: `lib/subagents.mjs` also exports `subagentMetas` (all valid metas, with `toolUseId` kept on `meta`) and `readMeta`; agent-skill-usage filters forks from it, so meta validation exists once (R-019).
- Task 3: a payload with any `agent_id` (valid or not) is a subagent write; only a valid id with a regular record is charged, so an odd id never falls back to the main record (D6, D8).
- Task 4: `kit/hooks/checks/session-context.mjs` and `kit/skills/light-model-routing/SKILL.md` §6 left unchanged: neither repeats the rule-12 sentence (session-context only reports the values; the skill only lists the header fields).
- Task 4: in the hook README the canonical sentence sits in the `artifact-header` row; task 5 adds the `runs-fill` row.
- Task 5: docs/usage.md has no hook id list; the `runs-fill` switch is documented in the runs-header paragraph instead, and the subagent usage sentence in the usage paragraph.
- Task 6: the full run failed `tests/models.test.mjs` G4.4: task 4 put the new orchestrator sentence between the routing line and the `fixed` sentence the test pins adjacent. Moved it after the `fixed` sentence. Cause: task 4 ran only the kit and hook tests (plan verify), not the suite; R-015 count raised to 2 and widened to files other tests pin.

## Verification (commands run and results)
- Task 1 — test — `node --test tests/subagents.test.mjs tests/agent-skill-usage.test.mjs tests/model.test.mjs` — fa94feb — pass (73/73)
- Task 1 — test — `npm test` (shared libs, R-015) — fa94feb — pass (395 tests, 394 pass, 0 fail, 1 skipped)
- Task 2 — test — `node --test tests/runs-fill.test.mjs`, `node --test tests/hooks.test.mjs`, `npm test` (lib/runs.mjs shared, R-015) — 2bb8aff — pass (21/21, 80/80; 416 tests, 415 pass, 0 fail, 1 skipped)
- Task 3 — test — `node --test tests/hooks.test.mjs`, `npm test` (R-015) — 1aa9839 — pass (84/84; 420 tests, 419 pass, 0 fail, 1 skipped)
- Task 4 — test — `node --test tests/kit.test.mjs tests/hooks.test.mjs` — d5f3e33 — pass (130/130)
- Task 5 — check — `grep -n runs-fill kit/hooks/README.md docs/usage.md`, both files read — be34582 — pass (README:16 row, docs/usage.md:60)
- Review round 1 — test — `npm test` after the last fix — e1e7c93 — pass (435 tests, 434 pass, 0 fail, 1 skipped)
- Task 6 — test — `npm test`; `npm run install-kit -- <scratch dir>` and checks of the installed files — 0e46055 — pass (424 tests, 423 pass, 0 fail, 1 skipped; installed copy holds runs-fill)

## Review rounds

### Round 1 (light-reviewer)
Copied in full from the reviewer's report (the reviewer had no write tool).

**Verdict: changes requested.** There is 1 blocker, 3 should-fix and 6 nits.

I had no shell here (only Read, Glob and Grep), so I could not run `git diff 898b81a..HEAD` or `npm test`. I reviewed the current state of every file named in `40-plan.md` and the `50-implementation.md` log against 00/10/40 instead. The test results below come from the log; I did not rerun them.

#### Findings

**F-1.1 — blocker — `kit/hooks/checks/runs-fill.mjs:16-27`, `:52`**
- **Problem:** the hook fills the wrong run's entry. It only checks that a field says `unknown` or is empty. It never checks that the current write is the run that signed the entry. The D4 guard only looks at this session's `subagents/*.meta.json` files.
- **Scenario 1, main session:** after `/clear` or in any new session, the orchestrator edits a file such as `specs/066-runs-model-effort/50-implementation.md` (for example to add `## Review rounds`). The last entry there is `light-developer` with `thinking: unknown`. No meta file in the new session names `light-developer`, so the orchestrator's effort (and its model, wherever the model was left unknown) is written into the developer's entry.
- The same thing happens to any older request's artifact edited later, e.g. `specs/065-skill-fork-agent/60-conclusion.md`, whose tech-writer entry has `model: unknown`. That breaks the "no back-fill of old specs" constraint in 00-request, with wrong values.
- **Scenario 2, subagent:** a later `light-developer` run (a fix round, or the parallel tasks 2 and 3 the plan allows) edits 50-implementation without adding its own entry. The earlier developer run's last entry gets this run's effort and model.
- **Scenario 3, mismatch message:** when such an older entry holds a value that differs from the current run, the message reports a false mismatch. It invites the agent to "correct" a value that was right.
- **Why it matters:** this is the misattribution that D4 and the rejected option D were meant to prevent ("a wrong value is not" truthful). The tests have no fixture for a pre-existing entry, so it ships uncaught (R-009).
- **Fix:** fill an entry only if this tool call wrote it. For a `Write`, the entry must be in the written content. For an `Edit` or `MultiEdit`, the new text (`ctx.text`) must contain that entry's `agent:` line or its `model:`/`thinking:` lines. Apply the same test before sending a mismatch message. Add fixtures: an older unset entry plus an edit that does not touch the header, in both the main-session and subagent paths. Each should leave the file unchanged and print nothing.

**F-1.2 — should-fix — `kit/hooks/checks/runs-fill.mjs:13`; Technical debt TD-2**
- **Problem:** a template placeholder counts as a written value. An agent that keeps `model: <model id or unknown>` from the template gets no fill and a "mismatch" message. `artifact-header` also counts the placeholder as complete (`complete = r.agent && r.model && r.thinking`), so the header keeps the placeholder with no warning.
- **Why the deferral reason is weak:** task 4 of this request rewrote those placeholders, and the fix is one regex.
- **Fix:** make `UNSET` also match `^<.*>$`, and add a fixture holding the template placeholder. Then close TD-2.

**F-1.3 — should-fix — `kit/hooks/checks/runs-fill.mjs:17` vs `kit/hooks/checks/token-usage.mjs:125`**
- **Problem:** TD-1 is resolved in name only (R-019). `runs-fill` treats a payload with `agent_type` but no `agent_id` as a subagent write and skips it. `token-usage` treats the same payload as a main-session write. The two checks now disagree on the shared `inSubagent` decision.
- **Possible impact (my recollection of the Claude Code hook docs; not verified in this repo, so a hypothesis per R-014):** Claude Code may also send `agent_type` in the main session of a `claude --agent <name>` run. If so, `runs-fill` never fills anything in such sessions, which contradicts the canonical sentence ("in Claude Code the `runs-fill` hook replaces…").
- **Fix:** decide this once in `lib/subagents.mjs` and use it in both checks. When `agent_type` comes without `agent_id`, treat the write as a main-session write and match the last entry whose agent equals `agent_type`. Add a payload fixture for that case.

**F-1.4 — should-fix — `kit/hooks/checks/runs-fill.mjs:45-46`; `kit/hooks/lib/model.mjs` (`scalar`)**
- **Problem:** the model id goes into the artifact header unvalidated. `scalar` trims the ends but keeps inner newlines. The log says the effort was validated for exactly this reason ("a newline … must never reach it", R-020); the model, which goes into the same header, was not.
- **Scenario:** a record whose `message.model` contains a newline injects extra header lines.
- **Fix:** validate the model with a pattern (e.g. `^[A-Za-z0-9_.:\[\]@/-]{1,128}$`). Otherwise skip the entry. Add a fixture with a newline in the model.

**F-1.5 — nit — `kit/hooks/lib/runs.mjs:35` vs `:48`**
- **Problem:** `setRunFields` counts every `- ` line under `runs:`, but `runsOf` drops blocks that have no `agent:` line. With a malformed entry before the target, the two indexes differ and the wrong entry's lines are rewritten.
- **Fix:** number entries the same way in both (skip blocks without `agent:` in `setRunFields`), and add one fixture for it.

**F-1.6 — nit, debt missing from the list — `kit/hooks/checks/runs-fill.mjs:46` and `token-usage.mjs`**
- **Problem:** every main-session artifact write now reads the whole main transcript twice: `modelFromTranscript` in `runs-fill` and `usageFromTranscript` in `token-usage`. Long sessions have large transcripts.
- **Fix:** record this in Technical debt, or read only the tail for the model.

**F-1.7 — nit, debt missing from the list — `kit/hooks/checks/token-usage.mjs:152`**
- **Problem:** `state.sessions` now gains one `<session>:<agent_id>` row per subagent and is never pruned, so `.light-kit/usage.json`, which is committed, grows each request.
- **Fix:** record it as debt, or prune subagent rows whose record no longer exists.

**F-1.8 — nit — `tests/runs-fill.test.mjs:166`**
- **Problem:** `name === 'a file that is not an artifact' ? before : before` gives the same value on both branches.
- **Fix:** compare with `before` directly.

**F-1.9 — nit — `kit/hooks/checks/artifact-header.mjs:47`**
- **Problem:** the message says the hook "fills the model and thinking" without the scope of the decided rule: only `unknown` or empty values, and only when the record and an effort exist. Plan goal (b) accepts this wording, so it is not an R-012 violation, but an agent may read it as "always filled".
- **Fix:** say "fills an `unknown` or empty model and thinking".

**F-1.10 — nit — `kit/skills/light-model-routing/SKILL.md:64`**
- **Problem:** "Tasks run on the same model and level may share an entry" (pre-existing) clashes with `runs-fill`. A shared entry gets the effort of whichever run wrote first, and a later run with a different effort triggers a mismatch message.
- **Fix:** mention it in the `runs-fill` README row, or drop the sharing allowance.

#### What passed
- **Plan decisions:** D1 to D3 and D5 to D10 are implemented as written. The shared lib (`kit/hooks/lib/subagents.mjs`) is used by `agent-skill-usage`, `runs-fill`, `token-usage` and `normalize`. Traversal and symlinked records are rejected.
- **Confirmed rules:**
  - R-012: the canonical sentence is identical in `kit/instructions/core.md:22`, `docs/usage.md:60` and `kit/hooks/README.md:17`, and pinned in `tests/kit.test.mjs:921`. The old wording is gone from `kit/` and `docs/`.
  - R-013: the orchestrator line asks agents only for what they know.
  - R-006: the README says per-subagent baselines begin at install.
  - R-009: the negative cases each have a positive control and fixtures holding the forbidden state, except the gap in F-1.1.
- **Pending rules:**
  - R-010: `runs-fill` has a single entry point, the hook, and the `off` switch is tested.
  - R-015: the full suite was run after each shared-module task, and the miss in task 4 was recorded.
- **Technical debt:** TD-1 is only partly resolved (F-1.3). The TD-2 deferral is weak (F-1.2). TD-3 is a fair deferral but should name the cross-session case once F-1.1 is fixed. F-1.6 and F-1.7 are missing from the list.

#### Fixes (light-developer)
| Finding | Severity | Status | Commit | Test (red first) |
|---|---|---|---|---|
| F-1.1 | blocker | fixed | 6333d45 | tests/runs-fill.test.mjs: main-session and subagent edits leave an untouched older unset entry and a differing value silent; an edit of the entry, a MultiEdit and a Write fill it; a new text found twice counts for none |
| F-1.2 | should-fix | fixed (closes TD-2) | dccd2a6 | tests/runs-fill.test.mjs placeholder fill; tests/hooks.test.mjs artifact-header warns on `<agent>`, `<model id or unknown>`, `<reasoning setting or unknown>` |
| F-1.3 | should-fix | fixed (closes TD-1) | 6da2048 | tests/subagents.test.mjs `writerOf`; tests/runs-fill.test.mjs `agent_type` without `agent_id`; tests/hooks.test.mjs token-usage charges the main record (regression guard, green before) |
| F-1.4 | should-fix | fixed | 4df4b4b | tests/runs-fill.test.mjs negative cases: model with a newline, model with a space |
| F-1.5 | nit | fixed | 8586ecc | tests/runs-fill.test.mjs setRunFields with a block without `agent:` before the target |
| F-1.6 | nit | deferred as TD-4 | — | — |
| F-1.7 | nit | deferred as TD-5 | — | — |
| F-1.8 | nit | fixed | 08a49b5 | test-only change |
| F-1.9 | nit | fixed | bc1c9ba | tests/hooks.test.mjs warning wording |
| F-1.10 | nit | fixed (README row) | e1e7c93 | tests/kit.test.mjs README row sentence |

- F-1.1 decision: an Edit's new text counts when it lands on the entry's lines (offsets from `runsOf`), not when the text merely contains `model: unknown`; a text found more than once (without `replace_all`) counts for none, so the body test cannot fill by coincidence. A Write wrote every entry: see TD-3.
- F-1.2 side effect: a raw template written as is now draws the artifact-header warning; the token-usage placeholder test asserts no token-usage message instead of empty output.
- F-1.3 decision: `writerOf(ctx)` in lib/subagents.mjs: `agent_id` sent means a subagent write; `agent_type` without `agent_id` is a main-session write by that agent (runs-fill takes the last entry of that agent, D4 guard kept); an invalid `agent_type` there names no entry.
- Tester note (the tester's own entry, added by an Edit, stayed `model: unknown`, `thinking: unknown`): the hooks this repository's sessions run are the user-level install `~/.light-kit/hooks/`, which holds neither `checks/runs-fill.mjs` nor `lib/subagents.mjs`; the request's code was never installed there, so no fill could happen on any path. F-1.1 does not cause or cure that. Once installed, that Edit's new text held the tester's own entry, so the fix fills it (covered by the subagent-edit control in tests/runs-fill.test.mjs). Installing the kit at user level is left to the user.
- Rules: R-009 count 5 (F-1.1), R-019 count 2 (F-1.3), R-020 count 2 (F-1.4).

## Verification (light-tester, base c6f130e)
Evidence: `AC n — type — artifact or command — commit — result`.
- AC 1 — test — tests/runs-fill.test.mjs (subagent fill, `ns:` match, other entries byte-identical), tests/subagents.test.mjs — c6f130e — pass
- AC 2 — test — tests/runs-fill.test.mjs (main fill; no fill when a meta names the agent) — c6f130e — pass
- AC 3 — test — tests/runs-fill.test.mjs (model and thinking mismatch, JSON-quoted message) — c6f130e — pass
- AC 4 — test — tests/runs-fill.test.mjs (14 negative cases after positive controls), tests/subagents.test.mjs (traversal, symlink, synthetic) — c6f130e — pass
- AC 5 — test — tests/hooks.test.mjs (subagent vs main usage, per-agent baseline) — c6f130e — pass
- AC 6 — test — tests/kit.test.mjs (canonical sentence, 7 templates, orchestrator line, no old wording), tests/hooks.test.mjs — c6f130e — pass
- AC 7 — doc — kit/hooks/README.md `runs-fill` row and token-usage notes, docs/usage.md — c6f130e — pass
- Suite — CLI — `npm test` — c6f130e — pass (424 tests, 423 pass, 0 fail, 1 skipped)
- End to end — CLI — `claude -p ... --allowedTools "Write,Agent"` in a scratch dir with the kit installed by `npm run install-kit`; the light-tester subagent wrote `specs/001-e2e/50-implementation.md` with `model: unknown`, `thinking: unknown` — c6f130e — pass: header became `model: claude-sonnet-5-5`, `thinking: medium`; matches the subagent's meta (`model` claude-sonnet-5-5) and the agent file (`effort: medium`); main session ran another model and the entry was not filled from it. The hook also warned on the missing `usage:` block of that minimal file (expected).
- Not run: namespaced plugin agent in a real session (unit-tested only).

## Verification (re-verification after fix round 1, part: re-verification, light-tester)
Evidence base c6f130e; `git log c6f130e..HEAD -- <files>` was run for each line below and reported changes (6333d45..e1e7c93) for every file set, so every line was captured again at HEAD d4cdf5a.
- AC 1 — test — `git log c6f130e..HEAD -- runs-fill.mjs lib/subagents.mjs lib/runs.mjs tests/runs-fill.test.mjs tests/subagents.test.mjs` (6 commits); `npm test` — d4cdf5a — pass
- AC 2 — test — same files, 6 commits; `npm test` — d4cdf5a — pass
- AC 3 — test — same files plus lib/model.mjs, 6 commits; `npm test` — d4cdf5a — pass
- AC 4 — test — same files, 6 commits; `npm test` — d4cdf5a — pass
- AC 5 — test — token-usage.mjs, lib, tests/hooks.test.mjs, 6 commits; `npm test` — d4cdf5a — pass
- AC 6 — test — kit templates/agents/skills, tests/kit.test.mjs, 4 commits; `npm test` — d4cdf5a — pass
- AC 7 — doc — kit/hooks/README.md, docs/usage.md, 5 commits; both files read earlier, rows updated in e1e7c93 — d4cdf5a — pass
- Suite — CLI — `npm test` — d4cdf5a — pass (435 tests, 434 pass, 0 fail, 1 skipped)
- End to end, new case (F-1.1) — CLI — kit reinstalled with `npm run install-kit -- <scratch>/e2e`; `specs/002-old/50-implementation.md` held an older `light-tester` entry with `model: unknown`, `thinking: unknown`; `claude -p` ran the light-tester subagent (meta: agentType light-tester, model claude-sonnet-5-5), which used Edit to change only the body heading — d4cdf5a — pass: the body changed, the header stayed `unknown`/`unknown`, no message. Positive control: the unit fixtures for the same entry written by the call (tests/runs-fill.test.mjs); the live fill case was not re-run in this session (last live fill: c6f130e, 001-e2e). The headless `claude -p` process hung about 16 minutes after finishing and was killed.
