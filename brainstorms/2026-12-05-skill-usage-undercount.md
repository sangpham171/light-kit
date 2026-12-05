# Brainstorm — skill usage under-counted

Date: 2026-12-05
Status: exploring

## Original idea
> after inspect .light-kit/agent-skill-usage.json, ai-it-team/.light-kit/agent-skill-usage.json, ai-it-team-admin/.light-kit/agent-skill-usage.json, i see that many skills were not invoked. Some skill like light-audit that i can understand, because user never use light-audit. But others skills, i expected that it should be invoked, for exemple light-plan, light-review ... Find the problem and propose fix

## Round 1 — 2026-12-05
Code at: fbd8c4732fd526d21671b48882025eeee0160017
Depth: full

### Framing
- Job: the usage table should say truthfully which skills were used, so the user can tell unused skills from uncounted ones.
- Affected people: kit maintainer (reads the stats, decides what to drop); `light-audit` (may use them to retire guidance); every client (Claude Code, Copilot).
- Success: a skill the session actually used (slash command, Skill call, loaded file, workflow step) shows a count; a skill never used shows 0; no double counting.
- Constraints: hook stays silent and non-blocking; no history invented for old requests (R-006); counts never fall.
- Hidden assumptions: "light-plan/light-review should be invoked" — **false by design** for workflow runs (see Q3); "0 = not used" — **false** (see Q1, Q2, Q5).

### Evidence (3 projects, all requests)
| Project | Requests | Skill counts recorded | Agent counts |
|---|---|---|---|
| light-kit | 31 | 12 total; light-plan/review/implement/brainstorm 0 | orchestrator 104, reviewer 29, tech-lead 26 |
| ai-it-team | 46 | 51 total (review-cycle 12, review-checklist 9, triage 8) | orchestrator 184, reviewer 32 |
| ai-it-team-admin | 12 | 25 total (review-checklist 10, review-cycle 10) | orchestrator 44 |

- This very session ran `/light-brainstorm`: `grep -c light-brainstorm .light-kit/agent-skill-usage.json` → 0. Four maps exist in `brainstorms/`, all uncounted.
- ai-it-team tool logs: `Skill` tool 10 calls vs ~11 000 Bash, 6 800 Read, 86 Agent. Skills were read with `sed -n 1,120p ~/.claude/skills/light-triage/SKILL.md` (Bash) — not counted.
- 061 tool log: `sed -n '1,60p' kit/skills/light-model-routing/SKILL.md` — not counted; 061's table has 0 skills although triage, request-branch, model-routing, rules and commit were applied.

### Questions and answers
Count: 12 (setting 10-20 from profile)

