---
name: light-model-routing
description: Rate the difficulty (easy, medium, hard) of each workflow step and plan task for the request at hand, call each subagent on the agent's own model with the tier's effort from .light-kit/models.json (a stronger model only when the tier or an escalation needs it), escalate when work fails, and record what ran.
purpose: structure
---

# Model routing

Spend effort where this request is hard and save it where it is not, without lowering the model an agent is set to run on. Each agent has its own model; the difficulty of a step or task is rated per request and sets the effort.

Choose the roster and the model separately: `light-agent-selection` decides who runs each step, this skill decides on which model. When the roster changes, rate the new or repeated step at the moment it is added.

## 1. The table
Read `.light-kit/models.json`. When several exist (user, workspace, project), the nearest to the project wins per key; empty values never override. Use the section of the client you run in (`claude`, `codex`, `copilot`, `cursor`), else the top-level `easy` / `medium` / `hard`.
- `agents`: per agent, `model`, `effort` and `fixed`. The installer writes `model` and `effort` into the agent's file; `fixed` is read only here. An agent without an entry has no model of its own: it runs on the session's model.
- A tier is `{ "effort", "minModel" }` or a plain string. An empty tier or field means no override, nothing to report.

Each agent keeps the model set for it in `models.json`; a tier sets the effort, and a model is passed only when the tier's `minModel` or an escalation is stronger than the agent's model (haiku < sonnet < opus). Never pass a weaker model.

An agent marked `fixed` never has its effort lowered by a tier.

A tier written as a plain string is that tier's model, as before: pass it when the agent has no model of its own, otherwise only when it is stronger.

Changes take effect after a reinstall, in a new session.

## 2. Levels
| Level | Fits |
|---|---|
| easy | mechanical or fully specified: one file or function, formatting, docs, config, a test that mirrors its siblings, a bug with a known cause, writing a summary |
| medium | ordinary logic inside one component following existing patterns |
| hard | spans components or projects, unclear requirements, new patterns or architecture, concurrency, data migration, security, auth or money, public interfaces |

When unsure between two levels, take the higher.

## 3. Rate dynamically, from the request
Right after triage, rate **every step of the chosen workflow for this request** and write a `## Routing` section in `10-understanding.md`: one line per step, `step: level — reason` (a few words). Judge each step by what makes it hard here, using the triage scores (scope, ambiguity, risk, novelty, impact):

| Step kind | What drives its difficulty |
|---|---|
| understand, brainstorm, clarify, discover | ambiguity, novelty, scope |
| design, architecture, vision, plan | scope, novelty, impact, risk |
| implement, fix | the plan task's own level; when the plan gives none, the difficulty of the work itself |
| review, security, verification | risk and scope; never below the strongest tier used for the code under review |
| conclude, documentation | easy, unless the change is large or cross-cutting |

A driving score of 2 points to hard, 1 to medium, all 0 to easy.

The pre-triage `light-brainstormer` call is rated like the understand step and recorded as `brainstorm` in the Routing section, even though it runs before triage. Its reason names the depth and the scores that chose it, or `reused <path>` when an earlier map is reused.

- **Plan tasks:** the tech-lead rates each task (`level:` in `40-plan.md`). You may raise a task's level when you read it; never lower one the tech-lead set.
- **Re-rate when facts change:** clarification shows more ambiguity, a design turns out simple, a task escalates. Update the Routing line and carry on. You may lower a step rating you made yourself.
- **Follow the agent plan:** when the orchestrator adds or repeats a step (`light-agent-selection`), rate it when it is added; when a step is dropped, mark its Routing line as skipped. Never leave a line for a step that did not run looking as if it did.
- **Fixes:** the tier of the task being fixed, or higher.

## 4. Invoking
A step done in the session runs on the session's model and effort: rate it as usual and pass nothing. When its tier's `minModel` is stronger than the session's model, or an escalation needs more, run it as a subagent.

For each call, pass the tier's `effort` as the effort parameter of the subagent call; for an agent marked `fixed`, pass the higher of the tier's effort and the agent's own. Pass a model as the model parameter only under the rules of §1, with the name exactly as written in `models.json`. To compare, read the agent's model from the `model:` line of its installed agent file (`.claude/agents/<agent>.md` in the project, then in the user's home); when it has none or the file cannot be read, pass the tier's `minModel`. Compare models by the family name their id contains (haiku < sonnet < opus); when a family is unknown, pass the tier's `minModel`. The order is call parameter > agent file > session. That a per-call effort overrides an agent file's `effort` is the documented order, not yet verified.
- You must be the one calling the agents (the main session that runs `light-request`). If you were started as a subagent that cannot call others, do the work yourself and skip routing.
- If the client has no per-call effort or model choice, or rejects a value, continue on the agent's own settings, say so once in your first progress update, and do not retry for the rest of the request.

## 5. Escalate, never silently
If a task fails its verification twice, or the agent reports it cannot proceed or that the task is harder than rated, rerun it one step up and keep the failed attempt's findings in the prompt. Escalate one step at a time: effort first (low, medium, high, xhigh), then the model; use `max` only on the last retry. Never go down on a retry. If the last retry fails, stop and report.

## 6. Record
The Routing section holds the step ratings. What actually ran goes in each artifact's `runs:` header (global rule): one entry per agent run naming the agent that did the work, its `mode`, the `part` it produced when several agents contributed to the same artifact, its level and model, including an escalated retry as its own entry. Tasks run on the same model and level may share an entry, in the order they ran.
