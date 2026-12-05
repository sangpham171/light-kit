---
step: 50-implementation
runs:
  - agent: light-orchestrator
    part: test written and run by the orchestrator in place of light-developer and light-tester
    model: claude-opus-5-5
    thinking: unknown
    level: easy
usage:
  tokens: 4 input · 150,207 cache read · 5,588 cache write · 1,342 output · 157,141 total
  time: 44s
---

# Implementation

## T1 — tests/agent-model.test.mjs
| Goal | Test | Result |
|---|---|---|
| G1 source asks for sonnet | `the kit source asks for Sonnet on light-tester` | passes with the user's `model: sonnet` line (failed while the line was absent) |
| G2 generated agent has `model: sonnet` | `the generated Claude Code light-tester carries model: sonnet…` | **fails**: frontmatter is name, description, tools only |
| G3 live run on Sonnet (`LIGHT_KIT_LIVE=1`) | `live: light-tester called with no model runs on a Sonnet model` | **fails**: ran on `claude-opus-5-5`; skipped in `npm test` |

## Verification (R-009: each assertion seen both ways)
- Fail side: the three runs above.
- Pass side of G3: same install with `model: sonnet` hand-added to the generated `.claude/agents/light-tester.md` → subagent meta `"model":"claude-sonnet-5-5"`, `"modelNotNamed":true`.

## Decisions and findings
- The `model: sonnet` line in `kit/agents/light-tester.md` disappeared from the working tree during the session and then came back. This session did not edit that file, and it is left uncommitted as the user's change.
- With that line in place, `tools/build.mjs:128` writes only name, description and tools for Claude agents, so G2/G3 stay red until the build emits `model`. This conflicts with `tests/models.test.mjs:25` ("agents carry no model"). That choice is the brainstorm's option A/C and is not made here.
- The live check reads `~/.claude/projects/*/<session>/subagents/*.meta.json` (`agentType`, `model`, `launchedOnNamedModel`). This is a Claude Code internal format and may change.
