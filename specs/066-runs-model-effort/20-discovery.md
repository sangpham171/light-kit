---
step: discover
runs:
  - agent: light-tech-lead
    model: claude-opus-5-5
    thinking: unknown
    level: hard
usage:
  tokens: 2 input · 71,316 cache read · 2,084 cache write · 940 output · 74,342 total
  time: 1m 25s
---

# Discovery

Reused: brainstorms/2026-12-05-runs-model-thinking.md Round 1 (Questions 1-14, Precedent) and Probe results, verified by reading each cited file at HEAD b9835b6 (no shell in this run: `git diff 643a50c..HEAD` not run; commits since are spec/log only). Content matches; line numbers drifted (see Relevant code).

## Prior requests
| Request | Reused / contradicted |
|---|---|
| 065-skill-fork-agent | Reuse: bounded, regular-file read of `subagents/*` and name validation (agent-skill-usage.mjs:180-227). Evidence of the defect (headers). |
| 064-agent-model-effort | Root of the subagent case: model chosen by agent frontmatter, unknown to the caller. |
| 058-usage-attribution | token-usage in-place `usage:` rewrite confirmed (token-usage.mjs:71-86, 215-226). |

## Relevant code
| Where | Fact |
|---|---|
| kit/hooks/checks/token-usage.mjs:112-117 | Runs on `write` tools for `claude`/`copilot` on `specs/<id>/<NN-step>.md`; does not need `kitEnabled`. |
| token-usage.mjs:119-125 | Claude usage = `usageFromTranscript(payload.transcript_path)` — always the main record (probe), so a subagent write is charged with the orchestrator's delta. Fix point for requirement 5. |
| token-usage.mjs:141-155 | Baseline key `sessionKey = session \|\| transcript` (143). Reading a subagent record needs its own key (e.g. `<session>:<agent_id>`), else main and subagent deltas share one baseline and both are wrong. |
| token-usage.mjs:71-86 | `rewriteUsage`: header-only in-place rewrite pattern to copy for `runs:`. Returns `null` after a successful rewrite (225); a mismatch note must be returned as `message` (prefixed by run.mjs:37). |
| kit/hooks/lib/runs.mjs:6-27 | `headerOf`, `runsOf` parse entries (fields inline on `- ` or indented; stops at `usage:`); no writer. A field rewrite must touch only one entry's `model:`/`thinking:` lines. |
| kit/hooks/checks/artifact-header.mjs:43,48 | `complete` needs non-empty model and thinking (`unknown` passes); message says "write `unknown` for what you cannot tell". Requires `kitEnabled` (32). |
| kit/hooks/checks/index.mjs:24 | Order: `artifactHeader` before `tokenUsage`. A fill placed in token-usage runs after artifact-header, so empty fields are still warned about. |
| kit/hooks/lib/normalize.mjs:47-80 | ctx has `payload` (raw) and `model` (77: `model_id ?? model`); no `agentId`, `agentType`, `effort`. Hook `effort` is an object `{level}`; `scalar` (lib/record.mjs:17) returns '' for non-strings. |
| kit/hooks/lib/model.mjs:50-63 | `modelFromTranscript`: last assistant `message.model` \|\| `entry.model`; does **not** skip `<synthetic>` (affects session-context today too). Reads whole file. |
| kit/hooks/lib/effort.mjs:47-56 | Transcript effort; missing file returns '' (50). Not needed for the write-time fill (hook input has `effort.level`). |
| kit/hooks/checks/agent-skill-usage.mjs:180-189 | `META_FILE` id regex, `AGENT_NAME`, `subagentsDir(ctx)` (absolute, `.jsonl`, exists → `<session>/subagents`). Not exported. |
| kit/hooks/checks/session-context.mjs:12-19 | SessionStart model/effort report (unchanged by default). |
| tools/build.mjs:220-249 | Claude PostToolUse matcher `Bash\|Read\|Write\|Edit\|MultiEdit\|NotebookEdit\|Task\|Agent\|Skill`, one command `run.mjs --client claude --event post-tool`; no registration change needed. Other clients untouched. |
| kit/hooks/hooks.config.json:11-12, lib/config.mjs:15-16 | Modes for `artifact-header`, `token-usage`; a new check id needs both plus the init merge (docs/usage.md:7). |
| tests/hooks.test.mjs:779-800 | Fixture helpers `usageEntry`, `usageArtifact`; calls `run(d,'claude','post-tool',{...write(p), transcript_path, session_id})`. |
| tests/agent-skill-usage.test.mjs:578-585 | `session()` fixture: `<tmp>/sess.jsonl` + `sess/subagents/`; reuse for `agent-<id>.jsonl` records. |
| tests/kit.test.mjs:690 | Pins the template `runs:` entry text (`thinking: <reasoning setting or unknown>`); changes with the templates. |

