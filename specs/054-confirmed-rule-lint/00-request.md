---
step: 00-request
runs:
  - agent: light-orchestrator
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 16 input · 393,540 cache read · 80,466 cache write · 13,818 output · 487,840 total
  time: 4m 30s
---

# Request 054 — lint check for every confirmed rule

Date: 2026-12-02
Requested by: user (`/light-request`)

## Original request
everytime a rule is confirmed, write a lint rule to block and force agent to fix it before finish task

### References
- `.light-kit/rules.md`, `kit/skills/light-rules/SKILL.md`, `kit/templates/rules.md`
- `kit/hooks/checks/verify-on-stop.mjs` (existing stop-blocking pattern)
