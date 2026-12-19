# Intake eval: claude-haiku-5-5

Run on 2026-12-19. 13 hand-labeled messages. See `src/eval/intake-cases.ts` for the cases and what counts as acceptable.

| Metric | Result |
|---|---|
| model | claude-haiku-5-5 |
| cases | 13 |
| errored | 0 |
| fullyCorrect | 62% (8/13) |
| donationClassification | 100% (13/13) |
| itemsFound | 81% (17/21) |
| extraItems | 0 |
| storageCorrect | 100% (17/17) |
| spoilageCorrect | 100% (17/17) |
| weightStatedInRange | 71% (5/7) |
| weightEstimatedInRange | 56% (5/9) |
| readyTime | 100% (2/2) |
| flagsUncertainty | 100% (4/4) |
| unsafeStorageErrors | 0 |
| unsafeSpoilageErrors | 0 |

| Cost and speed | |
|---|---|
| inputTokens | 23214 |
| outputTokens | 3174 |
| costUsd | 0.004 |
| costPerCaseUsd | 0.0003 |
| medianSeconds | 1.5 |
| p90Seconds | 2.1 |

## Misses

### h-canned-half-pallet  [holdout, shelf-stable, pallet, missing-split]
- tomato: wrong weight
    got: Canned tomatoes | 0.5 pallet | 350 lbs | ambient | low | medium
- bean: wrong weight
    got: Canned beans | 0.5 pallet | 350 lbs | ambient | low | low

### h-bread-three  [holdout, bakery, missing-split]
- bread: wrong weight
    got: Bread, bagels and tortillas | 300 lbs | 300 lbs | ambient | medium | high
- missing item: bagel
- missing item: tortilla

### h-frozen-seafood  [holdout, frozen, missing-split]
- shrimp: wrong weight
    got: Frozen shrimp and frozen salmon fillets (combined) | 120 lbs | 120 lbs | frozen | low | medium
- missing item: salmon

### h-pizza-late  [holdout, prepared, time-cue]
- pizza: wrong weight
    got: Pizza | 10 trays | 150 lbs | refrigerated | high | medium

### h-pastries-cookies  [holdout, bakery, missing-split]
- pastr: wrong weight
    got: Assorted pastries and cookies | 3 boxes | 4 lbs | ambient | medium | low
- missing item: cookie
