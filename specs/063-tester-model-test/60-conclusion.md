---
step: 60-conclusion
runs:
  - agent: light-orchestrator
    part: conclusion written by the orchestrator in place of light-tech-writer
    model: claude-opus-5-5
    thinking: unknown
    level: easy
---

# Conclusion — 063 tester model test

- Added `tests/agent-model.test.mjs`: source → generated agent → live Claude Code run (opt-in `LIGHT_KIT_LIVE=1`).
- Result: **light-tester does not run on Sonnet today.** The source has no `model:`, and the build would drop it anyway.
- The Claude Code mechanism works: an agent file with `model: sonnet` runs on `claude-sonnet-5-5` (verified live).
- Open: `npm test` is red on two tests until the source keeps `model: sonnet` and the build emits it for Claude (needs a decision on `tests/models.test.mjs:25`).
