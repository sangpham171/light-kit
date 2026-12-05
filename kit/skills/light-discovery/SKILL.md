---
name: light-discovery
description: Explore the codebase and context for a request and write 20-discovery.md.
purpose: compensation
---

# Discovery

Goal: learn what exists before deciding what to build.

0. Read `.light-kit/project-profile.md` and `.light-kit/codebase-map.md` if they exist; start from them instead of re-exploring from scratch.
1. When `00-request.md` references a brainstorm map, cite its sections instead of restating them, take only the options the user chose, verify each reused fact against the current code, and write only what is new or changed. For a reused map, the orchestrator runs `git diff --name-only <Code at>..HEAD -- <files the map cites>` and passes the changed files on; only those are read again, and a map whose `Code at:` is missing, `none`, `unknown` or no longer in the history is verified in full. The map's Precedent row and code facts are your starting point: open only the earlier requests and files it did not cover. `20-discovery.md` is still written, short: what you verified and the gaps.
2. Search earlier requests for the same, similar or related work. List `specs/` and judge each folder by its name alone; open only the candidates that look relevant, from the end backwards: `60-conclusion.md` says what it settled, `50-implementation.md` adds detail only when you need it, and `20-discovery.md` shows what it already explored. Open the other artifacts only when a specific question sends you there.
3. Treat earlier artifacts as leads, not facts: they may be stale. Verify what you take from them against the current code and the project profile.
4. Find code, tests, docs and ADRs related to the request. Prefer reusing existing utilities over proposing new ones.
5. Note conventions that apply (naming, layering, error handling, test style).
6. List constraints (compatibility, performance, security, deadlines) and unknowns.
7. Write `20-discovery.md` using the template: *Prior requests*, *Relevant code*, *Conventions*, *Constraints*, *Reuse candidates*, *Unknowns / risks*.

Cite file paths. Mark anything you did not verify as an assumption.
