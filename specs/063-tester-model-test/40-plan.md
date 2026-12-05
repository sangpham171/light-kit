---
step: 40-plan
runs:
  - agent: light-orchestrator
    model: claude-opus-5-5
    thinking: unknown
    level: easy
---

# Plan

### T1 — tester model test
- Files: `tests/agent-model.test.mjs`
- Goals: G1 source meta.model = sonnet; G2 generated Claude agent frontmatter has `model: sonnet`; G3 (live, opt-in) light-tester subagent without a model param runs on `claude-sonnet-*`.
- Check: `node --test tests/agent-model.test.mjs` and `LIGHT_KIT_LIVE=1 node --test tests/agent-model.test.mjs`; each assertion seen failing (R-009).
