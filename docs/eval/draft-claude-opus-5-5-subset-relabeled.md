# Draft eval: claude-opus-5-5

Run on 2026-12-19. 2 hand-labeled scenarios. See `src/eval/draft-cases.ts` for the scenarios and checks. Code-graded: facts against the data, invented times and phone numbers, pronouns, signature, length, markdown, promised arrival times, and per-scenario patterns. Tone is not graded; read the drafts in `eval-results/`.

| Metric | Result |
|---|---|
| model | claude-opus-5-5 |
| cases | 2 |
| errored | 0 |
| fullyClean | 50% (1/2) |
| failed_facts | 0 |
| failed_items | 0 |
| failed_quantities | 0 |
| failed_invented | 0 |
| failed_pronouns | 0 |
| failed_signed | 0 |
| failed_length | 1 |
| failed_markdown | 0 |
| failed_noEta | 0 |
| failed_scenario | 0 |
| meanWords | 94 |

| Cost and speed | |
|---|---|
| inputTokens | 2718 |
| outputTokens | 580 |
| costUsd | 0.022 |
| costPerCaseUsd | 0.0112 |
| medianSeconds | 3.5 |
| p90Seconds | 3.5 |

## Misses

### dest-ambient  [dest, invention]
- checks: Shelf-stable load: no invented cold-storage need.
- length: subject is 71 characters
- subject: Incoming load: 20 cases canned beans (600 lbs) from Maple Street Bakery
- draft:
  > Hi Terry,
  > 
  > A load is on its way to Northside Pantry from Maple Street Bakery:
  > 
  > - Canned beans: 20 cases
  > 
  > Total weight: 600 lbs
  > 
  > Storage: everything is ambient, so no fridge or freezer space is needed on arrival.
  > 
  > Riley Brandt is bringing it in Van 1. You can reach Riley at (509) 555-0161. Pickup is scheduled for Fri 4:30 PM to Fri 6:00 PM, and the load should be delivered by Sat 1:15 AM.
  > 
  > If you cannot receive this delivery, please call the dispatcher as soon as possible.
  > 
  > Thank you,
  > Save the Noms dispatch
