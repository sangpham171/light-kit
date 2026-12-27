---
step: brainstorm
runs:
  - agent: light-brainstormer
    mode: <session|subagent|unknown>
    part: round 1
    model: <model id or unknown>
    thinking: <reasoning setting or unknown>
    level: <easy|medium|hard|unknown>
usage:
  - step: round-1
    tokens: <input> input · <cache read> cache read · <cache write> cache write · <output> output · <total> total
    time: <time spent or unknown>
  - step: total
    tokens: <input> input · <cache read> cache read · <cache write> cache write · <output> output · <total> total
    time: <time spent or unknown>
---

# Brainstorm — <idea>

Date: <YYYY-MM-DD>
Status: exploring
Request: <specs/NNN-slug, when one exists; otherwise omit this line>

## Original idea
<the user's words>

## Round 1 — <YYYY-MM-DD>
Code at: <commit>
Depth: <quick|full>
Request: <specs/NNN-slug or none>
<!-- Each round records `Code at: <commit>`: the full hash of `HEAD` when the round is written, or `none` outside a git repository. -->
### Framing
- Job:
- Affected people:
- Success:
- Constraints:

### Questions and answers
Count: <N used> (setting <value> from <profile | --questions | quick 3-5 | default 10-20>)

| # | Question | Current behavior | Expected change | Security |
|---|---|---|---|---|
| 1 | | <what the code does today, with file refs; none — new capability; or unknown> | <what should change, or no change> | <ok; rejected: change — why it leaks, safe alternative used instead; or rejected: change — why — no safe alternative; see Open questions> |

### Directions
| Direction | What it surfaced | Options |
|---|---|---|
| Actors | | |
| Journey and lifecycle | | |
| Alternatives | | |
| Solution shape | | |
| Scale and cost | | |
| Failure and misuse | | |
| Second-order effects | | |
| Precedent | | |

### Cases the user did not mention
| Case | Impact × uncertainty | Proposed default |
|---|---|---|
| | | |

### Options
#### Option 1 — <name>
- Makes easy:
- Makes hard:
- Cost and risk:
- Reversible:
- Evidence needed:
- Recommendation:

### Assumptions
| Assumption | Verify by |
|---|---|
| | |

### Open questions
| Question | Proposed default |
|---|---|
| | |

### Next step
<the recommended step and why>
