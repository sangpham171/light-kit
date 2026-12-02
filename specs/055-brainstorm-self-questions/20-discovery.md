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

| Area | Finding |
|---|---|
| Method | `kit/skills/light-brainstorm/SKILL.md`: steps 1 Frame (≤3 questions to the user), 2 Diverge, 3 Converge, 4 Write map. No self-questioning, no current-vs-expected, no security rule. |
| Agent | `kit/agents/light-brainstormer.md`: applies the skill, writes only the map. |
| Template | `kit/templates/brainstorm.md`: round with Framing, Directions, Cases, Options, Assumptions, Open questions, Next step. |
| Settings | `kit/templates/project-profile.md` holds `Promotion threshold`, `Review turns`; `init/merge.mjs` (`mergeMarkdown`) adds missing sections/settings in place (`tests/init.test.mjs`). |
| Overrides | `light-request` parses `--workflow`, `--review-turns N`. |
| Tests | `tests/kit.test.mjs` "brainstorming diverges…" and "the orchestrator runs the brainstormer…" assert skill/agent/template wording. |
| Docs | `docs/usage.md` "Brainstorming an idea"; `README.md` command table. |
