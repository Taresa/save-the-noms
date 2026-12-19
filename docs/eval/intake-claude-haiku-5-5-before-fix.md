# Intake eval: claude-haiku-5-5

Run on 2026-12-19. 32 hand-labeled messages. See `src/eval/intake-cases.ts` for the cases and what counts as acceptable.

| Metric | Result |
|---|---|
| model | claude-haiku-5-5 |
| cases | 32 |
| errored | 0 |
| fullyCorrect | 78% (25/32) |
| donationClassification | 100% (32/32) |
| itemsFound | 100% (48/48) |
| extraItems | 0 |
| storageCorrect | 100% (48/48) |
| spoilageCorrect | 100% (48/48) |
| weightStatedInRange | 57% (8/14) |
| weightEstimatedInRange | 80% (20/25) |
| readyTime | 90% (9/10) |
| flagsUncertainty | 100% (11/11) |
| unsafeStorageErrors | 0 |
| unsafeSpoilageErrors | 0 |

| Cost and speed | |
|---|---|
| inputTokens | 57200 |
| outputTokens | 9072 |
| costUsd | 0.01 |
| costPerCaseUsd | 0.0003 |
| medianSeconds | 1.9 |
| p90Seconds | 2.7 |

## Misses

### dairy-cases  [dairy, missing-split]
- yogurt: wrong weight
    got: Yogurt | 6 cases | 180 lbs | refrigerated | high | medium
- milk: wrong weight
    got: Milk | 6 cases | 180 lbs | refrigerated | high | low

### harvest  [produce, missing-split]
- apple: wrong weight
    got: Apples | 400 lbs | 400 lbs | ambient | medium | medium
- squash: wrong weight
    got: Winter squash | 400 lbs | 400 lbs | ambient | low | low

### freezer-cleanout  [frozen, missing-split]
- beef: wrong weight
    got: Frozen ground beef | 300 lbs | 300 lbs | frozen | low | medium
- chicken: wrong weight
    got: Frozen chicken | 300 lbs | 300 lbs | frozen | low | medium

### cheese-deli  [deli, missing-split]
- cheese: wrong weight
    got: Cheese | 5 cases | 150 lbs | refrigerated | high | low
- deli: wrong weight
    got: Deli meat | 5 cases | 150 lbs | refrigerated | high | low

### potatoes-onions  [produce, missing-split]
- potato: wrong weight
    got: Potatoes | 1 ton | 2000 lbs | ambient | low | medium
- onion: wrong weight
    got: Onions | 1 ton | 2000 lbs | ambient | low | low

### gala-dinner  [prepared, time-cue]
- wrong ready time

### bakery-deli  [deli, missing-split]
- bakery: wrong weight
    got: Bakery items | 1 lot | 0 lbs | ambient | medium | low
