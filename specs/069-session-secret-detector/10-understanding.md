---
step: 10-understanding
runs:
  - agent: light-orchestrator
    mode: session
    part: understanding, triage, routing
    model: claude-opus-5-6
    thinking: medium
    level: medium
usage:
  tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
  time: 0s
---

# Understanding

Brainstorm: reused brainstorms/2026-12-27-session-folder-secret-false-positive.md (Options 2 and 3). No file it cites changed between its `Code at:` commit and `de38d40`.

## Restatement
Reading, searching or quoting a session record must not raise a false secret alarm, and a real key in the same record must still raise one. The folders the kit exempts by name must stop exposing the files where clients keep logins, `.env` files and private keys.

## Prior requests
- 031-session-id-secret-false-positive: added `looksLikePath`, which needs one plain-word segment. **Incomplete**: a shortened session path has none. Extended here.
- 050-sensitive-allow-kit-folders: exempted four folders by name. **Narrowed here** for `.env`, key and login files; `credentials` and `secrets.*` names there stay readable.

## Assumptions
- Login files, checked in documentation on 2026-12-27: `~/.codex/auth.json` (OpenAI docs) and `~/.copilot/config.json` when no keychain exists (GitHub docs). `~/.claude/.credentials.json` on Linux and Windows is reported by third parties only; no official page was found.
- `~/.copilot/config.json` is **added** to the map's two files, on that evidence. It also holds harmless state, which an agent can no longer read.
- Signatures: in 12 local records, 747 signature values, all base64 text, up to 11,148 characters.

## Open questions (with proposed defaults)
- None blocking. Defaults taken are listed under "Still open" in `00-request.md`.

## Requirements
1. A run with `/` and a whole UUID segment is a path, unless another segment is itself random text.
2. `warn-secret-output` ignores the value of a long `signature` field when the tool call names a Claude Code session folder. Every other rule still reads the record.
3. The search pattern of `grep`, `egrep`, `fgrep`, `rg` and `git grep` is not treated as a file name. Every file argument, pattern file and redirection still is. When the options are not understood, everything is checked, as today.
4. Login files are always blocked: no folder exemption and no `sensitive.allow` entry opens them.
5. `.env`, `.env.*`, key and certificate files are blocked inside the four exempt folders; templates (`.env.example`) pass, and a project's own `sensitive.allow` still wins for these.

## Acceptance criteria
1. The short path `-Users-…/<uuid>` passes in a prompt, a write and an output; a random token next to a UUID segment is still caught.
2. Reading a session record with a long signature gives no warning; the same record with a real-looking key warns; the same signature text outside a session folder warns.
3. `rg 'secrets\.' src` passes; `rg TOKEN .env`, `rg -g .env TOKEN`, `grep -f .env x`, `grep .env -e TOKEN` and `rg <.env TOKEN` are blocked.
4. The three login files are blocked by read, write and shell, also when `sensitive.allow` holds `**/.claude/**`.
5. `.claude/worktrees/w1/.env` and `specs/001-x/server.key` are blocked; `.claude/.env.example`, `.claude/credentials` and `.copilot/secrets.json` pass.
6. The hook docs state the new behaviour, and `npm test` passes.

## In scope / Out of scope
- In: `kit/hooks`, this repository's `.light-kit/hooks.config.json` (its copies of the folder globs would cancel requirement 5), tests, docs.
- Out: grep output such as `file-token.mjs:125` and code quoted in records (still warn); Copilot and Codex record formats; Windows path separators in the detector; `auth.json` opened after `cd ~/.codex`.

## Triage
Scores: scope 1, ambiguity 0, risk 2, novelty 1, impact 1 (total 5)
Workflow: full
Why: risk is 2, because the change edits a security control used by every installed project.

## Routing
brainstorm: reused brainstorms/2026-12-27-session-folder-secret-false-positive.md
understand: medium — option chosen, bypasses to think through
clarify: skipped
discover: easy — code already read in full
design: medium — order of precedence between lists
plan: medium
implement: hard — security control
verify-and-review: hard — a mistake opens a secret file
fix: hard
rules: easy
conclude: easy

## Agent plan
understand: light-orchestrator (session)
clarify: - light-product-owner, light-business-analyst — the map settles goals, cases and defaults
discover, design: light-architect (session)
design: - light-ux-designer — no user interface
plan: light-tech-lead (session)
implement, fix: light-developer (session)
verify-and-review: light-tester (session), light-reviewer and light-security-reviewer (subagent)
rules: light-orchestrator (session)
conclude: light-tech-writer (session)
