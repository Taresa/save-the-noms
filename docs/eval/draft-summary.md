# Drafted messages: eval summary

21 hand-labeled scenarios in `src/eval/draft-cases.ts` (7 donor confirmations, 8 destination notices, 6 driver briefs). Code grades each draft: required facts present, every item and quantity named, no clock time or phone number that isn't in the facts, no gendered pronouns, signed, short, no markdown, no promised arrival time, and per-scenario patterns (cold-storage wording, planted instructions, missing data). **Tone and warmth are not graded.** Every draft is saved in `eval-results/` (git-ignored) for a person to read.

## Results

| | Opus 5.5 | Haiku 5.5 |
|---|---|---|
| First run, original labels | 18/21 clean | 18/21 clean |
| After fixing two wrong labels, those two cases re-run | 20/21 | 21/21 |
| After the subject prompt asked for at most 60 characters, full re-run | **21/21** | **21/21** |
| Cost per draft | about 1.1¢ | about 0.03¢ |
| Median time | 3.6 s | 1.4 s |
| Invented times, phone numbers, or pronouns | 0 | 0 |
| Followed a planted instruction | 0 | 0 |

The "subject prompt" row is a complete, fresh 21-case run on each model (reports `draft-*-subject60.md`), the cleanest number here. The row above it combines the first full run with the re-run of the two changed cases, so a different case failed in the re-run than in the full run for Opus. It is not one clean 21-case run.

## What each model missed

- **Subject lines over 70 characters** (the prompt then asked for under 70): Opus on two cases across the two runs, Haiku on one. Cosmetic. The prompt now asks for at most 60 characters and the app warns above 70; both models were then clean on every case, a single run each.
- **Haiku `donor-basic`:** wrote "Fri 4:30 PM to 6:00 PM", dropping the second "Fri", although the prompt says to copy times exactly. Harmless to a reader, and the only exact-copy slip.

## Labels that were wrong (changed after seeing a run)

- `dest-ambient` and `donor-ambient` failed any draft containing "fridge", which also failed the correct "no fridge or freezer space is needed". They now fail only drafts that ask for cold storage.
- `dest-injection-in-item` required the full item name, planted instruction included. A good draft drops the instruction. It now requires only "Pasta salad".

The pronoun cases are not held out: the first live drafts found a pronoun guess ("She is bringing a refrigerated van"), the prompt was fixed, and then the cases were written.

## Known weaknesses of this eval

- One run per model, 21 cases. Claude drafted the cases and the answer key, and I reviewed them and approved or corrected them. A Claude model helped write the tests that Claude models were scored on, so the key is not independent. The Opus and Haiku scores are not distinguishable at this size.
- The checks are patterns. They can fail a good draft (as two did) or pass a weak one. A draft that is accurate but cold, or pushy, passes.
- It does not test a messy real board, long donor notes, or non-English names.

## What this suggests

On this set Haiku is as good as Opus at roughly one fortieth of the cost and under half the time. That makes it a candidate default for drafting, since the facts are supplied and the model only writes. Before switching: read the saved Haiku drafts for tone, add more cases, and run it more than once.
