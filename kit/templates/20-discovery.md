---
step: <step>
runs:
  - agent: <agent>
    mode: <session|subagent|unknown>
    part: <what this run produced>
    model: <model id or unknown>
    thinking: <reasoning setting or unknown>
    level: <easy|medium|hard|unknown>
usage:
  tokens: <input> input · <cache read> cache read · <cache write> cache write · <output> output · <total> total
  time: <time spent or unknown>
---

# Discovery

<!-- When `00-request.md` references a brainstorm map, cite its sections instead of restating them, take only the options the user chose, verify each reused fact against the current code, and write only what is new or changed. For a reused map, the orchestrator runs `git diff --name-only <Code at>..HEAD -- <files the map cites>` and passes the changed files on; only those are read again, and a map whose `Code at:` is missing, `none`, `unknown` or no longer in the history is verified in full. Start with one line: `Reused: <map path> <sections>, verified against <commit>`. -->

## Prior requests
<!-- Earlier folders checked in specs/, read from the end backwards (60, 50 when needed, 20), what was reused or contradicted; verified against the current code. -->
## Relevant code
## Conventions
## Constraints
## Reuse candidates
## Unknowns / risks