Instructions/templates on model/thinking (kit sources): kit/instructions/core.md:22 (rule 12 "Write only what you know (… when the client or the session context reports them); otherwise `unknown`"), kit/templates/{00..60}-*.md:6-7, docs/usage.md:55-56 and :60, kit/hooks/README.md:16, :25, :35, artifact-header.mjs:48, session-context.mjs:18, kit/skills/light-model-routing/SKILL.md:64. kit/agents/light-orchestrator.md (13-17) dictates no model/thinking values.

## Conventions
- Hooks best-effort: every reader returns ''/null, never throws (model.mjs:6-7, effort.mjs:8-9); run.mjs:33 swallows check errors.
- Paths and names from payload or client files are validated before use (agent-skill-usage.mjs:178-189, 214-223).
- Kit sources under `kit/`; generated copies come from tools/build.mjs.

## Constraints
- Confirmed R-012: the rule 12 sentence changes identically in core.md, docs/usage.md:60, README, templates and the artifact-header message.
- Confirmed R-013: agents cannot know whether the hook will fill; instructions must say what they can do ("write `unknown` when not known; Claude Code fills it"), not "only where it stays empty".
- Confirmed R-009: fixtures must contain the forbidden state (differing written value, other agent's entry, `<synthetic>` last, traversal `agent_id`, no matching entry).
- Confirmed R-006: per-agent usage baselines start at the subagent record's start — correct for a new run; state it for runs in flight at install.
- Pending R-002, R-020: validate `agent_id` (`^[A-Za-z0-9_-]+$`) and `agent_type` before building paths or matching; R-019: export and reuse `subagentsDir`, don't re-derive; R-015: run the full suite (usage.mjs, model.mjs are shared); R-017: goals for each secondary edit (docs, messages).

## Reuse candidates
- `subagentsDir`, `META_FILE`, `AGENT_NAME`, lstat-regular-file read → move to a lib (e.g. lib/record.mjs) and export.
- `runsOf`/`headerOf` for parsing; `rewriteUsage` shape for the in-place rewrite.
- `modelFromTranscript` with a `<synthetic>` skip; `usageFromTranscript` unchanged, given the chosen record.

## Unknowns / risks
- **Main-session "last entry" can belong to a subagent** (orchestrator edits 40-plan or 50-implementation after a subagent signed it): its `unknown` fields would get the orchestrator's model/effort. Plan must narrow it (e.g. main fills only an entry whose agent did not run as a subagent in this session, or `light-orchestrator`).
- Check order: fill must run before `artifact-header` (separate check placed earlier, or reorder); a separate check id needs a config switch (R-010).
- Usage baseline key per subagent; old state rows keep working (additive, no STATE_VERSION bump needed).
- `agent_type` format for namespaced agents (plugin `ns:name`) unverified; kit agents install as `light-*`.
- Writes through `Bash` (heredoc, sed) get no fill — same as token-usage today.
- Contradiction with 10-understanding req. 6: no kit source dictates `unknown` in prompts; 065's dictation was the orchestrator's own wording, and the harness task text ("leave model and thinking as you know them, else unknown") is outside this repo. C cleanup = rule 12 wording, template placeholder, artifact-header message, and a new orchestrator line "do not pass model/thinking values in subagent prompts".
- `/clear` SessionStart and effort.mjs startup comment/test (tests/effort.test.mjs:19-35) stay out of scope.
