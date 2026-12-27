---
step: 40-plan
runs:
  - agent: light-tech-lead
    mode: session
    part: task list
    model: claude-opus-5-6
    thinking: medium
    level: medium
usage:
  tokens: 12 input · 822,853 cache read · 29,958 cache write · 17,417 output · 870,240 total
  time: 6m 16s
---

# Plan

- [x] 1. Short session paths — level: medium — files: kit/hooks/lib/secrets.mjs, tests/hooks.test.mjs — goals: AC1 (short path passes in prompt, write, output; random segment beside a UUID is caught) — verify: node --test tests/hooks.test.mjs — commit: fix(hooks): accept shortened session paths in the secret detector
- [x] 2. Signature field — level: medium — files: kit/hooks/lib/secrets.mjs, kit/hooks/checks/warn-secret-output.mjs, tests/hooks.test.mjs — goals: AC2 (silent on a record, warns on a key in it, warns outside session folders) — verify: node --test tests/hooks.test.mjs — commit: fix(hooks): ignore record signatures when a session is read
- [x] 3. Search pattern — level: hard — files: kit/hooks/lib/shell.mjs, kit/hooks/checks/protect-sensitive-files.mjs, tests/hooks.test.mjs — goals: AC3 (patterns pass; every listed way to name a sensitive file stays blocked) — verify: node --test tests/hooks.test.mjs — commit: fix(hooks): stop reading a search pattern as a file name
- [x] 4. Login, .env and key files — level: hard — files: kit/hooks/lib/config.mjs, kit/hooks/checks/protect-sensitive-files.mjs, .light-kit/hooks.config.json, tests/hooks.test.mjs — goals: AC4, AC5 — verify: node --test tests/hooks.test.mjs — commit: fix(hooks): protect login, .env and key files inside exempt folders
- [x] 5. Docs — level: easy — files: kit/hooks/README.md, docs/safety-hooks.md, kit/skills/light-hooks-config/SKILL.md — goals: AC6; every sentence that states the exemption or the detector agrees with the code (R-012, R-026) — tdd: n/a — docs — verify: npm test — commit: docs(hooks): describe login file protection and session records

Each task = one verified, coherent commit.

## Risks
- A new way to read a sensitive file. The bypass cases are goals of task 3, and the security reviewer checks them.
- Stricter blocking inside exempt folders can surprise users; the docs and the conclusion say so.

## Test strategy
Tests first, seen failing. The "still blocked" cases pass before the change and guard it, so each is also run against a naive version that drops the first positional (R-009). Full suite before each commit (R-015).

## Parallelisable tasks
None: tasks share files.
