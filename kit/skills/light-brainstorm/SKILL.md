---
name: light-brainstorm
description: Explore an idea in several independent directions before it becomes a request — surfaces options, edge cases, risks and cases the user did not mention. This is the method the light-brainstormer agent applies; use it when the user asks to brainstorm or think through an idea.
purpose: compensation
agent: light-brainstormer
---

# Brainstorm

Goal: widen the idea before narrowing it. Do not accept the user's first framing and do not propose the first plausible solution.

## Depth
Run at the depth you are given: `full` when the user runs this skill or no depth is given, `quick` when the orchestrator asks for it. A quick brainstorm keeps the framing, 3–5 self-questions (never more than the `Questions` maximum), only the directions the scores point to (ambiguity → Actors, Journey and lifecycle; novelty → Alternatives, Precedent; impact → Second-order effects, Scale and cost), the cases the user did not mention, and options only when more than one is plausible; a full brainstorm runs the whole method. The `Questions` count below applies to a full brainstorm.

## 1. Frame the idea
Restate it as a problem, not a solution:
- the job to be done, in the user's own terms;
- who has the problem, and who else is affected without being a user;
- what success looks like, in observable terms;
- constraints and non-goals the user stated;
- assumptions hidden in the wording, each marked verified, unknown or merely believed.

Then **question the idea yourself**, before diverging:
- **How many.** Read `Questions` under `## Brainstorm` in `.light-kit/project-profile.md` (in a multi-project workspace, the profile of the project under discussion; the workspace profile for a cross-project idea): `N` or `MIN-MAX`, integers of 1 or more with MIN ≤ MAX; `N` alone means exactly N. A missing or invalid value means `10-20`. `--questions N` or `--questions MIN-MAX` given for this run overrides it. Ask at least MIN; stop between MIN and MAX once a new question adds nothing, and never ask more than MAX. Record the count used and its source.
- **What to ask.** Questions that change what is built: behavior, actors, data, permissions, failure, limits, migration, operations. One question per row, no duplicates.
- **How to answer.** Each answer has three parts:
  - **Current behavior** — what the application does today, read from the code, with file references; `none — new capability` when nothing exists; `unknown` when it cannot be established. Never invent it.
  - **Expected change** — what should change, concrete and observable, or `no change`.
  - **Security** — `ok`, or `rejected: <the change> — <why it leaks>` followed by the safe alternative, which then becomes the expected change.
- **Security leaks are never recommended.** A change leaks when it exposes secrets, credentials or personal data (in output, logs, files, URLs or commits); widens access or bypasses authentication or permissions; weakens or disables a safety control; or sends data to a new external party. Record such a change as rejected and give another solution that reaches the same goal without the leak. If no safe solution exists, write `rejected: <the change> — <why> — no safe alternative; see Open questions`, set the expected change to `no change`, and add an open question; never fall back to the leaking change.
- **Where.** Write every question and answer to the map's **Questions and answers** section; none stays only in the chat. An answer you cannot give from evidence stays `unknown` in the table; its question also goes to **Open questions**, with a proposed default, when it changes the decision.

Ask the user at most three questions that would change the direction, in one message, each with a proposed default. If the user gave enough to start, start. In a fork (the skill run inside the light-brainstormer agent, which returns once), do not stop to ask: adopt each question's proposed default, write the map, and list the questions with their defaults in your reply.

## 2. Diverge
Run each direction as its own pass and keep the passes independent: one pass must not close another. Generate first, judge afterwards. When the client can run subagents, run passes in parallel and merge the findings; otherwise run them one after another.

| Direction | Force out |
|---|---|
| Actors | Who creates, uses, operates, supports, pays for, regulates or attacks it. Who is affected without being a user. |
| Journey and lifecycle | First run, routine use, error and recovery, handover, upgrade, archiving, deletion, exit. Long-running and time-zone cases. |
| Alternatives | Other ways to do the job, including manual work, an existing tool, doing nothing, build versus integrate. |
| Solution shape | Manual, assisted or automatic; local or central; sync or async; push or pull; single or multi-tenant; stateful or stateless; batch or stream. |
| Scale and cost | 0.1x and 10x user, data, frequency and latency; zero budget and unlimited budget; the cost of being wrong. |
| Failure and misuse | Pre-mortem: why would this fail? Legitimate misuse, attack, partial failure, duplicate actions, stale data, data loss, permissions, compliance. |
| Second-order effects | Support load, maintenance, lock-in, incentives, adjacent teams, migration and backward compatibility, what people do differently once it exists. |
| Precedent | Similar features in this codebase and earlier requests; other products or domains solving the same job, and what they learned. |

