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
  - step: <step>
    tokens: <input> input · <cache read> cache read · <cache write> cache write · <output> output · <total> total
    time: <time spent or unknown>
  - step: total
    tokens: <input> input · <cache read> cache read · <cache write> cache write · <output> output · <total> total
    time: <time spent or unknown>
---

# Conclusion

## Summary
## What changed
Range: `<base_commit>..<head commit>` on `<work_branch>`
## Verification evidence
<!-- One row per acceptance criterion, filled from the evidence recorded in `50-implementation.md`.
Required: before/after screenshots of each changed screen for a UI change, and a request/response record with at least one failure case for each new or changed API endpoint. Advised: every other evidence type. Evidence that cannot be captured is written as `not captured — <reason>` with substitute evidence.
Each result starts with `pass`, `fail` or `not captured`.
Files live in `specs/<NNN-slug>/evidence/`; link them from the table. -->
| AC | Evidence type | Artifact or command | Commit | Result |
|---|---|---|---|---|
## Deferred technical debt and open findings
## Follow-ups
