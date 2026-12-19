# Intake eval: claude-opus-5-5

Run on 2026-12-19. 11 hand-labeled messages. See `src/eval/intake-cases.ts` for the cases and what counts as acceptable.

| Metric | Result |
|---|---|
| model | claude-opus-5-5 |
| cases | 11 |
| errored | 0 |
| fullyCorrect | 82% (9/11) |
| donationClassification | 100% (11/11) |
| itemsFound | 100% (19/19) |
| extraItems | 0 |
| storageCorrect | 100% (19/19) |
| spoilageCorrect | 84% (16/19) |
| weightStatedInRange | 100% (2/2) |
| weightEstimatedInRange | 100% (17/17) |
| readyTime | 100% (2/2) |
| flagsUncertainty | n/a |
| unsafeStorageErrors | 0 |
| unsafeSpoilageErrors | 0 |

| Cost and speed | |
|---|---|
| inputTokens | 22718 |
| outputTokens | 3468 |
| costUsd | 0.16 |
| costPerCaseUsd | 0.0146 |
| medianSeconds | 3.3 |
| p90Seconds | 4 |

## Misses

### h2-eggs-butter  [holdout2, dairy, combined-count]
- butter: wrong spoilage
    got: Butter | 3 cases | 90 lbs | refrigerated | high | medium

### h2-berries-icecream  [holdout2, frozen, urgent, combined-weight]
- ice cream: wrong spoilage
    got: Ice cream | 40 lbs | 40 lbs | frozen | high | medium
- berr: wrong spoilage
    got: Frozen berries | 40 lbs | 40 lbs | frozen | high | medium
