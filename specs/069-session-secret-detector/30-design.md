---
step: 30-design
runs:
  - agent: light-architect
    mode: session
    part: precedence and parsing decisions
    model: claude-opus-5-6
    thinking: medium
    level: medium
usage:
  tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
  time: 0s
---

# Design

## File-name check: order of precedence
1. In `loginFiles` → blocked, always.
2. Not in `sensitiveFiles` → passes.
3. In `sensitiveAllow` (templates, the detector source, the project's own entries) → passes.
4. In a kit or client folder (`kitFolders`) → passes, unless the name is in `keyFiles` (`.env`, `.env.*`, keys, certificates).
5. Otherwise blocked.

| Choice | Why | Rejected |
|---|---|---|
| Folders move out of `sensitiveAllow` into `kitFolders` | Lets step 4 restrict only the built-in exemption | Making every folder-wide allow entry weaker: breaks projects that allow a fixtures folder |
| Login files beat the project's own allow | Projects may have copied `**/.claude/**`, as this one did | Letting allow win: the protection would be silently absent |

## Search pattern
New `fileWords(words)` in `lib/shell.mjs` returns the words to test. It drops one word at most, the first positional, and only when every option before and after it is understood.
- Any `-e`, `-f`, `--regexp`, `--file` or unknown option → nothing dropped, as today.
- Known flag-only options, `--name=value` and numeric `-A/-B/-C/-m` are understood; their numbers are not the pattern.
- A redirection and its target are never the pattern.
- Why fail to "check everything": a missed option costs a false block, never an open file.

## Detector
- `looksLikePath` also accepts a whole UUID segment when no other segment holds a random chunk (16 or more characters between dashes, mixing upper case, lower case and digits).
- `withoutSignatures(text)` blanks `"signature":"…"` values of 100 or more base64 characters, escaped quotes included. Used by `warn-secret-output` only, when a file or the command names `.claude/projects`.

## Failure modes
A signature cut short by the reading command, and a pattern with a space after a quoted `|`, can still alarm. Both fail on the safe side.
