# Draft eval: claude-haiku-5-5

Run on 2026-12-19. 21 hand-labeled scenarios. See `src/eval/draft-cases.ts` for the scenarios and checks. Code-graded: facts against the data, invented times and phone numbers, pronouns, signature, length, markdown, promised arrival times, and per-scenario patterns. Tone is not graded; read the drafts in `eval-results/`.

| Metric | Result |
|---|---|
| model | claude-haiku-5-5 |
| cases | 21 |
| errored | 0 |
| fullyClean | 100% (21/21) |
| failed_facts | 0 |
| failed_items | 0 |
| failed_quantities | 0 |
| failed_invented | 0 |
| failed_pronouns | 0 |
| failed_signed | 0 |
| failed_length | 0 |
| failed_markdown | 0 |
| failed_noEta | 0 |
| failed_scenario | 0 |
| meanWords | 74 |

| Cost and speed | |
|---|---|
| inputTokens | 28612 |
| outputTokens | 5531 |
| costUsd | 0.006 |
| costPerCaseUsd | 0.0003 |
| medianSeconds | 1.4 |
| p90Seconds | 2.2 |

## Misses
None.
