---
step: brainstorm
runs:
  - agent: light-brainstormer
    mode: subagent
    part: round 1
    model: claude-opus-5-6
    thinking: high
    level: unknown
usage:
  - step: round-1
    tokens: 22 input · 721,304 cache read · 118,662 cache write · 21,522 output · 861,510 total
    time: 4m 46s
  - step: total
    tokens: 22 input · 721,304 cache read · 118,662 cache write · 21,522 output · 861,510 total
    time: 4m 46s
---

# Brainstorm — Failed or successful result of each call in tool-log.md

Date: 2026-12-27
Status: exploring

## Original idea
> in tool-log.md, i want to add failed/success info in tool call

## Round 1 — 2026-12-27
Code at: 2b4c32612d84d00b227a31151abcf92621b9550a
Depth: full
Request: none

### Framing
- Job: read a request's log and see which calls worked and which failed.
- Affected people: whoever reviews a request; agents that learn from failures (`light-rules`); every project with the kit installed; git history, since the log is committed.
- Success: every failed call has a row that says `failed`; a call that worked says `ok`; a client that does not report a result says `unknown`; no output or error text is stored.
- Constraints: no dependency; silent, never blocks; tool output never stored (`kit/hooks/checks/tool-log.mjs:8-14`).
- Assumptions in the wording:

| Assumption | Verdict |
|---|---|
| Failed calls are already in the log and only lack a label | **False in Claude Code.** See below |
| A call has two outcomes | False. Also blocked by a hook, refused by the user, interrupted |
| "Success" means the work succeeded | False. The tool can succeed while the tests it ran failed |
| Every client reports a result | Unknown for Cursor, Codex and Copilot |

**Main finding: failed calls do not reach the log.** The kit registers only `PostToolUse` (`tools/build.mjs:234`). Claude Code has a separate `PostToolUseFailure` event (its settings schema lists it), which the kit does not register. Local session records were compared with the 44 logs (9,056 rows): 167 failed calls happened while logging was working, 110 of them shell commands with a non-zero exit code. No row could be tied to any of them; the few that looked similar match a successful call or a different command. So a new column alone would say `ok` on every Claude Code row.

### Questions and answers
Count: 15 (setting 10-20 from profile)

| # | Question | Current behavior | Expected change | Security |
|---|---|---|---|---|
| 1 | Do failed calls get a row? | No in Claude Code (evidence above) | Register `PostToolUseFailure`; each failed call adds a row | ok |
| 2 | Can the failure event reuse `--event post-tool`? | Ten checks run on `post-tool`, including `token-usage`, `runs-fill`, `agent-skill-usage`, `commit-checkpoint` | No: a separate kit event `post-tool-failure`, used only by `tool-log` | ok |
| 3 | What does a row show? | Time, client, tool, kind, target (`tool-log.mjs:116`) | Add `Result`: `ok`, `failed`, `interrupted`, `unknown` | ok |
| 4 | Should it show why a call failed? | Nothing stored | Only the exit code when present: `failed (exit 1)` | rejected: storing the error message — it is tool output, can hold secrets or personal data, and is committed on stop; safe alternative: exit code only |
| 5 | Where does the column go? | Five columns, `Target` last | Last, after `Target`: older rows stay valid and show a blank cell | ok |
| 6 | What about the 44 existing logs? | Old five-column header; the header is written only when the file is created (`tool-log.mjs:52-58`) | When a log with the old header gets its next row, or is moved or merged, update its two table header lines; leave old rows as they are | ok |
| 7 | Can old rows be given a result? | Not stored in the row | no change: blank means "not recorded" | ok |
| 8 | What if a write into a new `specs/<NNN-slug>/` fails? | Not seen today. The row's path would select that folder, and `mkdirSync` (`tool-log.mjs:54,64`) would create it and move the shared log there | On a failure, never create a request folder or move the log; use the active request or the shared log | ok |
| 9 | Calls blocked by a kit hook? | No row found; the block happens before the tool runs (`run.mjs:36`) | no change in the first version; see Option 3 | ok |
| 10 | Calls the user or the client refuses? | No row found. Whether any event fires is unknown | no change; list as a known limit | ok |
| 11 | Tests failed but the command ended normally, e.g. `npm test \| grep`? | Logged as a normal row. Session records hold a `hiddenRunFailure: "tests"` field on 110 results; its presence in the hook input is unknown | The log's header says `ok` means the tool reported success. Add `ok (tests failed)` only if the spike finds the field | ok |
| 12 | `grep` with no match, `diff` with differences? | Claude Code can record these as success ("No matches found", "Files differ") | `ok`: follow the client's verdict, do not reinterpret | ok |
| 13 | Other clients? | `normalize.mjs:70` reads the output but no result field. A code comment in another installed tool says Codex has no failure event; Cursor and Copilot unknown | `unknown` unless a verified field says otherwise; never assume `ok` | ok |
| 14 | Does anything read the log by column? | No reader found in `kit/` or `tools/`; tests match the header and rows (`tests/hooks.test.mjs:402-412`) | Update those tests and the event list test (`tests/hooks.test.mjs:612`) | ok |
| 15 | How do installed projects get it? | The installer writes the hook registration; this machine runs the copy in `~/.light-kit` | Re-run the installer; say so in the conclusion | ok |

