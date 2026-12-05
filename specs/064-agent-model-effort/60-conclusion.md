---
step: conclude
runs:
  - agent: light-tech-writer
    part: conclusion
    model: sonnet
    thinking: unknown
    level: easy
usage:
  - step: 00-request
    tokens: 64 input · 1,945,015 cache read · 104,946 cache write · 31,947 output · 2,081,972 total
    time: 28m 1s
  - step: 10-understanding
    tokens: 2 input · 119,492 cache read · 3,449 cache write · 2,148 output · 125,091 total
    time: 19s
  - step: 20-discovery
    tokens: 4 input · 248,352 cache read · 4,230 cache write · 1,008 output · 253,594 total
    time: 1m 21s
  - step: 40-plan
    tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
    time: 56s
  - step: 50-implementation
    tokens: 34 input · 2,476,812 cache read · 34,951 cache write · 9,584 output · 2,521,381 total
    time: 27m 16s
  - step: 60-conclusion
    tokens: 10 input · 820,111 cache read · 6,368 cache write · 1,564 output · 828,053 total
    time: 1m 14s
  - step: total
    tokens: 114 input · 5,609,782 cache read · 153,944 cache write · 46,251 output · 5,810,091 total
    time: 59m 9s
---

# Conclusion

## Summary
Agents can now carry their own model and effort. The Claude Code agent files the kit installs get `model:` and `effort:` lines from a per-agent map in `models.json` (`claude.agents`). A fresh install ships defaults (reviewer opus/high, tester sonnet/medium, orchestrator none). A user-level `~/.light-kit/models.json` can set the same map. Other clients (Copilot, Cursor, Codex) are unchanged. Invalid values are rejected, listed in the install output, and never written.

**Note for users of an existing install:** your project's `models.json` is never overwritten, so nothing changes until you opt in. Copy the `claude` section from `kit/templates/models.json` (or `~/.light-kit/templates/models.json`) into your `models.json`, reinstall, and start a new session.

## What changed
Range: `7f8a613..af4434a` on `feat/064-agent-model-effort` (commits from 50-implementation.md; `git log` could not be run in this session)
- 79a98e7 build writes quoted model and effort into Claude agents (`tools/build.mjs`)
- 43bf8e9 install merges the project and user `models.json` layers (`tools/install.mjs`)
- a24babd seed ships per-agent defaults (`kit/templates/models.json`); updates never add the map
- 09601be routing docs and skill: effort per tier, agent keeps its model (`docs/model-routing.md`, `docs/usage.md`, `light-model-routing`, orchestrator, `light-init`, `light-tdd`)
- a53b498 debt: report invalid or unknown agent entries; tests isolated from the real home
- ebf32e6, 6ffe15f, bdc14c4, 09f78b0 review round 1 fixes (unsafe keys skipped, agent names quoted in output, model comparison rules, user map governs a fresh project)
- b1458ee, af4434a re-verification and records

Docs check: `docs/model-routing.md`, `docs/usage.md` and `docs/installation.md` already cover the change; no further update needed.

## Verification evidence
Full suite: 366 pass, 0 fail, 1 skip (live test, not run) at b1458ee.

| AC | Evidence type | Artifact or command | Commit | Result |
|---|---|---|---|---|
| AC1 fresh install writes seeded model/effort | CLI | [ac1](evidence/ac1-fresh-install-cli.txt) | b1458ee | pass |
| AC2 injection and invalid values rejected | CLI (failure case) | [ac2](evidence/ac2-injection-cli.txt) | b1458ee | pass |
| AC3 string-tier models.json unchanged | CLI | [ac3](evidence/ac3-string-tiers-cli.txt) | b1458ee | pass |
| AC4 empty agents map unchanged | CLI | [ac4](evidence/ac4-empty-agents-cli.txt) | b1458ee | pass |
| AC5 test suite | `npm test` | 366 pass / 0 fail / 1 skip | b1458ee | pass |
| Req 2 / F-1.1 user file governs a fresh project | CLI | [f1-1](evidence/f1-1-user-agents-cli.txt) | b1458ee | pass |
| Live honouring of `model`/`effort` by Claude Code | live | not captured — live test excluded by the task; substitute: generated frontmatter above | — | not captured |

## Review outcome
- light-reviewer: changes requested; all findings fixed in round 1 (F-1.1 to F-1.6).
- light-security-reviewer: approve; nits F-4.1 and F-4.2 fixed.
- Rules: R-012 and R-013 counts raised; new pending R-020, R-021.
- R-001: request 063's test premise (agent source model) was replaced by a build-level check (G1.6).

## Deferred technical debt and open findings
- TD-5 other test files call `install()` without `home`, so they read the real `~/.light-kit/models.json`. Deferred: broad mechanical change across files this request does not own. No test is affected today (suite passes with a hostile home). Follow-up: a shared temp-home test helper.
- TD-6 a per-call `effort` over an agent file's `effort` is unverified (the skill and docs say so). Deferred: task 5, the live check, spends tokens and needs the user's go-ahead; it is unticked in `40-plan.md`.
- Live honouring of quoted `model`/`effort` by Claude Code: not captured — live test excluded by the task.

## Follow-ups
- Run task 5 (live per-call-effort-over-file check) once the user agrees.
- Add the shared temp-home test helper (TD-5).
