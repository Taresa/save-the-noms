# Intake eval: claude-opus-5-5

Run on 2026-12-19. 13 hand-labeled messages. See `src/eval/intake-cases.ts` for the cases and what counts as acceptable.

| Metric | Result |
|---|---|
| model | claude-opus-5-5 |
| cases | 13 |
| errored | 0 |
| fullyCorrect | 100% (13/13) |
| donationClassification | 100% (13/13) |
| itemsFound | 100% (21/21) |
| extraItems | 0 |
| storageCorrect | 100% (21/21) |
| spoilageCorrect | 100% (21/21) |
| weightStatedInRange | 100% (10/10) |
| weightEstimatedInRange | 100% (10/10) |
| readyTime | 100% (2/2) |
| flagsUncertainty | 100% (4/4) |
| unsafeStorageErrors | 0 |
| unsafeSpoilageErrors | 0 |

| Cost and speed | |
|---|---|
| inputTokens | 25554 |
| outputTokens | 3492 |
| costUsd | 0.172 |
| costPerCaseUsd | 0.0132 |
| medianSeconds | 2.8 |
| p90Seconds | 3.4 |

## Misses
None.
