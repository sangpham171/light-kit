---
step: 60-conclusion
runs:
  - agent: light-tech-writer
    mode: session
    part: conclusion
    model: claude-opus-5-6
    thinking: medium
    level: easy
usage:
  - step: 00-request
    tokens: 20 input · 847,999 cache read · 203,409 cache write · 22,587 output · 1,074,015 total
    time: 15m 18s
  - step: 10-understanding
    tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
    time: 0s
  - step: 20-discovery
    tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
    time: 0s
  - step: 40-plan
    tokens: 8 input · 1,081,250 cache read · 19,504 cache write · 8,691 output · 1,109,453 total
    time: 3m 9s
  - step: 50-implementation
    tokens: 24 input · 3,063,836 cache read · 63,672 cache write · 29,330 output · 3,156,862 total
    time: 10m 31s
  - step: 60-conclusion
    tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
    time: 1s
  - step: total
    tokens: 52 input · 4,993,085 cache read · 286,585 cache write · 60,608 output · 5,340,330 total
    time: 29m 1s
---

# Conclusion

## Summary
- **Honest records:** each document entry now says `mode: session` or `mode: subagent`. The usage table counts only observed runs as agent runs; roles done in the session, and credits no call confirms, have their own columns.
- **Workflows match practice:** every step states its mode. Working roles and routine testing run in the main session; both reviewers, the brainstormer and the tester of `tdd: independent` tasks stay subagents. A working step still becomes a subagent for broad unread context, parallel isolated tasks or a stronger model.
- All agent files are kept.

## What changed
Range: `311ddea..8605f23` on `feat/068-session-or-subagent`

| Commit | Change |
|---|---|
| 577164e | Usage counts split |
| 2fa8142 | `mode:` in headers, filled and checked by `runs-fill`; rule 12 and docs |
| 1d9df91 | A mode on every workflow step, enforced by lint |
| ff59497 | The mode rule and its exceptions in the orchestrator, skills, core rules and docs |
| 8605f23 | Review fixes |

## Verification evidence
| AC | Evidence type | Artifact or command | Commit | Result |
|---|---|---|---|---|
| 1 Counts split | test + probe | tests/agent-skill-usage.test.mjs; fresh install | 8605f23 | pass |
| 2 Mode filled, false claim reported | test + probe | tests/runs-fill.test.mjs; fresh install | 8605f23 | pass (needs a record with a model and an effort, see TD-3) |
| 3 Note on older counts | test | tests/agent-skill-usage.test.mjs | 8605f23 | pass |
| 4 Lint wants modes | test | tests/kit.test.mjs | 8605f23 | pass |
| 5 Same wording everywhere | test | tests/kit.test.mjs | 8605f23 | pass |
| 6 Full suite | command | `npm test`: 464 pass, 0 fail, 1 skipped | 8605f23 | pass |

## Deferred technical debt and open findings
- TD-1: the design, verify-and-review and conclude steps name no skill; their know-how is read from the role's agent file. It moves into skills when those files are removed.
- TD-2: runs and entries match by agent name, so one run can confirm another entry of the same agent.
- TD-3 (F-1.6): `mode:` is filled only when the record also gives a model and an effort.
- Not tested in a real request yet: whether the session reads the role file and the skill a step names.
- Older counts keep the header credits; the table says until when.
- Earlier debt (R-001): 065 TD-2 resolved; 053 TD-1 narrowed to TD-2; the others are untouched.

## Follow-ups
- Reinstall the kit and start a new session; until then the installed hook keeps the old counting.
- Compare the cost of session and subagent steps over a few requests, then decide on removing the agent files (major version).
- Separate defect: subagent calls logged under request 098 in ai-it-team.
