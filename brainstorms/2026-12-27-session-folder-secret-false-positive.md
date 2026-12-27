---
step: brainstorm
runs:
  - agent: light-brainstormer
    mode: subagent
    part: round 1
    model: claude-opus-5-6
    thinking: medium
    level: unknown
usage:
  - step: round-1
    tokens: 22 input · 639,793 cache read · 112,722 cache write · 16,025 output · 768,562 total
    time: 2m 44s
  - step: total
    tokens: 22 input · 639,793 cache read · 112,722 cache write · 16,025 output · 768,562 total
    time: 2m 44s
---

# Brainstorm — Secret hooks and the AI clients' own folders

Date: 2026-12-27
Status: exploring

## Original idea
> it seems hooks secrets block .claude folder when reading session, because session id path is considered like a secret. I think it is safe to add standard folder like .claude, .copilot ... to ignore/allow folders

## Round 1 — 2026-12-27
Code at: 83cecc9a23661ca56f1e954ec8697022db17517a
Depth: full
Request: none

### Framing
- Job: let an agent read past session records without the secret hooks getting in the way, while real secrets stay protected.
- Affected people: anyone using light-kit who analyses sessions; every installed project, since the lists are built in; the owner of any secret stored in those folders.
- Success: reading or citing a session path gives no block and no false warning; a real key in the same record is still reported; the clients' login files are not readable.
- Constraints: no new dependency; real secret detection must not weaken (`specs/031`, `specs/050`).
- Assumptions in the wording:

| Assumption | Verdict |
|---|---|
| `.claude` and `.copilot` are not exempt yet | False. `specs/050` added them to the file-name check (`kit/hooks/lib/config.mjs:34`), and the installed copy in `~/.light-kit` has them |
| The hook blocks the read | Not found. In local records from 2026-12-06 on, reads of `~/.claude/projects` files gave warnings, not blocks. The exact message the user saw is unknown |
| The session id in the path is the cause | Partly true. Full paths pass since `specs/031`; a shortened path (project folder + session id) still matches |
| These folders hold no secrets | False. Transcripts keep whatever was pasted or printed, and clients can keep login files there |

What was observed on 2026-12-27 when reading session records: many `warn-secret-output` warnings. Causes: the record's `"signature":"CAQS…"` field (44 occurrences in one session file), code quoted in the record (`accessToken = req.…`), and grep output such as `token-usage.mjs:125`.

### Questions and answers
Count: 12 (setting 10-20 from profile)

| # | Question | Current behavior | Expected change | Security |
|---|---|---|---|---|
| 1 | Does the file-name check block a session file? | No. `<uuid>.jsonl` matches no `sensitiveFiles` pattern, and `.claude`/`.copilot` are exempt (`config.mjs:33-34`) | no change | ok |
| 2 | Would adding more folders to the allow list stop the messages? | No. `sensitiveAllow` is used only by `protect-sensitive-files`; the three content checks never look at the path | Fix the detector, not the list | ok |
| 3 | Which session paths still match the detector? | `-Users-…-light-kit/<uuid>` and `claude-501/-Users-…/<uuid>` match "long random token": no segment is a plain word (`secrets.mjs`, `looksLikePath`). Full `/Users/…`, `~/.copilot/session-state/…` and `~/.codex/sessions/…` paths pass | Treat a run containing `/` and a UUID segment as a path | ok — a UUID next to a slash is an identifier; bare random strings still match |
| 4 | Can that residual case block, not only warn? | Yes: the same detector runs in block mode on prompts and file writes, so pasting or writing the short path is refused | Covered by 3 | ok |
| 5 | Why does nearly every transcript read warn? | The `signature` field is long random text | Skip that field's value, only in `warn-secret-output` and only when the file read is a client session record | ok — every other rule still runs on the record |
| 6 | Should content checks skip everything under these folders? | They scan all output, prompts and writes | no change to scanning; use 3 and 5 | rejected: folder-wide skip — a real key in a transcript would be repeated or committed without warning; safe alternative: 3 and 5 |
| 7 | Are client login files protected today? | No. `.claude/.credentials.json` matches no pattern (`credentials.*` needs no leading dot) and is exempt anyway; `.codex/auth.json` matches no pattern | Block both by name, and let that block win over the folder exemption | ok — tightens protection |
| 8 | Is `.env` inside `.claude` readable? | Yes, at any depth, including a worktree such as `.claude/worktrees/w1/.env`, because the exemption matches the whole path | Keep `.env*` and key files blocked inside exempt folders | ok — tightens; narrows `specs/050`, so the user decides |
| 9 | Should `.codex`, `.cursor`, `.agents` join the allow list? | Not exempt; no block on them was found | no change | rejected: blanket exemption — would open files named `credentials` there; safe alternative: a project adds a narrow glob in `sensitive.allow` |
| 10 | Can searching sessions be blocked for another reason? | Yes. Every shell word is treated as a file name, so a search text like `secrets\.`, `credentials.` or `process\.env` is refused; seen up to 2026-12-20 | Do not treat the search pattern of `grep`/`rg` as a file; keep checking its file arguments | ok — only the pattern argument is skipped |
| 11 | Does the exemption let an agent edit client settings? | No. `protectedPaths` still covers `.claude/settings.json` and `settings.local.json` | no change | ok |
| 12 | How do users get a fix? | Built-in lists arrive with `node tools/install.mjs ~` | Say so in the conclusion of the request | ok |

