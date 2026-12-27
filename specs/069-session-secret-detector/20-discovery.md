---
step: 20-discovery
runs:
  - agent: light-architect
    mode: session
    part: code and risk survey
    model: claude-opus-5-6
    thinking: medium
    level: easy
usage:
  tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
  time: 0s
---

# Discovery

Reused: brainstorms/2026-12-27-session-folder-secret-false-positive.md (Questions 3, 5, 7, 8, 10; Options 2, 3), verified against de38d40.

## Prior requests
See `10-understanding.md`.

## Relevant code
- `kit/hooks/lib/secrets.mjs`: `looksLikePath`, used only by the `long random token` rule of `findSecrets`.
- `kit/hooks/checks/warn-secret-output.mjs`: passes the whole output to `findSecrets`; has `ctx.files` and `ctx.command` to know what was read.
- `kit/hooks/checks/protect-sensitive-files.mjs`: `isSensitive` = in `sensitiveFiles` and not in `sensitiveAllow`; the shell branch tests every word that does not start with `-`.
- `kit/hooks/lib/config.mjs`: built-in lists; project lists are appended, so an allow entry always wins.
- `kit/hooks/lib/shell.mjs`: `segments` splits on `|` even inside quotes; shared with the dangerous-command guard.

## Constraints
- `segments` must not become quote-aware: `bash -c "cat .env; ls"` is caught today only because it is split.
- This repository's config repeats the four folder globs in `sensitive.allow`.

## Reuse candidates
`matchesAny`, `segments`, `words`; no new dependency.

## Unknowns / risks
- Skipping the wrong word as "the pattern" would open a file that is blocked today: `-g .env`, `-f .env`, `-e` after a file, a redirection first.
- Existing gaps, not changed: `--include=.env`, `cat .cred*`, the Grep tool's `glob` field.
