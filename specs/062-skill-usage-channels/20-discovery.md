---
step: 20-discovery
runs:
  - agent: light-tech-lead
    model: unknown
    thinking: unknown
    level: easy
usage:
  tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
  time: 24s
---

# Discovery

Reused: brainstorms/2026-12-05-skill-usage-undercount.md (Option A, Q1, Q2, Q10, Q11), verified against HEAD 60f79a8; facts in 10-understanding confirmed unless noted.

## Relevant code
1. **Skill dirs.** Project: `.claude/skills`, `.github/skills`, `.agents/skills` (Codex) (tools/build.mjs:130,139,158). User level: Copilot goes to `~/.copilot/skills` (USER_PATHS, tools/build.mjs:239-242); Claude and Codex keep the same relative path under `~` (:238, :244). Cursor has no SKILL.md (rules only, :243, :293-294). `SKILL_FILE` already covers all four (agent-skill-usage.mjs:21), including absolute paths because `ctx.rel` returns the absolute path outside `ctx.root` (normalize.mjs:70). Home: at user level `ctx.kitHome` is the home (config.mjs:41,58,78); otherwise only `os.homedir()`. `ctx.root`/`ctx.scope` come from `locate()` (config.mjs:76-89); on the prompt event they come from `cwd` (no files, normalize.mjs:64-66). A prompt-name existence check can probe `<root|scope|kitHome|homedir>/{.claude,.github,.copilot,.agents}/skills/<name>/SKILL.md`.
2. **Prompt payload.** `ctx.prompt = p.prompt ?? p.initialPrompt ?? p.initial_prompt` (normalize.mjs:78); `ctx.payload` is the raw payload. Session id fields used elsewhere: `session_id`, `sessionId`, `conversation_id` (Cursor) (rule-checks.mjs:35, token-usage.mjs:120); `transcript_path` also exists (:121). No `tool_use_id` on prompts. `run.mjs` dispatches `prompt` to every check whose `events` include it, client-agnostic (run.mjs:29-31). All four clients register it: Claude/Codex `UserPromptSubmit`, Cursor `beforeSubmitPrompt`, Copilot `userPromptSubmitted` (tools/build.mjs:166,174-177). Whether each really sends `prompt` and a session id is unverified (Copilot, Cursor, Codex).
3. **Tests.** tests/agent-skill-usage.test.mjs: `project()` installs into a temp dir (:10), `withSpec` makes an active request (:16), `run(dir, payload, client='claude', event='post-tool')` spawns run.mjs with stdin JSON (:21; pass `'prompt'` as event, payload `{prompt}`), `skillCall`, `statsOf`/`requestStatsOf`. Skill-read tests: :291-307 (installed vs `kit/skills/`). Bash payload shape: `{tool_name:'Bash', tool_input:{command}}`. Add: a helper to create an installed skill file.
4. **Docs to change (R-012).** kit/hooks/README.md:19 (table row: events cell "after a tool runs, and when the agent stops" -> add prompt; channel list "counts an Agent/Task/Skill call ... and counts a read of ..."); kit/hooks/README.md:43 (client paragraph on call detection); kit/instructions/core.md:39 ("Every use is counted: the `agent-skill-usage` hook records each Agent/Task/Skill tool call, ..."); docs/safety-hooks.md:9 (summary bullet) and :15 (paragraph "counts several records of a use"). Also kit/hooks/lib/usage-stats.mjs table header (renderTable) for the command-skills sentence; the header comment agent-skill-usage.mjs:7-18.
5. **Other prompt-event checks.** `audit-log` (off by default), `capture-discussion` (prompt, config.mjs:18 warn, returns a message only for implement-like prompts; capture-discussion.mjs:14-19), `redact-prompt-secrets` (block; denies a prompt with secrets). Order in CHECKS: redact-prompt-secrets (index.mjs:24) runs before agent-skill-usage and only collects denies; `run.mjs` has no early return, so a denied prompt still reaches our check. Decision for the plan: skip counting if the prompt holds a secret is not required. Checks may write files on prompt: nothing forbids it; the hook already writes on post-tool, and `respond` only needs `res.message` (run.mjs:34), so return null.

## Constraints / risks
- `~` and `$HOME` in a shell command are unexpanded text: the shell channel needs a rule for `~/.claude/skills/...` (the SKILL_FILE regex matches it as is, since it needs only `/.claude/skills/`).
- Shell channel has no `ctx.files`: parse `ctx.command` (normalize.mjs:74, kind 'shell').
- A prompt with `specs/<NNN>` can name the request; reuse `namedRequest` with `{prompt}` input.
- Dedupe id for prompts: `prompt:<session>:<hash>`; a Claude `/light-x` could also trigger a `Skill` tool call or SKILL.md read in the same turn (double count, accepted in the brainstorm?: confirm in plan).