| # | Question | Current behavior | Expected change | Security |
|---|---|---|---|---|
| 1 | Is a user-typed `/light-plan`, `/light-review`, `/light-brainstorm` counted? | No. Claude Code expands a slash command into the prompt; no tool call happens. `agent-skill-usage` listens only to `post-tool` and `stop` (kit/hooks/checks/agent-skill-usage.mjs:163); the `prompt` event (normalize.mjs:78 exposes `ctx.prompt`) is ignored. | Also listen to `prompt`: a prompt starting with `/light-<name>` (or Claude's `<command-name>/light-<name></command-name>`) whose name is an installed skill counts one skill use. | ok — only the skill name is stored, never prompt text |
| 2 | Is a skill read through Bash (`sed`, `cat`, `head`) counted? | No. `skillRead` requires `ctx.tool.kind === 'read'` (agent-skill-usage.mjs:97). | Also match shell commands that read an installed `light-*/SKILL.md` (cat/sed/head/less/awk on the path). | ok |
| 3 | Does a workflow run call light-plan / light-review / light-implement? | No, by design. light-request → orchestrator executes workflow steps by calling agents (kit/workflows/standard.md: plan → light-tech-lead, review → light-reviewer). Those three skills are user entry points for an existing request. Agents are counted (reviewer 29+32+10). | Make the table say so: count the workflow step as use of its command skill (option C), or document that these skills only count when the user runs them. | ok |
| 4 | Are skills applied "from memory" counted? | No. Instructions say "apply the `light-x` skill"; the model often follows the description already in context, with no Skill call and no read. The fallback (`record-usage.mjs`) depends on the model remembering to run it — rarely done. | Derive the use from evidence the step leaves (artifact, status field), or make the instruction a real call. | ok |
| 5 | Can subagents invoke skills? | Only by reading the file: agent definitions list Read, Grep, Glob, Write, Edit (+Bash for some) — no `Skill` tool. Reads via Read count; via Bash do not (Q2). | Either add `Skill` to agent tools, or rely on Q2/Q6 detection. | ok |
| 6 | Which skill uses leave a durable trace without a call? | light-triage → triage scores in 10-understanding; light-model-routing → `## Routing`; light-request-branch → base_branch in status.md; light-commit → commits; light-review-cycle → review_round; light-tech-debt → section in 50-implementation; light-rules → rules.md change. Unknown for others. | Reconcile skills like agents: a marker in the artifact raises the skill's count to ≥1 (never falls). | ok |
| 7 | Do reads of `kit/skills/` in the kit repo count? | No, by design (comment at agent-skill-usage.mjs:94). In light-kit the model reads the source because it is in the repo. | In the light-kit repo only, a read of `kit/skills/<name>/SKILL.md` during an active request (not an edit) could count; or accept. | ok |
| 8 | Copilot: how are skills loaded? | Copilot tool names seen: bash, view, create, edit, task. `view` maps to read (normalize.mjs:10). Whether Copilot injects skills without a tool call: unknown. | Verify with one Copilot session; same prompt/bash detection applies. | ok |
| 9 | Is a skill invoked inside REPL counted? | Probably: ids `repl_…` are present in `recent`, so inner calls reach the hook. Not verified for `Skill` specifically. | Test once. | ok |
| 10 | Is the PostToolUse matcher limiting? | Matcher `Bash\|Read\|Write\|Edit\|MultiEdit\|NotebookEdit\|Task\|Agent\|Skill` (~/.claude/settings.json) covers Skill. Not the cause. | no change | ok |
| 11 | Could counting from prompts double count with a later Skill call? | n/a today. A slash command does not also produce a Skill call in Claude Code (believed, unverified). | Dedupe per session+skill within one prompt turn. | ok |
| 12 | Should past requests be back-filled? | `tools/backfill-usage.mjs` exists for agents. R-006: do not invent history. | Back-fill only from hard evidence (slash commands in transcripts), opt-in. | ok — reads local transcripts only |

### Directions
| Direction | What it surfaced | Options |
|---|---|---|
| Actors | User (slash commands), main session, subagents (no Skill tool), Copilot | detect per actor's channel |
| Journey and lifecycle | Command skills are entry points; inner skills are "applied" silently | count entry via prompt, inner via evidence |
| Alternatives | Do nothing + document; force Skill calls; infer from artifacts | A / B / C below |
| Solution shape | Passive detection (hooks) vs active instruction (model must call) | passive is reliable; active costs tokens |
| Scale and cost | Forcing a Skill call per "apply" loads ~1–5k tokens each, many per request | avoid forced loads |
| Failure and misuse | False positives: a path in a grep, a quoted `/light-plan` mid-sentence | match only prompt start / command tag; only reading commands |
| Second-order effects | light-audit may retire a skill because it shows 0 — wrong decision from bad data | fix before using stats for audits |
| Precedent | Agents already reconciled from `runs:` headers (reconcileAgents) | same pattern for skills |

### Cases the user did not mention
| Case | Impact × uncertainty | Proposed default |
|---|---|---|
| Stats feed light-audit's "unused guidance" decision | high × medium | mark skills with no detector as "not measurable" in the table |
| Slash command typed with no active request | medium × low | count under `(no request)` like other calls |
| Same skill both typed and read in one turn | medium × medium | one count per skill per prompt turn |
| Copilot / Cursor / Codex prompt format differs | medium × high | match `/light-<name>` at prompt start for all clients; verify per client |
| Old counts stay low | low × low | no back-fill by default (R-006) |

### Options
#### Option A — Detect the missing channels (prompt + shell reads)
- Makes easy: counts user commands (light-plan, light-review, light-implement, light-brainstorm, light-status…) and Bash reads; no model behavior change, zero token cost.
- Makes hard: nothing much; regexes need care against false positives.
- Cost and risk: small (one check gains `prompt` event, `skillRead` gains shell kind). Risk: client-specific prompt formats.
- Reversible: yes.
- Evidence needed: UserPromptSubmit payload for a slash command in Claude Code and Copilot.
- Recommendation: **do first** — fixes the user's exact examples.

#### Option B — Reconcile skills from artifact evidence
- Makes easy: counts skills applied from memory (triage, routing, request-branch, review-cycle, tech-debt, rules, commit).
- Makes hard: needs a per-skill marker list kept in sync with templates; markers are heuristic.
- Cost and risk: medium; a marker that drifts silently under-counts again.
- Reversible: yes (counts never fall, but the code can be removed).
- Evidence needed: which marker each skill reliably leaves (Q6).
- Recommendation: do second; prefer an explicit `skills:` list in the artifact header next to `runs:` (written by the agent, parsed like runs) over guessing from content.

#### Option C — Count workflow steps as their command skill
- Makes easy: light-plan / light-review / light-implement show use whenever a workflow plans, reviews or implements.
- Makes hard: blurs "user ran the command" vs "workflow did the step"; agents already show this.
- Cost and risk: low code, but semantic confusion.
- Reversible: yes.
- Recommendation: **not recommended**; instead add a short note in the table header: command skills count only when the user runs them, workflow steps show under their agents.

#### Option D — Force real Skill calls ("invoke", not "apply")
- Makes easy: exact counts in Claude Code.
- Makes hard: many extra skill loads per request (token cost, rule "keep the session small"); subagents need the Skill tool; other clients differ.
- Recommendation: rejected as main fix; cost outweighs measurement.

### Assumptions
| Assumption | Verify by |
|---|---|
| Claude Code's UserPromptSubmit `prompt` holds `/light-plan args` raw | log one payload with `/light-status` |
| A slash command never also emits a Skill tool call | same test, check tool-log |
| Inner REPL `tools.Skill` calls reach PostToolUse as `Skill` | call one skill in REPL, check json |
| Copilot loads skills through a visible tool or prompt | one Copilot session with a skill |

### Open questions
| Question | Proposed default |
|---|---|
| Should workflow steps count as their command skill (C)? | No — note in table header instead |
| Back-fill past requests from transcripts? | No (R-006) |
| Add `skills:` to artifact headers for option B? | Yes, as a follow-up request after A |

### Next step
Open a request for **Option A** (prompt-event + shell-read detection, with tests in `tests/agent-skill-usage.test.mjs`), preceded by a 10-minute spike logging one slash-command prompt payload in Claude Code and Copilot. Option B as a separate request afterwards.
