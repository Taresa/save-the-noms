# Donation intake: eval summary

The intake reader turns a donor's free-text message into structured items (what, how much, how it must be stored, how fast it spoils). A person always reviews the result before anything is saved. This page summarizes how it was measured and what changed. Cases live in `src/eval/intake-cases.ts`; per-run detail is in the other files in this folder.

## What was measured

63 hand-labeled messages in total. The first round used 45: 32 original cases and 13 held-out cases. Rounds 2 and 3 added 11 and 7. Held-out means they were written after the first run, once the failure patterns were known, and were scored with the old prompt before the prompt was changed. Where a careful person could reasonably answer two ways, both answers are accepted.

The most important number is **unsafe-direction errors**: food labeled less cold or less perishable than it really is. It was **0 in every run**, for both models.

## Results

| Run | Cases | Fully correct |
|---|---|---|
| Opus 5.5, original prompt | 32 original | 88% (28/32) |
| Haiku 5.5, original prompt | 32 original | 78% (25/32) |
| Haiku 5.5, original prompt | 13 held-out | 62% (8/13) |
| Haiku 5.5, **new prompt** | all 45 | **91% (41/45)** |
| Opus 5.5, **new prompt** | 13 held-out | **100% (13/13)** |
| Opus 5.5, **new prompt** | 5 cases it or Haiku had missed | 80% (4/5) |

With the new prompt, Haiku scores 94% (30/32) on the original cases and 85% (11/13) on the held-out ones.

Cost for all cases: about $0.016 on Haiku 5.5 and roughly $0.013 per case on Opus 5.5 (about 40 times more). Median response time is about 1.7 seconds on Haiku and 3 seconds on Opus.

## What went wrong, and the fix

- **Haiku repeated a combined weight on every item.** "400 lbs apples and squash" became 400 lbs of each, doubling the load. It also returned 0 lbs for a vague item and lumped several foods into one line.
- **Opus sometimes merged foods** ("Yogurt and milk") and marked frozen ice cream as spoiling within a day when the donor said it was urgent.
- **The fix** was three prompt rules: split a combined weight across items so they add up, never combine different foods into one item or return zero pounds, and treat a stated pickup time as the ready time. Stated-weight accuracy on Haiku went from 57% to 100%.

## Round 2: combined counts

Haiku still double-counted when one count covered several foods ("10 trays of rolls and muffins"). I added 11 fresh cases (tagged `holdout2`), scored them on the round-1 prompt, then extended the prompt rule from combined weights to combined counts.

| Run | Cases | Fully correct |
|---|---|---|
| Haiku 5.5, round-1 prompt | 11 fresh | 82% (9/11) |
| Haiku 5.5, round-2 prompt | all 56 | 91% (51/56) |

Result: the double-counting is gone, but the fix **overcorrects**. On "3 pallets of canned corn and peas" it split the count into 1.5 pallets each and then also halved the weight, so each item came out at 525 lbs. A pallet is about 700 lbs, so the real total is about 2,100 lbs and Haiku reported about 1,050. "10 trays of rolls and muffins" had the same problem (25 lbs each, about half of the real total). Undercounting is arguably worse than double-counting, because a truck would look emptier than it is.

I stopped tuning there. The fresh set has now been seen twice, so it can no longer measure a third change fairly.

Suggested next step: stop asking the model to do the split arithmetic. Have it return each item's quantity and a weight per unit, and compute the item's total weight in code. That removes the halving and double-counting by construction. It needs a new set of fresh cases to confirm.

**Opus 5.5 on the same 11 fresh cases, round-2 prompt: 82% (9/11), with every weight in range (17/17).** It neither double-counted nor halved. Its two misses were both spoilage labels in the cautious direction: butter marked as spoiling within a day, and frozen ice cream and berries marked the same way when the donor said "need it picked up ASAP before it melts". The same urgency-looks-like-perishable pattern showed up earlier on the original frozen-and-urgent case, so it is a recurring Opus habit and not a one-off. Since Opus is the default model, the shipped configuration does not have the weight problem. The weight-per-unit change matters only if we switch to Haiku for cost.

## Round 3: urgent wording on frozen and shelf-stable food

Opus sometimes read "ASAP" or "before it melts" as a sign that food spoils fast, and labeled frozen goods "spoils within a day". This is wrong, but in the cautious direction. It had shown up on two separate cases (the original ice-cream case and a fresh berries-and-ice-cream case).

I added 7 fresh cases (`holdout3`): five frozen or shelf-stable with urgent wording, and two guards where the food really is perishable and urgent (cooked pasta left out since lunch, milk expiring tonight). I scored them on the current prompt, then added one rule: urgency describes how soon the donor needs pickup, not how fast food spoils, so frozen and shelf-stable food stays "low" unless the donor says it was left out, thawed, or lost cooling.

| Opus 5.5 | Cases | Fully correct |
|---|---|---|
| Before the rule | 7 fresh | 86% (6/7) |
| After the rule | 7 fresh | **100% (7/7)** |
| After the rule, regression check | 9 earlier frozen, thawed, urgent cases | 89% (8/9), spoilage labels 15/15 |

Both guards stayed at "spoils within a day". The two earlier cases that had the habit (original ice-cream case and the berries case) are now correct, and the thawed-chicken and freezer-failure cases stayed cautious. The habit only reproduced once in the 7 fresh cases, so this set can show only a small effect.

The one regression-check miss is not from this rule: `banquet-hot` splits "pasta and chicken" into two items (the round-1 "one entry per food" rule), which the older answer key counts as wrong, and it read "still hot at 8:30" as a future ready time (the model asked about exactly that; it read it the other way in the first run). Both labels are left unchanged.

Cost: about 33 cents.

## What is still wrong

- Haiku's handling of a **combined count** ("5 cases of cheese and deli meat") is still unreliable: it either repeats the whole amount on each item or, after the round-2 rule, splits the weight twice. See Round 2.
- Opus's urgent-frozen habit is fixed on the cases tested (Round 3), but the evidence is 7 fresh cases plus a 9-case spot check. It has not been re-run on all 56.
- Two answer-key entries are known to disagree with current behavior: `h-pizza-late` (weight range too low for the prompt's own tray-weight rule) and `banquet-hot` (expects one combined item and an unambiguous ready time).
- Haiku dropped the salad in one case that it had passed before. That may be run-to-run variation rather than the prompt change, and one run can't tell.

## Limits of this evidence

- Claude drafted the cases and the answer key, and I reviewed them and approved or corrected them. A Claude model helped write the tests that Claude models were scored on, so the key is not independent. Independent labels would be stronger.
- 63 cases is small. A difference of one or two cases is within noise.
- The held-out cases were written knowing the failure patterns, so they are less independent than truly blind ones.
- One label is questionable: for "10 trays of pizza" the key allows up to 130 lbs, while the prompt's own rule (about 15 lbs a tray) gives 150, which is what Haiku returned. I left the label unchanged rather than adjust it after seeing the result.
- Opus was **not** re-run on all 45 cases with the new prompt, only on the 13 held-out cases and 5 earlier misses. The other 27 are untested on Opus since the prompt changed.
- Each case was run once. The model's answers vary slightly between runs.

## Model choice

Haiku 5.5 matches or beats Opus 5.5 on the safety-critical fields at a fraction of the cost, and its remaining weakness is weights on combined counts. Opus is currently the default in the code (`INTAKE_MODEL`). Switching to Haiku is a one-line change once its weight handling is fixed and re-checked on fresh cases.
