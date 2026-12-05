---
step: 60-conclusion
runs:
  - agent: light-tech-writer
    part: conclusion
    model: unknown
    thinking: unknown
    level: easy
usage:
  - step: 00-request
    tokens: 32 input · 930,229 cache read · 78,846 cache write · 18,152 output · 1,027,259 total
    time: 20m 44s
  - step: 10-understanding
    tokens: 2 input · 92,819 cache read · 3,746 cache write · 1,057 output · 97,624 total
    time: 11s
  - step: 20-discovery
    tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
    time: 24s
  - step: 40-plan
    tokens: 10 input · 512,559 cache read · 16,726 cache write · 4,398 output · 533,693 total
    time: 1m 10s
  - step: 50-implementation
    tokens: 48 input · 3,244,857 cache read · 45,202 cache write · 24,089 output · 3,314,196 total
    time: 9m 21s
  - step: 60-conclusion
    tokens: 2 input · 158,493 cache read · 1,261 cache write · 840 output · 160,596 total
    time: 32s
  - step: total
    tokens: 94 input · 4,938,957 cache read · 145,781 cache write · 48,536 output · 5,133,368 total
    time: 32m 25s
---

# Conclusion

## Summary
Skill usage counts now include two uses the hook missed: a user-typed `/light-<skill>` command, and a shell command that reads an installed `light-*/SKILL.md`. Skills such as `light-plan` and `light-review` no longer show 0 when they were run by typing the command or opened with `cat`/`sed`. Nothing is back-filled (R-006). The usage tables now say a command skill counts when it is run, and a workflow step counts under its agent.

## What changed
Range: `1d69a1a..234e12c` on `feat/062-skill-usage-channels`

| Commit | Change |
|---|---|
| 93b8443 | Prompt channel: `/light-<skill>` at the start of a prompt (or its command tag) counts one use, only for an installed skill |
| c006d5e | Shell channel: reader commands (`cat sed head tail less more bat nl awk view`) on an installed skill path count once per skill per call; `kit/skills/`, `sed -i`, `cp`, `echo`, redirects do not |
| 2b8ab32 | Table note and channel wording in hooks README, core instructions, safety-hooks doc |
| a34d594, 2586904 | Spec logs for implementation and usage |
| c2c09cb | Review fixes: warned prompts counted, searches and backups skipped, command only at prompt start |
| 234e12c | Rules recorded |

Files: `kit/hooks/checks/agent-skill-usage.mjs`, `kit/hooks/checks/redact-prompt-secrets.mjs` (exports `blocksPrompt()`), `kit/hooks/lib/usage-stats.mjs`, `kit/hooks/record-usage.mjs` (header), `kit/hooks/README.md`, `kit/instructions/core.md`, `docs/safety-hooks.md`, `tests/agent-skill-usage.test.mjs`.

Decisions: no prompt dedupe id (one hook call per prompt); shell reads deduped by `<tool_use_id>#<skill>`; a prompt blocked by the secret check is not counted; grep/rg are searches, not uses; the usage check calls the secret check's own predicate (R-019).

## Verification evidence
No files under `evidence/`; the evidence is the test and probe record in [50-implementation.md](50-implementation.md) (Verification, Verification after fix round 1). Not a UI or API change.

| AC | Evidence type | Artifact or command | Commit | Result |
|---|---|---|---|---|
| AC1 prompt cases | test + probe | `node --test tests/agent-skill-usage.test.mjs`; probe of the installed hook, see [50-implementation.md](50-implementation.md) | c2c09cb | pass (`/light-plan`, command tag, mid-sentence 0, unknown name 0) |
| AC2 shell cases | test + probe | same; installed path counts, `kit/skills/` does not; [50-implementation.md](50-implementation.md) | c2c09cb | pass |
| AC3 assertions can fail; `npm test` passes | mutation run + suite | 49/49 focused, `npm test` 320/320; F-T.1 boundary now pinned by fixtures `/light-plan.`, `/light-plan,` | c2c09cb | pass (before fix round: 6 of 7 mutations caught, F-T.1 survived; fixed and seen failing on pre-fix code) |

## Deferred technical debt and open findings
Copied from [50-implementation.md](50-implementation.md):
- Live prompt payload per client not captured: Claude tag and raw forms are handled; Copilot, Cursor and Codex are unverified.
- Option B of `brainstorms/2026-12-05-skill-usage-undercount.md` (skills applied from memory) is still uncounted. Reason: separate, later request.
- Accepted limits (F-T.5 to F-T.7), documented in the hooks README and `record-usage.mjs`: `bash -c`, `sh -c`, `xargs`, subshells, and `time`/`env`/`nice` prefixes are not seen; a re-delivered prompt event counts twice; a typed command followed by a `Skill` call or `SKILL.md` read of the same skill in the same turn counts twice. Reason: rare, and each is a second load or a costly parse.
- R-001: earlier debt "Cursor and Codex matchers do not list agent or skill tools" is still open. The prompt channel works for them if they send a `prompt` event.

## Rules recorded
| Rule | State | Count | Failure class |
|---|---|---|---|
| R-011 | pending | 2 | State that depends on a manual step (skills used by typed command went uncounted) |
| R-018 | pending, new | 1 | Tracker shipped without listing every channel of the thing it tracks |
| R-009 | confirmed | 4 | Assertions that cannot fail (tests read the real HOME; boundary unpinned) |
| R-012 | confirmed | 7 | Rule wording drifting between carriers (stale `record-usage.mjs` header) |
| R-019 | pending, new | 1 | Re-deriving another check's decision instead of calling its predicate |

## Follow-ups
- Capture a live prompt payload per client, then confirm the prompt channel.
- Option B: count skills applied from memory, from artifact evidence.
