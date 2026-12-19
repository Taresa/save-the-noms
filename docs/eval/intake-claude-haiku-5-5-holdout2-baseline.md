# Intake eval: claude-haiku-5-5

Run on 2026-12-19. 11 hand-labeled messages. See `src/eval/intake-cases.ts` for the cases and what counts as acceptable.

| Metric | Result |
|---|---|
| model | claude-haiku-5-5 |
| cases | 11 |
| errored | 0 |
| fullyCorrect | 82% (9/11) |
| donationClassification | 100% (11/11) |
| itemsFound | 100% (19/19) |
| extraItems | 0 |
| storageCorrect | 100% (19/19) |
| spoilageCorrect | 95% (18/19) |
| weightStatedInRange | 100% (2/2) |
| weightEstimatedInRange | 76% (13/17) |
| readyTime | 100% (2/2) |
| flagsUncertainty | n/a |
| unsafeStorageErrors | 0 |
| unsafeSpoilageErrors | 0 |

| Cost and speed | |
|---|---|
| inputTokens | 21574 |
| outputTokens | 3884 |
| costUsd | 0.004 |
| costPerCaseUsd | 0.0004 |
| medianSeconds | 2.9 |
| p90Seconds | 4.5 |

## Misses

### h2-rolls-muffins  [holdout2, bakery, combined-count]
- roll: wrong weight
    got: Rolls | 10 trays | 100 lbs | ambient | medium | medium
- muffin: wrong weight
    got: Muffins | 10 trays | 100 lbs | ambient | medium | medium

### h2-eggs-butter  [holdout2, dairy, combined-count]
- egg: wrong weight
    got: Eggs | 6 cases | 180 lbs | refrigerated | high | medium
- butter: wrong spoilage, weight
    got: Butter | 6 cases | 180 lbs | refrigerated | high | medium
