---
step: 40-plan
runs:
  - agent: light-tech-lead
    part: task list, risks and test strategy
    model: claude-opus-5-5
    thinking: unknown
    level: easy
usage:
  tokens: 0 input · 0 cache read · 0 cache write · 0 output · 0 total
  time: 1m 44s
---

# Plan

Canonical rule text (R-012), pasted verbatim in tasks 1-4 and asserted verbatim in tests:
> Required: before/after screenshots of each changed screen for a UI change, and a request/response record with at least one failure case for each new or changed API endpoint. Advised: every other evidence type. Evidence that cannot be captured is written as `not captured — <reason>` with substitute evidence.

- [x] 1. Conclusion template: under `## Verification evidence` add an HTML comment holding the canonical rule, "Files live in `specs/<NNN-slug>/evidence/`; link them from the table", then the table header `| AC | Evidence type | Artifact or command | Result |` and separator `|---|---|---|---|`. Add test `verification evidence: the conclusion template maps each acceptance criterion to evidence` in `tests/kit.test.mjs`: generated `.light-kit/templates/60-conclusion.md` matches the table header, `evidence/` and the canonical rule; the table sits between `## Verification evidence` and `## Deferred technical debt` (regex over the section). (AC 1, Req 1) — level: easy — files: `kit/templates/60-conclusion.md`, `tests/kit.test.mjs` — verify: `node --test tests/kit.test.mjs` (header test 574-598 still passes) — commit: `feat(templates): add evidence table to the conclusion`
- [x] 2. Tester agent: add a `## Evidence` section (keep existing bullets): (a) pick evidence per task by change kind from a compact menu table — UI: before/after screenshots per changed screen, state screenshots (empty, loading, error), mobile/desktop pair when layout changes; API: request/response record (method, URL, status, relevant headers, body excerpt), failure cases (validation, 401/403, 404), contract diff for shared APIs; Data: migration up/down output, row before/after on a test database; Async: emitted message or job log; Ops: log line or health-check output; Performance: before/after timing only when it is a stated goal; CLI/hooks: command transcript with exit code; Bug fix: test failing on the base commit and passing on head; Docs: rendered output or link check; (b) the canonical rule verbatim; (c) storage: `specs/<NNN-slug>/evidence/`, descriptive names, images cropped, at most 500 KB each, no video unless the user asks; (d) security: local or test environment and test data only, never production or staging; redact `Authorization` headers, cookies, keys, tokens and personal data; crop screenshots; (e) each item records the command or capture method and the commit, and is logged in `50-implementation.md` as `AC n — evidence type — artifact or command — result`. Test: generated `.claude/agents/light-tester.md` matches `UI`, `API`, the canonical rule, `specs/<NNN-slug>/evidence/`, `500 KB`, `test data only`, `never production or staging`, `Authorization`, and still `rule trigger`. (AC 2, Req 2) — level: medium — files: `kit/agents/light-tester.md`, `tests/kit.test.mjs` — verify: `node --test tests/kit.test.mjs` — commit: `feat(agents): give the tester a typed evidence menu`
- [x] 3. Tech-writer and implementation log: tech-writer bullet — fill the **Verification evidence** table, one row per acceptance criterion, only from the evidence recorded in `50-implementation.md`; link files under `evidence/`; canonical rule verbatim; never add, describe or reword evidence that was not collected; an AC without evidence gets `not captured — <reason>`. `50-implementation.md` template: comment under `## Verification (commands run and results)`: `one line per item: AC n — evidence type — artifact or command — result; files in specs/<NNN-slug>/evidence/`. Test: generated tech-writer matches `only from the evidence recorded`, `never add`, canonical rule, still `Deferred technical debt`; generated `50-implementation.md` matches `AC n — evidence type — artifact or command — result`. (AC 3, Req 3-4) — level: easy — files: `kit/agents/light-tech-writer.md`, `kit/templates/50-implementation.md`, `tests/kit.test.mjs` — verify: `node --test tests/kit.test.mjs tests/hooks.test.mjs` (hooks test 842 reads the raw template) — commit: `feat(agents): fill the conclusion evidence table from collected evidence`
- [x] 4. Docs and cross-file consistency: `docs/usage.md` paragraph after the artifacts line (36): the table, the `evidence/` folder and size cap, the canonical rule verbatim, test data and redaction. README unchanged (no conclusion content). Test `verification evidence: the required/advised rule reads the same everywhere`: one `RULE` constant; for each of generated `.light-kit/templates/60-conclusion.md`, `.claude/agents/light-tester.md`, `.claude/agents/light-tech-writer.md` and repo `docs/usage.md`, `assert.ok(text.includes(RULE), path)`. R-009: confirm it can fail — temporarily drop "with at least one failure case" from one file, see the test fail, restore. (AC 4, Req 5-6) — level: easy — files: `docs/usage.md`, `tests/kit.test.mjs` — verify: `node --test tests/kit.test.mjs`, then the failing-mutation check above — commit: `docs(usage): describe verification evidence`
- [x] 5. Full run: `npm test` (kit lint, audit manifest, hooks, all tests). Fix any failure in the owning task's files and commit as `fix(<scope>): …`. Record results in `50-implementation.md` using the new line format (dogfood, kind CLI/hooks). (AC 5) — level: easy — files: none expected — verify: `npm test` exit 0 — commit: none unless a fix is needed

Each task = one verified, coherent commit.

## Coverage
| Item | Task |
|---|---|
| Req 1 / AC 1 | 1 |
| Req 2 / AC 2 | 2 |
| Req 3 / AC 3 | 3 |
| Req 4 | 3 |
| Req 5 | 4 |
| Req 6 | 1-4 |
| AC 4 (R-012) | 1-4 canonical text, test in 4 |
| AC 5 | 5 |

## Risks
- R-012 drift: paraphrasing the rule in any file. Mitigation: paste the canonical text, verbatim test in task 4.
- R-009: the verbatim test must be shown failing once (mutation in task 4); "table inside its section" uses a section-bounded regex, not a whole-file match.
- `block-secrets-in-writes` may block an example header with a sample value; use `<redacted>` placeholders only.
- `tests/hooks.test.mjs:842` uses the raw `50-implementation` template: do not touch its header or add `<input>` in the body.
- Markdown table in a template body could be mistaken for a header by the usage hook: the hook rewrites only the frontmatter (`tests/hooks.test.mjs` conclusion tests) — covered by `npm test`.
- Dogfood gap: this request's tester is folded into review; the tech-writer must still fill the new table for 056 from the `npm test` record.

## Test strategy
- Assertions on generated files (`install(dir, ['claude'])`), as existing kit tests do; one verbatim cross-file assertion; existing header, debt and hook tests guard regressions.
- Focused `node --test tests/kit.test.mjs` per task; `npm test` at the end.
- No spike needed.

## Parallelisable tasks
- Tasks 1-4 are independent in content, but all add to `tests/kit.test.mjs`; run them in order to avoid edit conflicts. Task 5 last.
