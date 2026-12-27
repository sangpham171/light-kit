# Model routing

Spend effort where the work is hard and save it where it is not, without lowering the model an agent runs on. `.light-kit/models.json` gives each agent its own model and effort, and maps three difficulty tiers to an effort (and, for `hard`, a minimum model). Names are the ones your client accepts.

Each agent keeps the model set for it in `models.json`; a tier sets the effort, and a model is passed only when the tier's `minModel` or an escalation is stronger than the agent's model (haiku < sonnet < opus). Never pass a weaker model.

To compare, read the agent's model from the `model:` line of its installed agent file (`.claude/agents/<agent>.md` in the project, then in the user's home); when it has none or the file cannot be read, pass the tier's `minModel`. Compare models by the family name their id contains (haiku < sonnet < opus); when a family is unknown, pass the tier's `minModel`.

An agent marked `fixed` never has its effort lowered by a tier.

Escalate one step at a time: effort first (low, medium, high, xhigh), then the model; use `max` only on the last retry. Never go down on a retry.

A tier written as a plain string is that tier's model, as before: pass it when the agent has no model of its own, otherwise only when it is stronger.

Changes take effect after a reinstall, in a new session.

## The seed (Claude Code)
A new install writes this `claude` section; top-level values and the `codex`, `copilot` and `cursor` sections stay empty, which means the client's own default.
```json
"claude": {
  "easy": { "effort": "low" },
  "medium": { "effort": "medium" },
  "hard": { "effort": "high", "minModel": "opus" },
  "agents": { "light-reviewer": { "model": "opus", "effort": "high", "fixed": true }, "…": {} }
}
```

| Agent | Model | Effort | Fixed |
|---|---|---|---|
| light-brainstormer | opus | high |  |
| light-product-owner | opus | medium |  |
| light-business-analyst | opus | medium |  |
| light-ux-designer | opus | medium |  |
| light-architect | opus | high |  |
| light-tech-lead | opus | high |  |
| light-developer | opus | medium |  |
| light-reviewer | opus | high | yes |
| light-security-reviewer | opus | high | yes |
| light-tester | sonnet | medium |  |
| light-tech-writer | sonnet | low |  |

light-orchestrator has no entry: it is the main session. Run the main session on Opus: the kit cannot set the orchestrator's model.

- **Install** writes each agent's `model` and `effort` into its Claude Code agent file (`.claude/agents/<agent>.md`); `fixed` is read only by routing. Values are checked first: a model must be a plain name (letters, digits, `._:[]-`), an effort one of `low`, `medium`, `high`, `xhigh`, `max`. Anything else is not written, and the install output names it. Copilot, Cursor and Codex agent files get neither.
- **Which file:** the project's `models.json` (or, on a first install, the seed) wins per key over `~/.light-kit/models.json`; an empty value never overrides. When `~/.light-kit/models.json` has a non-empty `claude.agents` map, a first project install writes the seed without `claude.agents`, so the user's map governs that project. An existing `models.json` is never overwritten, and `light-init`'s update adds every missing key except the `agents` map: copy it from `.light-kit/templates/models.json` to opt in.
- **Order:** call parameter > agent file > session. That a per-call effort overrides an agent file's `effort` is the documented order, not yet verified.

## Rating and routing
- **Who runs is separate.** `light-agent-selection` decides the agents and steps for the request and may change them as the work unfolds; this page covers only which model and effort the chosen agent runs on. A step added mid-request is rated when it is added.
- **The level is decided per request, not stored anywhere.** Right after triage the orchestrator rates every step of the chosen workflow for this request, using the triage scores (a hard design only when scope, novelty, impact or risk is high; an easy conclusion unless the change is cross-cutting), and writes the ratings in the `## Routing` section of `10-understanding.md`. It re-rates when facts change (more ambiguity found, a design turns out simple). The pre-triage `light-brainstormer` call is rated like the understand step and recorded as `brainstorm` there.
- **Plan tasks** get their own level from the tech-lead (easy: mechanical or fully specified; medium: ordinary logic in one component; hard: spans components, unclear, new design, security, data migration, public interfaces; when unsure, the higher). The orchestrator can raise a task's level, never lower the tech-lead's.
- **Who routes:** the orchestrator (`light-model-routing` skill) calls each agent with the effort of that task's tier, and a model only under the rules above. Reviews run at least as strong as the strongest tier used to write the code, and a fix runs on its task's tier or higher.
- **Escalation:** a task that fails its checks twice, or that the agent reports as harder than planned, is rerun one step up, never lower. The model, effort and any escalation are noted per task in `50-implementation.md`. If the last retry fails it stops and reports.
- **Steps done in the session:** A step done in the session runs on the session's model and effort: rate it as usual and pass nothing. When its tier's `minModel` is stronger than the session's model, or an escalation needs more, run it as a subagent. An agent's own model and effort in the table above therefore apply only when it runs as a subagent; the workflows run only the reviewers that way by default, and `light-brainstorm` runs its agent as one on Claude Code.
- **Where it works:** it needs a client where the caller can pick the effort and model for each agent call. Claude Code can (the subagent call has effort and model parameters), and the orchestrator must be the main session, which `light-request` makes it. Where a client has no per-call effort or model choice, or rejects a value, the work runs on the agent's own settings and the orchestrator says so once.
