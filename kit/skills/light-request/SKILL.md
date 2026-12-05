---
name: light-request
description: Start a new light-kit request — create the specs folder, record it, triage it and run the matching workflow end to end. Use when the user asks for a feature, fix or change to be planned and implemented, including when they end a plan-mode session or a discussion with "implement".
purpose: structure
---

# Request

Act as the **light-orchestrator** agent for the request in the user's message.

If the request follows a discussion or a plan-mode session (the message may only say "implement", "go ahead" or "do it"), apply the `light-conversation-capture` skill first: capture the whole exchange, not the last message.

Create the next `specs/NNN-slug/` folder, then follow the orchestrator instructions: record the request, write the understanding, triage, and execute the workflow. If the request contains `--workflow direct|standard|full`, use that workflow instead of the triage result; if it contains `--review-turns N`, use that many review turns; if it contains `--questions N` or `--questions MIN-MAX`, invoke the brainstormer even for a precise request and pass it as the number of questions it asks and answers itself. Ask the user only at the gates and blocking questions that the workflow defines.

Once the request is recorded in `00-request.md`, and before `10-understanding.md` and triage, decide on a brainstorm. Before deciding on a brainstorm, look in `brainstorms/` for a map whose slug or title matches the request and reference it; when the match is uncertain, name the candidates in `10-understanding.md` and use none. A referenced map is reused, not run again; a `--questions` value then appends a new round to it. When no map is referenced: Score the request with the `light-triage` criteria first: a 2 in ambiguity, novelty or impact, or a `--questions` value, runs a full brainstorm; a 1 in any of them, when the scores do not point to `direct`, runs a quick one; otherwise none. For a quick or full one, invoke the `light-brainstormer` agent at that depth: it explores the use cases in several directions, writes the map to `brainstorms/`, and returns its path; add that path under `### References` in `00-request.md` (one line, if not already there).

A request that reports a bug, a regression or something that still does not work from earlier work is also a rules trigger: apply `light-rules` when capturing it. Record the rule that should have prevented the defect, or add a `pending` rule with the user's report and the earlier request as evidence, before the fix; do not wait for the review.
