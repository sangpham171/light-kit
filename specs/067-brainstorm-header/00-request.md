---
step: request
runs:
  - agent: light-orchestrator
    model: claude-opus-5-5
    thinking: medium
    level: easy
usage:
  tokens: 24 input · 394,480 cache read · 108,118 cache write · 16,630 output · 519,252 total
  time: 16m 29s
---

# Request

## User's words
"add header to brainstorm.md like others file in templates: step, runs, usage. update scripts, hooks ... to make it effective to brainstorm file"

## Established
- Template: `kit/templates/brainstorm.md` gains the same front-matter header as the request templates (`step:`, `runs:`, `usage:`).
- The hooks and scripts that read or fill those headers (`artifact-header`, `runs-fill`, `token-usage`, reports) must also act on brainstorm maps in `brainstorms/`.

## Constraints
- Project profile: dependency-free, Node built-in tests, TDD on, preserve shared hook behaviour.
- `brainstorms/` belongs to the user; the installer never manages it.

### References
- Brainstorm: brainstorms/2026-12-06-brainstorm-header.md
