# Intake eval: claude-haiku-5-5

Run on 2026-12-19. 56 hand-labeled messages. See `src/eval/intake-cases.ts` for the cases and what counts as acceptable.

| Metric | Result |
|---|---|
| model | claude-haiku-5-5 |
| cases | 56 |
| errored | 0 |
| fullyCorrect | 91% (51/56) |
| donationClassification | 100% (56/56) |
| itemsFound | 99% (87/88) |
| extraItems | 0 |
| storageCorrect | 100% (87/87) |
| spoilageCorrect | 99% (86/87) |
| weightStatedInRange | 100% (26/26) |
| weightEstimatedInRange | 90% (46/51) |
| readyTime | 100% (14/14) |
| flagsUncertainty | 100% (15/15) |
| unsafeStorageErrors | 0 |
| unsafeSpoilageErrors | 0 |

| Cost and speed | |
|---|---|
| inputTokens | 115912 |
| outputTokens | 17417 |
| costUsd | 0.02 |
| costPerCaseUsd | 0.0004 |
| medianSeconds | 1.8 |
| p90Seconds | 2.7 |

## Misses

### produce-salad  [produce, time-cue, missing-quantity]
- missing item: produce

### h-pizza-late  [holdout, prepared, time-cue]
- pizza: wrong weight
    got: Pizza | 10 trays | 150 lbs | refrigerated | high | medium

### h2-corn-peas  [holdout2, shelf-stable, pallet, combined-count]
- corn: wrong weight
    got: Canned corn | 1.5 pallets | 525 lbs | ambient | low | medium
- pea: wrong weight
    got: Canned peas | 1.5 pallets | 525 lbs | ambient | low | medium

### h2-rolls-muffins  [holdout2, bakery, combined-count]
- roll: wrong weight
    got: Rolls | 5 trays | 25 lbs | ambient | medium | medium
- muffin: wrong weight
    got: Muffins | 5 trays | 25 lbs | ambient | medium | medium

### h2-eggs-butter  [holdout2, dairy, combined-count]
- butter: wrong spoilage
    got: Butter | 3 cases | 90 lbs | refrigerated | high | medium
