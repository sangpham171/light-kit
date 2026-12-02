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
| 2,206,955,605 | 289,146,584 | 30,457,033 | 2,166,600,446 | 1,989,633 | 7,908,493 |

### Share of weighted cost by component

| Input | Cache read | Cache write | Output |
|---|---|---|---|
| 11 % | 75 % | 1 % | 14 % |

### By step

| Step | Tokens | Share of weighted cost |
|---|---|---|
| 00-request | 631,672,115 | 32 % |
| 10-understanding | 42,485,532 | 2 % |
| 20-discovery | 13,730,127 | 1 % |
| 30-design | 73,022,413 | 3 % |
| 40-plan | 110,460,844 | 6 % |
| 50-implementation | 1,215,160,665 | 52 % |
| 60-conclusion | 120,423,909 | 5 % |

### By workflow (medians per request)

| Workflow | Requests | Tokens | Weighted |
|---|---|---|---|
| direct | 28 | 4,440,407 | 552,352 |
| full | 13 | 29,906,851 | 4,442,365 |
| standard | 67 | 12,336,238 | 1,607,588 |
| unknown | 11 | 7,075,513 | 941,371 |

### Context per model call

No request has recorded model calls yet.
Calls are counted by the `token-usage` hook from the kit version that records them; earlier requests show — (their history is not rebuilt).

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
| 167,342,651 | 49,858,811 | 28,412,420 | 136,945,273 | 579,447 | 1,405,511 |

### Share of weighted cost by component

| Input | Cache read | Cache write | Output |
|---|---|---|---|
| 57 % | 27 % | 1 % | 14 % |

### By step

| Step | Tokens | Share of weighted cost |
|---|---|---|
| 00-request | 37,514,165 | 26 % |
| 10-understanding | 2,379,114 | 1 % |
| 20-discovery | 8,644,254 | 15 % |
| 40-plan | 9,646,126 | 3 % |
| 50-implementation | 88,047,960 | 30 % |
| 60-conclusion | 10,620,483 | 3 % |
| conclude | 4,842,981 | 10 % |
| implement | 5,647,568 | 12 % |

### By workflow (medians per request)

| Workflow | Requests | Tokens | Weighted |
|---|---|---|---|
| direct | 16 | 2,435,936 | 626,661 |
| standard | 22 | 5,428,706 | 740,288 |

### Context per model call

No request has recorded model calls yet.
Calls are counted by the `token-usage` hook from the kit version that records them; earlier requests show — (their history is not rebuilt).

### Top requests by weighted cost

| Request | Workflow | Tokens | Weighted | Calls | Context per call |
|---|---|---|---|---|---|
| 024-skill-commands | standard | 10,250,197 | 10,461,521 | — | — |
| 021-copilot-agent-host-usage | standard | 8,772,873 | 9,032,693 | — | — |
| 023-copilot-model-header | standard | 5,735,806 | 5,875,730 | — | — |
| 022-copilot-cache-read-zero | direct | 2,117,629 | 2,187,809 | — | — |
| 053-usage-record-reconcile | standard | 12,864,715 | 1,829,081 | — | — |
| 040-init-updates-existing-kit | standard | 9,202,614 | 1,357,670 | — | — |
| 037-project-rules | standard | 7,057,164 | 1,025,259 | — | — |
| 043-rule-triggers | standard | 6,738,261 | 1,023,011 | — | — |
| 041-dynamic-agent-selection | standard | 6,353,369 | 946,165 | — | — |
| 038-tool-log-stop-commit | standard | 6,037,776 | 936,441 | — | — |

## Reading notes
- light-kit's input share (57 %) comes from early Copilot chat-panel sessions, whose record has no cache figures, so cached input is counted as input.
- "Context per model call" in the reports is empty until requests are recorded with this version; the session-record figures above are the baseline for it.
- 059 is measured against: median context per call (ai-it-team 144k, light-kit 73k) and median weighted cost per workflow.
