---
step: 40-plan
runs:
  - agent: light-tech-lead
    mode: session
    part: plan
    model: claude-opus-5-6
    thinking: medium
    level: medium
usage:
  tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
  time: 0s
---

# Plan

- [x] 1. Result column — level: medium — files: kit/hooks/lib/result.mjs, kit/hooks/checks/tool-log.mjs, tests/hooks.test.mjs — goals: (a) values per client for a finished call (AC1); (b) an old log gets a second table by appending only, also when the shared log is merged into it (AC6) — verify: `node --test tests/hooks.test.mjs` — commit: `feat(tool-log): record the result of each call`
- [x] 2. Failed calls — level: medium — files: tools/build.mjs, kit/hooks/lib/result.mjs, kit/hooks/checks/tool-log.mjs, kit/hooks/run.mjs, tests/hooks.test.mjs — goals: (a) event registered for three clients (AC3); (b) failed rows with exit code only (AC2); (c) only `tool-log` acts on the event (AC3); (d) no folder created (AC5); (e) `permission_denied` adds no row — verify: same — commit: `feat(tool-log): log failed tool calls`
- [x] 3. Blocked calls — level: hard — files: kit/hooks/run.mjs, kit/hooks/checks/tool-log.mjs, tests/hooks.test.mjs — goals: (a) one row naming the check, secrets redacted (AC4); (b) still blocked when the log cannot be written (AC4); (c) no row for a check in `warn` mode, nor with `tool-log` off; (d) no folder created (AC5) — verify: same — commit: `feat(tool-log): log calls blocked by a safety hook`
- [ ] 4. Docs — level: easy — files: kit/hooks/README.md, docs/safety-hooks.md — goals: values, meaning of `ok`, calls that leave no row, per-client differences (AC7) — tdd: n/a — docs — verify: `npm test` — commit: `docs(hooks): describe results in the tool log`

Each task = one verified, coherent commit.

## Decisions
- The runner tells `tool-log` which checks blocked, after the answer is written: the verdict is not derived twice (R-019), and a logging error cannot undo a block.
- Old logs get a second table instead of an edited header (map question 6): editing would rewrite the file and could lose a row written at the same moment.

## Risks
- A mistake in `run.mjs` could let a blocked call through: task 3 goal (b).

## Test strategy
Tests run the installed hook as a client does. After the tasks, repeat the spike with the real client.

## Parallelisable tasks
None: all edit `tool-log.mjs`.
