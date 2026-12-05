---
step: 60-conclusion
runs:
  - agent: light-tech-writer
    model: claude-opus-5-5
    thinking: unknown
    level: easy
usage:
  - step: 00-request
    tokens: 34 input · 762,964 cache read · 68,288 cache write · 18,509 output · 849,795 total
    time: 18m 42s
  - step: 10-understanding
    tokens: 4 input · 162,620 cache read · 7,750 cache write · 5,122 output · 175,496 total
    time: 46s
  - step: 40-plan
    tokens: 18 input · 878,586 cache read · 16,802 cache write · 8,931 output · 904,337 total
    time: 2m 57s
  - step: 50-implementation
    tokens: 70 input · 4,601,376 cache read · 53,057 cache write · 24,946 output · 4,679,449 total
    time: 14m 15s
  - step: 60-conclusion
    tokens: 6 input · 475,958 cache read · 4,097 cache write · 846 output · 480,907 total
    time: 1m 7s
  - step: total
    tokens: 132 input · 6,881,504 cache read · 149,994 cache write · 58,354 output · 7,089,984 total
    time: 37m 49s
---

# Conclusion

## Summary
What changed for users: when `TDD` is `on` in the project profile (the default; a missing value means `on`), the developer builds each plan task test-first with the new `light-tdd` skill. The plan sets the goals for each task, the depth of the cycle depends on the task's level, and the task ends with a check of every goal. Tasks without testable behaviour are marked `tdd: n/a — <kind>`. Set `TDD: off` to turn it off.

- Plan: each task has `goals:`, or `tdd: n/a — <kind>` (which still lists goals). The tech lead splits a task that has too many goals.
- Cycle by level: easy = write the code and tests, then one run with the change set aside (only for edits to tracked files). Medium = all tests red, then green. Hard = all tests red, then green one goal at a time. A task that adds a source file uses the medium cycle and starts from a stub. Hard tasks can opt in to `tdd: independent`, where light-tester writes the tests from the goals.
- Log: a test-first cycles table (test, goal, why it failed) and a goal-check table for each task.
- Cap: after 3 attempts with a test still red, the developer stops and reports to the orchestrator, which picks a stronger model per `light-model-routing`.
- Review: the checklist checks the red lines (for tested tasks only), the goal checks, code no test asked for, and that tests were not changed after they went red. Behaviour findings are fixed test-first.
- Upgrade: merging the profile adds `TDD: on` to existing profiles and keeps a `TDD: off` the user set.

Decisions (from 10-understanding, adopted defaults):
| Decision | Reason |
|---|---|
| Tech lead writes goals; developer may add, never drop | goals fixed before code |
| `TDD` default `on` | reaches existing projects on upgrade |
| Test-first review fixes only for behaviour findings | wording/style have no behaviour to test |
| Independent test writer opt-in per hard task | two agents per cycle is costly |
| One method file, one canonical sentence per carrier | same wording everywhere (R-012), small context |
| Skill and its first user in one commit (task 1 took the developer sentence from task 3) | the audit test fails on a skill no component references |

## What changed
Range: `bf4b4f0..27a3f82` on `feat/060-tdd-implementation`

| Commit | Change |
|---|---|
| 89c8d3a | docs(spec): plan (5 tasks) |
| 93688c6 | feat(tdd): add light-tdd skill (task 1) |
| 64893c4 | feat(tdd): task goals in the plan, cycle tables in the log (task 2) |
| 64bd8f0 | feat(tdd): TDD switch in the project profile (task 3) |
| f7c6430 | feat(tdd): review the test-first trail (task 4) |
| fac7f56 | docs(tdd): document test-first implementation (task 5) |
| 44e2021 | docs(spec): log implementation |
| 3db00ac | docs(spec): record review round 1 |
| d5a1e28 | fix(tdd): goals on n/a tasks; red lines only for tested tasks (F-1.4, F-1.12) |
| 8f3ca32 | fix(tdd): wire independent tests for hard tasks (F-1.1) |
| e35a2ab | fix(tdd): red run reachable, cap actionable (F-1.2, F-1.3, F-1.5–F-1.8, F-1.13) |
| 7c435af | docs(spec): record deferred trial run (F-1.9) |
| 8db89cc | fix(tdd): medium cycle for tasks that add a file (F-2.1) |
| f9ac215 | chore(rules): record findings |
| 27a3f82 | docs(spec): log verification after fix round 1 |

