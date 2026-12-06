---
step: request
runs:
  - agent: light-orchestrator
    model: claude-opus-5-5
    thinking: medium
    level: easy
usage:
  tokens: 12 input · 235,217 cache read · 62,365 cache write · 6,074 output · 303,668 total
  time: 14m 45s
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
