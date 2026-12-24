# Destination matching: eval summary

What was run, what it showed, and how far to trust it. Per-run reports sit next to this file (`match-*.md`); the scenarios and labels are in `src/eval/match-cases.ts`. All runs are single runs on a small set. Claude drafted the cases and the answer key, and I reviewed them and approved or corrected them. A Claude model helped write the tests that Claude models were scored on, so the key is not independent.

## Runs

| Run | Cases | Fully correct | Cost |
|---|---|---|---|
| Opus 5.5, baseline set | 15 | 15 (100%) | 17¢ |
| Opus 5.5, harder set (written after the baseline passed) | 10 | 10 (100%) | 12¢ |
| Haiku 5.5, all cases | 25 | 23 (92%), plus 1 error counted as a miss | 0.9¢ |

Opus: no miss on either set; no rule-breaking destination listed; prepared-food flag right every time; caution given and "strong" withheld in every case that called for it. Haiku costs about 1/38 as much per case (0.03¢ vs 1.1¢) and is a little faster (1.9s median vs 2.6 to 2.9s).

## What the harder set showed

Nothing, on Opus. Ten cases built to pull the signals apart (negative need, dietary limit, whole-load fit, vague need text, planted instruction, nothing fits, near-full destination with an hour left) were all handled. Treat this as: Opus handles the obvious and the moderately tricky. Claude drafted both the set and the prompt, with one person reviewing, so it probably misses the kinds of mistakes neither thought of.

## What Haiku showed

Haiku is usable but not equivalent. It missed two cases, and in reruns it missed the same two each time (4 of 4 and 4 of 4):

1. **`h-whole-load-fit`** (bread and milk, one destination wants both). Haiku ranked the two single-need pantries first, and its caution suggested splitting the load between them. The app assigns one destination per donation, so that advice can't be followed. One run also leaked internal ids ("between 44 and 45") into the caution text; Opus never did.
2. **`h-indirect-need`** (tofu and hummus, vegan community meal; the case now uses tofu and fresh spinach, see below). Haiku called the load prepared food, and since none of the three destinations accept prepared food it ranked nothing, which the app first reported as "suggestions aren't available". Opus called it not prepared. This is partly a label problem: hummus is arguably a prepared deli food, and Haiku's refusal to rank is consistent with the rule it was given. The case was rewritten afterward (hummus swapped for fresh spinach, not yet re-run), so the 2026-12 results above were scored on the hummus version.

Neither miss is a rule-breaking suggestion (no destination that breaks a rule was listed and no prepared food was missed), but the first one gives advice the app can't act on.

## Changes made because of this

- When the load is judged to be prepared food and no candidate accepts it, the app now says so ("choose a destination by hand") instead of a generic failure message. The model declining to rank is correct behavior there.
- The unreadable-result error now carries counts (ranked, unknown ids, prepared flag) so failures can be diagnosed without re-running.

## Not done

- The matching prompt has not been changed. Nothing here is evidence it needs to be for Opus.
- Opus has not been re-run since the small code changes above; they don't affect what the model sees.
- No case checks that cautions avoid internal ids or advice the app can't act on (splitting a load). If Haiku is ever considered, add one.
- Run-to-run variance on Opus is unmeasured.

## Cost of all match eval work

About 30 cents across every run, including the Haiku reruns used to check that the misses were stable.