Files changed: `kit/skills/light-tdd/SKILL.md` (new), `kit/agents/light-developer.md`, `kit/agents/light-tech-lead.md`, `kit/agents/light-tester.md`, `kit/skills/light-implement/SKILL.md`, `kit/skills/light-review-checklist/SKILL.md`, `kit/skills/light-review-cycle/SKILL.md`, `kit/templates/40-plan.md`, `kit/templates/50-implementation.md`, `kit/templates/project-profile.md`, `.light-kit/project-profile.md`, `docs/usage.md`, `tests/kit.test.mjs`, `tests/init.test.mjs`, `.light-kit/rules.md`, `kit/agents/light-orchestrator.md` (F-1.1: calls light-tester first for `tdd: independent` tasks).

## Verification evidence
Latest lines in 50-implementation.md that are not superseded. Outputs were saved in the session scratchpad. No `evidence/` folder was created.

| AC | Evidence type | Artifact or command | Commit | Result |
|---|---|---|---|---|
| AC1 canonical sentences verbatim in every carrier | CLI transcript | `node --test tests/kit.test.mjs tests/init.test.mjs` (exit 0, 49 pass, 0 fail; `/private/tmp/claude-501/s/387512001647/scratchpad/kit-init-3.txt`) | f9ac215 | pass |
| AC2 `light-tdd` generated for every client, lint clean | CLI transcript | `npm test` (exit 0, 301 pass, 0 fail; includes kit lint; `/private/tmp/claude-501/s/387512001647/scratchpad/npm-test-3.txt`) | f9ac215 | pass |
| AC3 profile merge adds `TDD: on`, keeps `TDD: off` | CLI transcript | `node --test tests/init.test.mjs` test "an update adds the TDD switch …"; mutation (`TDD: on` removed from template) turns it red | 44e2021 (still valid: staleness checks at 7c435af and f9ac215 found no change to the files it covers) | pass |
| AC4 `npm test` passes | CLI transcript | `npm test > /private/tmp/claude-501/s/387512001647/scratchpad/npm-test-3.txt` (exit 0, 301 tests, 0 fail) | f9ac215 | pass |
| Skill coherence (extra check, not an AC) | read + grep + command transcript | `kit/skills/light-tdd/SKILL.md:29-32`, grep for set-aside wording, throwaway copy `/private/tmp/claude-501/s/387512001647/scratchpad/tdd-stash-4`: medium path on a stub gives 2 `not ok` lines (assertion failures), then 2 pass | f9ac215 | pass: F-2.1 fixed (8db89cc) |

Test-first trail for the 5 tasks: every goal was seen failing first and then passed (cycle and goal-check tables in 50-implementation.md).

## Review findings
Round 1 of 1 (light-reviewer + light-tester): 13 findings (7 should-fix, 6 nits; 2 are duplicates). All fixed:
| Finding | Status |
|---|---|
| F-1.1 / F-1.11 `tdd: independent` could not be triggered | fixed (8f3ca32) |
| F-1.2 developer cannot change model tier | fixed (e35a2ab) |
| F-1.3 / F-1.10 no valid red run for a new file | fixed (e35a2ab) |
| F-1.4, F-1.12 conflict between `n/a` tasks and red lines; goals on `n/a` tasks | fixed (d5a1e28) |
| F-1.5–F-1.8, F-1.13 wording, set-aside, test command, task split, redaction inline | fixed (e35a2ab) |
| F-1.9 skipped trial run not recorded | fixed (7c435af): recorded as TD-1 |

Found while re-verifying after the fixes: F-2.1. The easy set-aside command also removed a new file's stub, so the red run failed when the module was loaded instead of on an assertion. Fixed in 8db89cc: tasks that add a file use the medium cycle. Confirmed by the skill-coherence check above.

## Rule changes
| Rule | Change |
|---|---|
| R-012 (same scope everywhere) | confirmed, count 6 |
| R-013 (ask a step only what its inputs allow) | confirmed, count 4 |
| R-016 (new, pending, count 1) | run each prescribed command on every state it must handle (new/untracked files, missing modules) before shipping the instruction. Source: the `git stash push` and red-run defects |

## Deferred technical debt and open findings
- TD-1 process: the trial run the brainstorm recommended (token cost and speed of the modes on a real request) was not done. Deferred because the user chose to go straight to a request. Measure it on the next requests with code tasks using `usage-report.mjs`.
- Open findings: none. All review findings and F-2.1 are fixed.
- Evidence durability: the outputs are only in the session scratchpad, which a reboot or cleanup can clear, and there is no `evidence/` folder. The commands can be run again at f9ac215.

## Follow-ups
- Measure TD-1 (cost and speed for each level) on the next requests with code tasks.
- Hook enforcement of the test-first trail is out of scope. It needs a separate request if wanted.
