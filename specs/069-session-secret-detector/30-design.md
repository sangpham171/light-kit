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
  tokens: 42 input · 3,786,334 cache read · 57,822 cache write · 26,711 output · 3,870,909 total
  time: 20m 44s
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
*Changed in review: the first version parsed words after their quotes were removed, which opened files.* New `fileArguments(command)` in `lib/search.mjs` reads the raw command with its quotes and returns, per segment, the words to test. It drops only the pattern (the first positional, or the values of `-e`), and only when every word is plain and every option is understood.
- `-f`, `--file`, `--regexp=…` or an unknown option → nothing dropped, as before.
- A comment, substitution, here-document, brace, line continuation or redirection to a file → nothing dropped.
- A segment that starts, or goes on, behind a quoted or escaped separator → nothing dropped, unless the pattern itself is what was cut.
- Known flag-only options, `--name=value` and numeric `-A/-B/-C/-m` are understood; their numbers are not the pattern.
- Why fail to "check everything": a missed option costs a false block, never an open file.

## Detector
- `looksLikePath` also accepts a whole UUID segment when every other segment holds only words and short numbers.
- `withoutSignatures(text)` blanks `"signature":"…"` values of 100 or more base64 characters, escaped quotes included. Used by `warn-secret-output` only, when a file or the command names `.claude/projects`; the working folder alone does not count.

## Failure modes
A signature cut short by the reading command, and a pattern with a space after a quoted `|`, can still alarm. Both fail on the safe side.
