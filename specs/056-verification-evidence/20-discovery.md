---
step: 20-discovery
runs:
  - agent: light-tech-lead
    part: files to touch, test and lint constraints
    model: claude-opus-5-5
    thinking: unknown
    level: easy
usage:
  tokens: 2 input · 81,777 cache read · 3,866 cache write · 940 output · 86,585 total
  time: 40s
---

# Discovery

## Files to touch
| File | Today | Change |
|---|---|---|
| `kit/templates/60-conclusion.md` | `## Verification evidence` is an empty heading (line 24). Header is asserted. | Add a comment with the rule (R-1) and the `evidence/` folder, then the table header `| AC | Evidence type | Artifact or command | Result |`. Header and other headings unchanged. |
| `kit/templates/50-implementation.md` | `## Verification (commands run and results)` has no guidance. | Add a comment: one line per item `AC n — evidence type — artifact or command — result`, files under `specs/<NNN-slug>/evidence/`. |
| `kit/agents/light-tester.md` | 6 bullets; "report exact commands and results"; "Never mark something verified that you did not run." | Add an **Evidence** section: menu by change kind, rule R-1 verbatim, storage, test-data and redaction rule. Keep `rule trigger` wording (tested). |
| `kit/agents/light-tech-writer.md` | Conclusion bullet lists "verification evidence" with no format. | Fill the table from the evidence in `50-implementation.md` only; link files under `evidence/`; rule R-1 verbatim; never add evidence that was not collected. Keep "Deferred technical debt" wording (tested). |
| `docs/usage.md` | No mention of verification evidence (section "How a request flows", lines 23-69). | One paragraph after line 36 (artifacts list): table, folder, rule R-1 verbatim, test-data rule. |
| `tests/kit.test.mjs` | Asserts generated files via `install(dir, ['claude'])` + `read('.light-kit/templates/…')`, `read('.claude/agents/…')` (lines 328, 449-461, 576-597). | New test `verification evidence: …`. |
| `README.md` | No mention of the conclusion or verification (grep: none). | No change. |

## Canonical rule text (R-012)
Written once here and pasted verbatim into the template comment, tester, tech-writer and docs; the test asserts this exact string in all four:

> Required: before/after screenshots of each changed screen for a UI change, and a request/response record with at least one failure case for each new or changed API endpoint. Advised: every other evidence type. Evidence that cannot be captured is written as `not captured — <reason>` with substitute evidence.

## Constraints
- `tests/kit.test.mjs:574-598`: every template must start with the exact `runs:`/`usage:` header; `60-conclusion` keeps `  - step: <step>` and `  - step: total` rows; no `## Token usage`; `50-implementation` must not contain `task N: level`. Edit only the body.
- `tests/kit.test.mjs:449-451, 461`: keep `## Technical debt`, `## Review rounds`, `Deferred technical debt and open findings` in templates and `Deferred technical debt` in the tech-writer.
- `tests/kit.test.mjs:328`: keep `rule trigger` in the tester.
- `tests/hooks.test.mjs:842-852`: the raw `kit/templates/50-implementation.md` is fed to the `token-usage` hook; the header placeholder must stay intact, and a body comment must not contain `<input>`.
- `tools/build.mjs` `lint()`: agents need `name`, `description`, `purpose` frontmatter — unchanged by this work. No line or size limit on agents, templates or docs.
- Audit manifest (`.light-kit/audit/manifest.json`) is generated from sources by `tools/build.mjs:auditManifest`; `tests/audit.test.mjs:56` checks it at install. No manual edit.
- `block-secrets-in-writes` (`kit/hooks/lib/secrets.mjs`): `Authorization`, `token`, `key` followed by `:`/`=` and an 8+ char value with letters and digits is flagged. Examples must use `<redacted>` or a `<placeholder>`, never a sample value.
- Generated client files come from `kit/` via `tools/build.mjs`; never edit `.claude/` output.
- `status.md` already has `version_bump: minor` (new capability) — correct.

## Prior work
- 040/046: pattern "template section + tech-writer instruction + kit test" (tests at 449-461) — reuse.
- 055 conclusion used `## Verification` instead of the template heading; not enforced (out of scope, Option 3).

## Unknowns
- None blocking. Whether agents can take screenshots in a given client stays per project; covered by `not captured — <reason>`.
