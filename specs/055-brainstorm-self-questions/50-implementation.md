---
step: 50-implementation
runs:
  - agent: light-developer
    part: tasks 1–3, tech debt
    model: claude-opus-5-5
    thinking: unknown
    level: medium
  - agent: light-reviewer
    part: review round 1 findings F-1.1–F-1.9
    model: claude-opus-5-5
    thinking: unknown
    level: medium
  - agent: light-developer
    part: review fixes
    model: claude-opus-5-5
    thinking: unknown
    level: medium
usage:
  tokens: 22 input · 851,251 cache read · 22,634 cache write · 10,830 output · 884,737 total
  time: 4m 44s
---

# Implementation

| # | Task | Result |
|---|---|---|
| 1 | `## Brainstorm` / `Questions: 10-20` in profile template and this repo's profile; `light-init` default; merge tests | `node --test tests/init.test.mjs` 12/12 |
| 2 | Self-questioning in skill (count, answer parts, security rule), template table, agent, `--questions` in `light-request` and orchestrator; kit test assertions | `npm test` 278/278 |
| 3 | `docs/usage.md`, `README.md` | `npm test` 278/278 |
| fix | Review round 1 | `npm test` 278/278 |

## Decisions
- The old assertion `doesNotMatch(skill, /## Brainstorm/)` (guarding against a map heading inside the skill) now matches only a heading line (`/^## Brainstorm/m`): the skill names the profile section inline.
- Deviation from `10-understanding.md`: `--questions` on `light-request` always invokes the brainstormer, even for a precise request (F-1.3) — otherwise the value would be silently ignored.

## Technical debt
| Item | Status |
|---|---|
| Nothing parses or validates `Questions`; the agent reads it (same pattern as `Review turns`) | Deferred: accepted pattern; invalid values fall back to 10–20 by instruction. |
| The question count in a written map is not checked mechanically | Deferred: brainstorm files belong to the user and no hook reads them. |

## Review round 1 (light-reviewer)
| Finding | Fix |
|---|---|
| F-1.1 no implementation log | This file. |
| F-1.2 consent exception weakened the leak definition | Removed; rule R-012 added (pending). Test: `doesNotMatch(/without the user's consent/)`. |
| F-1.3 `--questions` ignored when the brainstorm is skipped | `--questions` forces the brainstormer (request skill, orchestrator, docs); tests updated. |
| F-1.4 unknown answers vs "only decision-changing" open questions | Unknown stays in the table; goes to Open questions only when it changes the decision. Tested. |
| F-1.5 meaning of `N` | "`N` alone means exactly N". Tested. |
| F-1.6 no form for "no safe alternative" | Skill and template give `rejected: … — no safe alternative; see Open questions` with expected change `no change`. Tested. |
| F-1.7 workspace profile | Profile of the project under discussion; workspace profile for a cross-project idea. Tested. |
| F-1.8 merge test cannot detect missing feature (R-009) | Not a violation: the "keeps 5-8" test guards a merge duplicate/overwrite, which its fixture can produce; the feature itself is covered by the existing update test (`## Brainstorm\nQuestions: 10-20`, fails without the template change), now also asserting the setting appears once. |
| F-1.9 untested items | Assertions added for "at least MIN", unknown routing, `light-init` default. |
