---
step: 20-discovery
runs:
  - agent: light-tech-lead
    model: claude-opus-5-5
    thinking: unknown
    level: easy
usage:
  tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
  time: 0s
---

# Discovery

| Fact | Source |
|---|---|
| Checks run synchronously from `run.mjs`; `block` on stop becomes `decision: block` (Claude, Codex) / `followup_message` (Cursor); Copilot has no stop hook | `kit/hooks/run.mjs`, `kit/hooks/lib/emit.mjs` |
| `block` on post-tool is delivered as context, not a denial | `emit.mjs` `respond` |
| `ctx.stopActive` from `stop_hook_active`/`loop_count`; payload carries `session_id` on Claude | `kit/hooks/lib/normalize.mjs` |
| Every file under `kit/hooks/` is installed into `.light-kit/hooks/` (protected path) | `tools/build.mjs:343` |
| Active request with `base_commit` from `status.md` | `kit/hooks/lib/specs.mjs` `activeRequests`, `currentRequest` |
| Modes default in `DEFAULT_MODES`; config scalars parsed in `loadConfig` | `kit/hooks/lib/config.mjs` |
| Workspace projects: `listProjectDirs` | `kit/hooks/lib/specs.mjs` |
| Rules wiring assertions | `tests/kit.test.mjs` "project rules" test |
| Hook test helpers `project`, `run`, `workRepo` | `tests/hooks.test.mjs` |
