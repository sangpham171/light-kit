# Baseline — token use before request 059

Date: 2026-12-02. Counts only: produced by `kit/hooks/usage-report.mjs` and by counting the usage records in local Claude Code session files; no prompt or output text was read into this file.

## Context per model call (Claude Code session records)
| Project | Sessions | Model calls | Median context per call | Calls over 150k | Share of context from those calls | By session length (median context per call) |
|---|---|---|---|---|---|---|
| ai-it-team | 105 | 14,962 | 144k | 47 % | 71 % | <50 calls: 49k (30) · 50–199: 113k (58) · ≥200: 203k (17) |
| light-kit | 30 | 2,280 | 73k | 10 % | 24 % | <50 calls: 50k (10) · 50–199: 86k (20) |

Context per call = input + cache read + cache write of one model call. Long sessions (≥200 calls, often several requests and a `/compact`) re-read about 4× the context of short ones on every call.

## ai-it-team — `usage-report.mjs`
Requests with recorded usage: 119 of 128. Weighted cost is in input-token equivalents: input 1 · cache read 0.1 · cache write 1.25 · output 5.

### Totals

| Tokens | Weighted | Input | Cache read | Cache write | Output |
|---|---|---|---|---|---|
| 2,206,899,836 | 289,209,856 | 30,461,350 | 2,166,527,102 | 1,989,633 | 7,921,751 |

### Share of weighted cost by component

| Input | Cache read | Cache write | Output |
|---|---|---|---|
| 11 % | 75 % | 1 % | 14 % |

### By step

| Step | Tokens | Share of weighted cost |
|---|---|---|
| 00-request | 634,701,300 | 32 % |
| 10-understanding | 42,485,532 | 2 % |
| 20-discovery | 13,730,127 | 1 % |
| 30-design | 73,022,413 | 3 % |
| 40-plan | 110,460,844 | 6 % |
| 50-implementation | 1,215,160,665 | 52 % |
| 60-conclusion | 117,338,955 | 5 % |

### By workflow (medians per request)

| Workflow | Requests | Tokens | Weighted |
|---|---|---|---|
| direct | 28 | 3,924,850 | 490,399 |
| full | 13 | 29,906,851 | 4,442,365 |
| standard | 67 | 12,487,944 | 1,608,349 |
| unknown | 11 | 7,075,513 | 941,371 |

### Context per model call

No request has recorded model calls yet.
Calls are counted by the `token-usage` hook; a request with a step recorded before that shows — (its history is not rebuilt).

### Top requests by weighted cost

| Request | Workflow | Tokens | Weighted | Calls | Context per call |
|---|---|---|---|---|---|
| 126-reference-motion-capture | full | 191,469,742 | 23,897,624 | — | — |
| 117-media-query-agent | full | 105,467,858 | 12,002,499 | — | — |
| 004-no-scaffold-palette | unknown | 11,259,990 | 11,424,662 | — | — |
| 051-workflow-quick-wins | standard | 99,917,635 | 10,504,100 | — | — |
| 088-reference-url-crawl | full | 86,500,401 | 9,698,200 | — | — |
| 118-live-research-query-agent | standard | 85,344,015 | 9,560,770 | — | — |
| 127-static-reference-motion | standard | 59,385,550 | 7,837,829 | — | — |
| 050-workflow-graph-and-optimization | standard | 67,918,698 | 7,567,352 | — | — |
| 082-generated-app-ui-quality | full | 63,996,300 | 7,504,229 | — | — |
| 003-brief-authored-palette | unknown | 7,075,513 | 7,211,889 | — | — |

## light-kit — `usage-report.mjs`
Requests with recorded usage: 38 of 58. Weighted cost is in input-token equivalents: input 1 · cache read 0.1 · cache write 1.25 · output 5.

### Totals

| Tokens | Weighted | Input | Cache read | Cache write | Output |
|---|---|---|---|---|---|
| 176,305,090 | 56,107,345 | 34,026,931 | 140,205,325 | 614,477 | 1,458,357 |

### Share of weighted cost by component

| Input | Cache read | Cache write | Output |
|---|---|---|---|
| 61 % | 25 % | 1 % | 13 % |

### By step

| Step | Tokens | Share of weighted cost |
|---|---|---|
| 00-request | 37,514,165 | 23 % |
| 10-understanding | 2,379,114 | 1 % |
| 20-discovery | 8,644,254 | 14 % |
| 40-plan | 12,960,997 | 4 % |
| 50-implementation | 93,695,528 | 37 % |
| 60-conclusion | 10,620,483 | 2 % |
| conclude | 4,842,981 | 9 % |
| implement | 5,647,568 | 10 % |

### By workflow (medians per request)

| Workflow | Requests | Tokens | Weighted |
|---|---|---|---|
| direct | 16 | 2,381,053 | 482,015 |
| standard | 22 | 5,582,256 | 778,056 |

### Context per model call

No request has recorded model calls yet.
Calls are counted by the `token-usage` hook; a request with a step recorded before that shows — (its history is not rebuilt).

### Top requests by weighted cost

| Request | Workflow | Tokens | Weighted | Calls | Context per call |
|---|---|---|---|---|---|
| 021-copilot-agent-host-usage | standard | 14,420,441 | 14,812,641 | — | — |
| 024-skill-commands | standard | 10,250,197 | 10,461,521 | — | — |
| 023-copilot-model-header | standard | 5,735,806 | 5,875,730 | — | — |
| 022-copilot-cache-read-zero | direct | 2,117,629 | 2,187,809 | — | — |
| 053-usage-record-reconcile | standard | 12,864,715 | 1,829,081 | — | — |
| 040-init-updates-existing-kit | standard | 9,202,614 | 1,357,670 | — | — |
| 058-usage-calls-and-report | standard | 5,767,415 | 1,077,052 | — | — |
| 037-project-rules | standard | 7,057,164 | 1,025,259 | — | — |
| 043-rule-triggers | standard | 6,738,261 | 1,023,011 | — | — |
| 041-dynamic-agent-selection | standard | 6,353,369 | 946,165 | — | — |

## Reading notes
- light-kit's input share (57 %) comes from early Copilot chat-panel sessions, whose record has no cache figures, so cached input is counted as input.
- "Context per model call" in the reports is empty until requests are recorded with this version; the session-record figures above are the baseline for it.
- 059 is measured against: median context per call (ai-it-team 144k, light-kit 73k) and median weighted cost per workflow.
