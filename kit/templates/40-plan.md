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

# Plan

<!-- When the plan was agreed in a discussion or plan mode, transcribe it here task by task, with the wording that was agreed. -->
<!-- For each task give its `goals:` (observable behaviours, each traced to an acceptance criterion), and add `tdd: n/a — <kind>` (docs, config, prose-instruction or spike) when no test can check its behaviour. -->
- [ ] 1. <task> — level: easy|medium|hard — files: <...> — goals: <...> [— tdd: n/a — <kind> | tdd: independent] — verify: <command or check> — commit: <type(scope): subject>
- [ ] 2. 

Each task = one verified, coherent commit.

## Risks
## Test strategy
## Parallelisable tasks
