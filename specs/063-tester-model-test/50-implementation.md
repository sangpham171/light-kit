---
step: 50-implementation
runs:
  - agent: light-orchestrator
    part: test written and run by the orchestrator in place of light-developer and light-tester
    model: claude-opus-5-5
    thinking: unknown
    level: easy
---

# Implementation

## T1 — tests/agent-model.test.mjs
| Goal | Test | Result |
|---|---|---|
| G1 source asks for sonnet | `the kit source asks for Sonnet on light-tester` | **fails**: `meta.model` undefined |
| G2 generated agent has `model: sonnet` | `the generated Claude Code light-tester carries model: sonnet…` | **fails**: frontmatter is name, description, tools only |
| G3 live run on Sonnet (`LIGHT_KIT_LIVE=1`) | `live: light-tester called with no model runs on a Sonnet model` | **fails**: ran on `claude-opus-5-5`; skipped in `npm test` |

## Verification (R-009: each assertion seen both ways)
- Fail side: the three runs above.
- Pass side of G3: same install with `model: sonnet` hand-added to the generated `.claude/agents/light-tester.md` → subagent meta `"model":"claude-sonnet-5-5"`, `"modelNotNamed":true`.

## Decisions and findings
- The `model: sonnet` line the user had added to `kit/agents/light-tester.md` was no longer in the working tree once the test ran. This session did not remove it. Source left as found.
- Even with that line, `tools/build.mjs:128` writes only name, description and tools for Claude agents, so G2/G3 stay red until the build emits `model`. This conflicts with `tests/models.test.mjs:25` ("agents carry no model"). That choice is the brainstorm's option A/C and is not made here.
- The live check reads `~/.claude/projects/*/<session>/subagents/*.meta.json` (`agentType`, `model`, `launchedOnNamedModel`). This is a Claude Code internal format and may change.
