---
name: light-tdd
description: Build a plan task test-first, with a depth set by the task's level — goals fixed in the plan, tests seen failing, the least code that makes them pass, then a check of every goal. Used by the developer for each task when TDD is on.
purpose: structure
---

# Test-first implementation

Applies when `TDD` under `## Testing policy` in `.light-kit/project-profile.md` is `on` or missing; with `off`, write or update tests alongside the code.

Test-first gives two things here: **proof** (each test fails without the code) and **scope** (the code does only what the tests ask). It does not mean one write-run-fix loop per test.

## 1. Goals (from the plan)
The plan gives each task its goals; the tech lead's rule is:

> For each task give its `goals:` (observable behaviours, each traced to an acceptance criterion), and add `tdd: n/a — <kind>` (docs, config, prose-instruction or spike) when no test can check its behaviour.

- The tech lead writes the goals in `40-plan.md`. The developer may add a goal it finds while working (logged in `50-implementation.md`), never drop one; a goal that looks wrong goes back to the orchestrator.
- A task marked `n/a` still lists its goals, skips steps 2–3, and gets the goal check of step 4 by lint, command or reading.
- Bug fix: the first goal is the bug, reproduced by a test. Code without tests: first write a test that pins the current behaviour (it passes), then the failing test for the change.

## 2. Tests
A useful test names the goal it proves, checks an observable result through the public interface, and was seen failing; one test per goal, a table of cases for input variations, no coverage target.

- Edge cases come from the request's listed edge cases, not from guessing.
- A test that passes before the code exists proves nothing: rewrite it or drop it, and log why.

## 3. Cycle, by level
By the task's `level`: easy — write the code and its tests, then run the new tests once with the source change set aside, and each must fail for the expected reason; medium — write all the task's tests and run them once, each must fail for the expected reason, then write the code and rerun until they pass; hard — as medium, then make the tests pass one goal at a time.

- **New files first as stubs**: before the red run, create each new source file with its planned public names and no behaviour (empty bodies, placeholder return values), so the tests load and fail on behaviour.
- **Set aside** the source change with `git stash push --include-untracked -- <source files>` (new files are untracked), run the new tests, then `git stash pop`. Never stash the tests, and never commit while a test fails. When the task adds a new source file, or the tests live in the same file as the code, use the medium cycle instead: setting the change aside would remove what the tests load.
- **Expected reason**: the failure is about the missing behaviour (a wrong value, a missing output). A syntax error, a wrong import path in the test or a missing fixture does not count: fix the test and run again. A missing module means the stub is missing: add it.
- **Independent tests (opt-in)**: A hard task marked `tdd: independent` in the plan gets its tests from light-tester, written from the task's goals alone before any code: the orchestrator calls light-tester for that task before the developer starts it.
- Each run in the loop runs only the task's tests (the profile's focused test command); run the full suite once before the commit.

Write only the code the failing tests require: no option, layer or setting that no goal needs; refactor only while the tests pass.

Once a test has been seen failing, change it only when its goal changes, and log the change; after 3 attempts on a task that leave a test failing, stop and report to the orchestrator that the task cannot proceed, so it escalates the model per `light-model-routing`; never weaken the test.

## 4. Log and goal check
Under `## Test-first cycles` in `50-implementation.md`, one row per test of the red run, then one row per goal once the task passes:

| Task | Test | Goal | Failure reason |
|---|---|---|---|

| Task | Goal | Test or check | Result |
|---|---|---|---|

- Failure reason: one line. Redact `Authorization` headers, cookies, keys, tokens and personal data as `<redacted>`.
- Result starts with `pass` or `fail`. Tick the task in `40-plan.md` only when every goal of the task has `pass`.
- The goal check is the developer's proof per task; the evidence lines per acceptance criterion stay the evidence role's.

## 5. Review
With `TDD` on, a finding about behaviour is fixed test-first: first a test that fails because of the finding, then the fix. Findings about wording or style are fixed directly.

The reviewer checks the trail.

With `TDD` on: every goal of a task not marked `tdd: n/a` has a red line, every goal has a passing goal check, no code exists that no goal requires, and no test changed after its red run without a logged goal change.
