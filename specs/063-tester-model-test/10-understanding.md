---
step: 10-understanding
runs:
  - agent: light-orchestrator
    model: claude-opus-5-5
    thinking: unknown
    level: easy
usage:
  tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
  time: 0s
---

# Understanding

## Triage
Scores: scope 0 · uncertainty 1 · risk 0 → workflow `direct`.

## Routing
- all steps: easy — one test file, no product code.

## What "works" means
1. The kit source asks for `model: sonnet` on light-tester.
2. The generated Claude Code agent `.claude/agents/light-tester.md` carries `model: sonnet` in its frontmatter.
3. Live: in a fresh `claude -p` session on an install, light-tester called with no model runs on a Sonnet model (subagent `*.meta.json` `model`).

## Decisions
- Live check is opt-in (`LIGHT_KIT_LIVE=1`): it needs the `claude` CLI, a login and spends tokens; `npm test` must stay offline.
- Build (`tools/build.mjs:128`) is not changed: the request is the test; whether to emit `model:` is the brainstorm's open option A/C.
