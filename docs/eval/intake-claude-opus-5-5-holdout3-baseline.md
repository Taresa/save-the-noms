# Intake eval: claude-opus-5-5

Run on 2026-12-19. 7 hand-labeled messages. See `src/eval/intake-cases.ts` for the cases and what counts as acceptable.

| Metric | Result |
|---|---|
| model | claude-opus-5-5 |
| cases | 7 |
| errored | 0 |
| fullyCorrect | 86% (6/7) |
| donationClassification | 100% (7/7) |
| itemsFound | 100% (10/10) |
| extraItems | 0 |
| storageCorrect | 100% (10/10) |
| spoilageCorrect | 90% (9/10) |
| weightStatedInRange | 100% (8/8) |
| weightEstimatedInRange | 100% (2/2) |
| readyTime | 100% (1/1) |
| flagsUncertainty | 100% (1/1) |
| unsafeStorageErrors | 0 |
| unsafeSpoilageErrors | 0 |

| Cost and speed | |
|---|---|
| inputTokens | 14534 |
| outputTokens | 1724 |
| costUsd | 0.093 |
| costPerCaseUsd | 0.0132 |
| medianSeconds | 2.5 |
| p90Seconds | 2.9 |

## Misses

### h3-wings-compressor  [holdout3, frozen, urgent]
- wing: wrong spoilage
    got: Chicken wings | 60 lbs | 60 lbs | frozen | high | medium
