# Intake eval: claude-opus-5-5

Run on 2026-12-19. 32 hand-labeled messages. See `src/eval/intake-cases.ts` for the cases and what counts as acceptable.

| Metric | Result |
|---|---|
| model | claude-opus-5-5 |
| cases | 32 |
| errored | 0 |
| fullyCorrect | 88% (28/32) |
| donationClassification | 100% (32/32) |
| itemsFound | 94% (45/48) |
| extraItems | 0 |
| storageCorrect | 98% (44/45) |
| spoilageCorrect | 96% (43/45) |
| weightStatedInRange | 100% (14/14) |
| weightEstimatedInRange | 91% (20/22) |
| readyTime | 100% (10/10) |
| flagsUncertainty | 100% (11/11) |
| unsafeStorageErrors | 0 |
| unsafeSpoilageErrors | 0 |

| Cost and speed | |
|---|---|
| inputTokens | 57200 |
| outputTokens | 9390 |
| costUsd | 0.417 |
| costPerCaseUsd | 0.013 |
| medianSeconds | 3.2 |
| p90Seconds | 5 |

## Misses

### dairy-cases  [dairy, missing-split]
- yogurt: wrong weight
    got: Yogurt and milk | 6 cases | 180 lbs | refrigerated | high | medium
- missing item: milk

### cheese-deli  [deli, missing-split]
- cheese: wrong weight
    got: Cheese and deli meat | 5 cases | 150 lbs | refrigerated | high | medium
- missing item: deli

### ice-cream-veg  [frozen, urgent, missing-split]
- ice cream: wrong spoilage
    got: Ice cream | 100 lbs | 100 lbs | frozen | high | low

### bakery-deli  [deli, missing-split]
- bakery: wrong storage, spoilage
    got: Bakery and deli items (mixed) | 10 trays | 125 lbs | refrigerated | high | low
- missing item: deli