### Directions
| Direction | What it surfaced | Options |
|---|---|---|
| Actors | Reviewers want failures at a glance; agents could use repeated failures as rule evidence | 2 |
| Journey and lifecycle | A failed call can come before any request folder; a log can be half old, half new format | 2 |
| Alternatives | Session records already hold the failures, but are local, large and Claude-only; `audit-log` is off by default and has no result either | 4 |
| Solution shape | Column on existing rows, new event, or rebuild from the session record on stop | 1, 2, 4 |
| Scale and cost | About 2% more rows on the measured history, and one short hook run per failed call | 2 |
| Failure and misuse | `ok` on every row would be false comfort; error text could leak; a failed write could create a request folder | 2 |
| Second-order effects | `warn-secret-output` listens to the same event, so a secret printed by a failing command gives no warning today | separate request |
| Precedent | `specs/028`, `030`, `038` kept the log silent and output-free | 2 |

### Cases the user did not mention
| Case | Impact × uncertainty | Proposed default |
|---|---|---|
| Client gives no result | High × high | `unknown` |
| Failed calls are missing, not unlabeled | High × low | Register the failure event |
| Error text contains a secret | High × low | Never store it |
| Command still running in the background | Medium × high | `ok` means it started; check in the spike |
| Tests fail behind a pipe | Medium × medium | State the meaning of `ok`; mark it only if the field is available |
| Blocked or refused call | Medium × medium | Not logged in the first version; documented |
| Failed write to a new request folder | Medium × low | Do not create or move anything |
| Old Claude Code version without the event | Low × high | Check that an unknown event name in settings is harmless |
| Mixed old and new rows | Low × low | Last column, blank for old rows |

Coverage: permissions, migration, failure recovery and observability are relevant (above). Concurrency is unchanged: one appended line per call. Accessibility: use words, not colors or symbols. Offline, deletion, empty state and localization are not relevant. Stopped when the precedent pass added no new case.

### Options
#### Option 1 — Add the column only
- Makes easy: smallest change.
- Makes hard: seeing failures; in Claude Code every row would say `ok`.
- Cost and risk: very small, but misleading.
- Reversible: yes.
- Evidence needed: none.
- Recommendation: no, it does not do the job.

#### Option 2 — Add the column and log failed calls
- Makes easy: a true ok/failed trail, with the exit code when there is one.
- Makes hard: little; one new event across build, runner, response names, tests and docs.
- Cost and risk: small. The risk is running other checks on failures; the separate event avoids it.
- Reversible: yes, reinstall without the event; old rows stay readable.
- Evidence needed: the failure event's real input (spike).
- Recommendation: do this. Version bump: `minor`.

#### Option 3 — Option 2 plus blocked calls
- Makes easy: seeing what the safety hooks refused.
- Makes hard: `tool-log` must learn the verdict of the other checks, which `run.mjs` does not share today.
- Cost and risk: medium. Refusals by the user or the client would still be missing.
- Reversible: yes.
- Evidence needed: whether a blocked call also fires the failure event, which would duplicate rows.
- Recommendation: later, if Option 2 shows the need.

#### Option 4 — Fill results from the session record on stop
- Makes easy: every outcome, including blocked, refused and hidden test failures.
- Makes hard: matching rows to calls (rows have no call id), and other clients.
- Cost and risk: high; rewrites a log that is append-only and depends on an internal format.
- Reversible: yes.
- Evidence needed: a call id in each row.
- Recommendation: no.

### Assumptions
| Assumption | Verify by |
|---|---|
| `PostToolUseFailure` fires for a non-zero exit, a failed edit and a missing file | Spike: a temporary hook that saves its input for one of each |
| Its input has `error` starting with `Exit code N` | Same spike. Session records show that text; an installed official plugin reads `error` from this event |
| It marks an interrupted call | Same spike; otherwise use `failed` |
| It does not fire for a call blocked by a hook | Same spike with one blocked command |
| `hiddenRunFailure` means failed tests behind a normal exit | Inferred from its name; check one record and the hook input |
| An unknown event name does not break older Claude Code settings | Release notes, or a test with an older version |
| Cursor and Copilot report results in some field or event | Their hook documentation, then one captured input each |

### Open questions
| Question | Proposed default |
|---|---|
| Is `failed (exit N)` enough, without the error message? | Yes; the message is never stored |
| Should calls blocked by a safety hook also be logged? | Not in the first version |
| Should the change wait until other clients' results can be read? | No; ship with `unknown` for them |

### Next step
Open a request for Option 2. Its first task is the spike: capture the failure event's input for a failed command, a failed edit, a missing file, an interrupted command and a blocked command. It settles four assumptions before any code is written.