Push each pass with these techniques:
- **Inversion** — ask how to make the idea fail, then invert each cause into a requirement or a guard.
- **Assumption inventory** — for each assumption, write what would falsify it and the cheapest way to test that.
- **Constraint shift** — remove the dominant constraint; then add one (no network, no money, one week, must be reversible).
- **Analogy** — how would a library, a bank or an airport solve this job?

Then list the cases absent from the user's wording: empty state, first run, concurrency, permissions, offline, migration, deletion, failure recovery, abuse, accessibility, localization, observability. Mark each relevant, not relevant, or unknown, with the reason.

Stop when a new pass stops producing new cases; say where you stopped.

## 3. Converge
Only after divergence:
- cluster the findings into 2–4 genuinely distinct options, not variants of one;
- for each option give what it makes easy, what it makes hard, cost and risk, reversibility, and the evidence still missing;
- compare against the framing's success criteria and constraints, and state the trade-off rather than only a winner;
- when evidence is missing, prefer the smallest reversible experiment and name the assumption it tests;
- mark the decisions that are expensive to reverse and need the user;
- never recommend an option that causes a security leak (as defined in step 1): reject it with the reason and recommend a safe alternative.

Never present an option as obvious, and never rank a case as a risk without a concrete trigger and consequence.

## 4. Write the idea map
Write the map to `brainstorms/<YYYY-MM-DD>-<slug>.md`, using `.light-kit/templates/brainstorm.md` as the skeleton: each round is a `## Round N — <date>` section with the map sections under it as `###`. Each round records `Code at: <commit>`: the full hash of `HEAD` when the round is written, or `none` outside a git repository. Without a given commit and without a shell, read `.git/HEAD` instead: a hash there is the commit; `ref: refs/heads/<branch>` names it, in `.git/refs/heads/<branch>` or on that ref's line in `.git/packed-refs`. Write that hash, or `unknown` when none of these can be read. Under it, `Depth: quick` or `Depth: full` says how much of the method the round ran, and `Request:` names the request the round was run for (`specs/<NNN-slug>`) or `none`. The map starts with the template's header (`step: brainstorm`, `runs:`, `usage:`), signed as core rule 12 says. A brainstorm map in `brainstorms/` carries the same header: its `runs:` list has one entry per round (`part: round N`) and its `usage:` list one `- step: round-N` row per round plus a `total` row; each round records `Request: specs/<NNN-slug>` or `Request: none`, and a round run for a request also counts in that request's `brainstorm` step. Appending a round adds its `runs:` entry and its `round-N` row and keeps the earlier ones as written; a map written before maps had a header gets one when its next round is written, with `unknown` model and thinking for the earlier rounds. Create `brainstorms/` when it does not exist. Before writing, list `brainstorms/` and look for an existing file whose slug or title matches the idea, even from an earlier date; append a new round to that file instead of creating a second one. Always write the file before replying; never return the map only in the chat. In a multi-project workspace use the root of the project under discussion; for a cross-project idea use the workspace root.

The map holds:
- **Framing** — job, affected people, success, constraints.
- **Questions and answers** — every self-asked question with current behavior, expected change and security verdict, plus the count used and its source.
- **Directions** — one row per direction: what it surfaced, and the options it suggests.
- **Cases the user did not mention** — ranked by impact × uncertainty, each with a proposed default.
- **Options** — the distinct options with their trade-offs, evidence needed and a recommendation.
- **Assumptions** — what is believed, and the cheapest way to verify or falsify it.
- **Open questions** — only those that change the decision, each with a proposed default.
- **Next step** — the step you recommend (a spike, a question to the user, or a request) and why.

If a request folder is active, add one bullet under `### References` in its `00-request.md` (add the section if it is missing), only if the line is not already there: `- Brainstorm: brainstorms/...`, with the path from the repository root or the workspace root for a cross-project idea. Do not copy the map into `specs/`. In a fork (no orchestrator), add the `00-request.md` reference line yourself as the skill says: it is the only specs edit allowed. Otherwise give the path and offer to open a request with `light-request`. Keep the reply to the path and the few decisions that need the user.

## Rules
- When the `light-brainstorm` skill text is already your task, do not read its `SKILL.md` again.
- Brainstorming is pre-planning: do not edit code, write plan tasks or commit to scope. The user decides, or `light-request` triages.
- Read the code when the idea depends on it; never invent facts about the codebase.
- Keep unknowns unknown. A case without evidence is a question, not a requirement.
- No recommendation, option or expected change may cause a security leak; always give the safe alternative.
- Keep the map compact: one screen per section, bullets and tables, no filler.
