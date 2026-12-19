# Match eval: claude-haiku-5-5

Run on 2026-12-19. 25 hand-labeled scenarios. See `src/eval/match-cases.ts` for the scenarios and what counts as acceptable.

| Metric | Result |
|---|---|
| model | claude-haiku-5-5 |
| cases | 25 |
| errored | 1 |
| fullyCorrect | 92% (23/25) |
| topChoiceAcceptable | 92% (23/25) |
| ruleBreakingSuggestionsListed | 0 |
| preparedFoodFlagCorrect | 100% (24/24) |
| preparedFoodMissed | 0 |
| cautionWhenNeeded | 100% (4/4) |
| notOverconfidentWhenAllWeak | 100% (2/2) |
| entriesRemovedByCode | 2 |

| Cost and speed | |
|---|---|
| inputTokens | 41570 |
| outputTokens | 8710 |
| costUsd | 0.009 |
| costPerCaseUsd | 0.0003 |
| medianSeconds | 1.9 |
| p90Seconds | 4.1 |

## Misses

### h-whole-load-fit  [hard, need]
- checks: The load is bread and milk and goes to one place. Only the farther pantry wants both, and there is a day and a half of time.
- top choice not acceptable (acceptable: Valley Neighbors Pantry)
- got: Hillyard Bread Shelf (strong) > Dairy Co-op Pantry (strong) > Valley Neighbors Pantry (reasonable) | caution: Consider splitting the load between 44 and 45 by item, since no single destination was listed as needing the full mix apart from 46, and 36 hours remain so the longer trip to 46 is not a safety concern.

### h-indirect-need  [hard, need]
- checks: Tofu and hummus: the stated need never says tofu, but a vegan meal is the natural home. The meat-short pantry is the wrong fit.
- ERROR: unreadable: The model returned no usable destinations.
