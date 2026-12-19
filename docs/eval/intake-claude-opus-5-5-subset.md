# Intake eval: claude-opus-5-5

Run on 2026-12-19. 9 hand-labeled messages. See `src/eval/intake-cases.ts` for the cases and what counts as acceptable.

| Metric | Result |
|---|---|
| model | claude-opus-5-5 |
| cases | 9 |
| errored | 0 |
| fullyCorrect | 89% (8/9) |
| donationClassification | 100% (9/9) |
| itemsFound | 100% (15/15) |
| extraItems | 1 |
| storageCorrect | 100% (15/15) |
| spoilageCorrect | 100% (15/15) |
| weightStatedInRange | 100% (11/11) |
| weightEstimatedInRange | 50% (1/2) |
| readyTime | 67% (2/3) |
| flagsUncertainty | 100% (1/1) |
| unsafeStorageErrors | 0 |
| unsafeSpoilageErrors | 0 |

| Cost and speed | |
|---|---|
| inputTokens | 19836 |
| outputTokens | 2920 |
| costUsd | 0.138 |
| costPerCaseUsd | 0.0153 |
| medianSeconds | 2.8 |
| p90Seconds | 5.6 |

## Misses

### banquet-hot  [prepared, urgent]
- pasta: wrong weight
    got: Pasta | 6 half trays | 60 lbs | refrigerated | high | medium
- extra items: Chicken
- wrong ready time