### Directions
| Direction | What it surfaced | Options |
|---|---|---|
| Actors | Agents analysing sessions; kit hooks read records directly and are unaffected; an injected instruction could ask an agent to read a login file | 2, 3 |
| Journey and lifecycle | List folder, open record, search it, quote the path in a document: each step meets a different check | 2 |
| Alternatives | Turn the warning off per project (`hooks.warn-secret-output: off`): loses all output warnings. Use a script that prints counts only: works today | 4 |
| Solution shape | Path exemption, content rule, or field rule; the content rule fixes all three checks at once | 1, 2 |
| Scale and cost | One record can raise several warnings; reading 27 records passed the client's 50-message limit, so a real warning can be dropped | 2 |
| Failure and misuse | Too many false warnings teach people to ignore them; a folder exemption hides a real leak | 2, 3 |
| Second-order effects | A wider allow list applies to every installed project and is hard to notice | 3 |
| Precedent | `specs/031` rejected allowing each client's session path and fixed the rule instead; `specs/050` exempted folders by name only and left content checks unchanged | 2 |

### Cases the user did not mention
| Case | Impact × uncertainty | Proposed default |
|---|---|---|
| Login files in client folders are readable | High × medium | Block by name, above any exemption |
| Real secret pasted in an old session | High × medium | Keep content warnings on records |
| `.env` in a worktree under `.claude` | High × low | Keep blocked |
| Search pattern mistaken for a file | Medium × low | Skip the pattern argument only |
| Short session path in a prompt or document | Medium × low | UUID segment means path |
| Copilot and Codex record formats | Low × high | Add a field rule only after seeing a real false warning |
| Windows paths with `\` | Low × high | Add a test before claiming support |

Coverage: permissions, abuse, migration and observability are relevant (above). Empty state, first run, concurrency, offline, deletion, failure recovery, accessibility and localization are not relevant: the checks are stateless text rules. Stopped when the precedent pass added no new case.

### Options
#### Option 1 — Exempt the folders from every secret check (the idea as stated)
- Makes easy: silence on everything under `.claude`, `.copilot`.
- Makes hard: noticing a real secret in a transcript or a committed `.claude` file.
- Cost and risk: small change, high exposure.
- Reversible: yes, but a leaked secret is not.
- Evidence needed: none.
- Recommendation: rejected, it causes a leak. The file-name half already exists.

#### Option 2 — Make the detector understand session records
- Makes easy: reading, searching and quoting sessions (questions 3, 5, 10).
- Makes hard: little; three narrow rules with tests in both directions.
- Cost and risk: small; code quoted in records (`accessToken = req.…`) can still warn.
- Reversible: yes.
- Evidence needed: the exact message the user saw.
- Recommendation: do this.

#### Option 3 — Protect login files inside the exempt folders
- Makes easy: keeping the `.claude`/`.copilot` exemption safe.
- Makes hard: an agent can no longer open `.env` or key files there. The `specs/050` tests cover `credentials` and `secrets.json`, which stay exempt.
- Cost and risk: small.
- Reversible: yes.
- Evidence needed: which login files each client writes, per system.
- Recommendation: do it with option 2; at least the two named files.

#### Option 4 — Change nothing
- Makes easy: no work.
- Makes hard: warnings stay noisy and the login-file gap stays open.
- Cost and risk: a real warning gets ignored.
- Reversible: yes.
- Evidence needed: none.
- Recommendation: no.

Trade-off: option 1 is quietest but blind; options 2 and 3 leave some warnings and keep protection.

### Assumptions
| Assumption | Verify by |
|---|---|
| The user saw a warning, or a block on a short path or a search word | Ask for the message; its `[hook-name]` tells which |
| The `signature` field never carries a credential | Check the client's record format; limit the skip to session records |
| `.credentials.json` and `.codex/auth.json` are where clients keep logins | Client documentation; whether they exist here was not checked |
| The matches in question 3 are exact | Computed by re-running the rule's logic, not the hook; reproduce with a failing test first |

### Open questions
| Question | Proposed default |
|---|---|
| Which message did you see (the text after `[...]`)? | Assume the `warn-secret-output` warning and the short-path match; fix both |
| Should `.env` and key files be blocked again inside `.claude`, `.copilot`, `.light-kit` and `specs`, which narrows `specs/050`? | Yes |

### Next step
Open one request for options 2 and 3 with `light-request`, starting from failing tests for the short session path, the `signature` field, the search pattern and the two login files. The causes are known, so no spike is needed.
