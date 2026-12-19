# What the AI does in this app

Every place a model is used, what it is given, what it returns, what ordinary code decides instead, and how it is checked. Kept short on purpose: if a feature isn't listed here, no model is involved. Numbers come from the reports in [`docs/eval/`](eval/); the summary of the intake rounds is in [`eval/intake-summary.md`](eval/intake-summary.md).

Product context is in [PRODUCT.md](PRODUCT.md). Future ideas are in [../ROADMAP.md](../ROADMAP.md).

## At a glance

| Feature | Status | Who uses it | Model's job | A person decides |
|---|---|---|---|---|
| [Intake reader](#1-intake-reader) | Built | Donor | Turn a free-text message into items, weights, storage, spoilage, and pickup timing | The donor reviews and edits every field before posting |
| [Destination suggestions](#2-destination-suggestions) | Built | Dispatcher | Rank up to three destinations and say why | The dispatcher chooses where the food goes |
| Drafted messages | Not built | Dispatcher | Draft pickup confirmations, delivery notices, driver briefs | A person would review before anything is sent |

Defaults: both built features use `claude-opus-5-5` at low effort. `INTAKE_MODEL` and `MATCH_MODEL` change the model without a code edit.

## What is deliberately not AI

- **Safe-by time** (`src/lib/rules.ts`): a fixed number of hours per spoilage level (the shortest across items wins), doubled for frozen food. Predictable and explainable beats clever here.
- **Whether a driver, vehicle, or destination is allowed**: food handler card, box-truck qualification, vehicle capacity, and cold storage are checked in code when the dispatcher claims or assigns a load. The model cannot bypass them.
- **Which destinations can hold the food**: filtered by storage type before the model sees the list.
- **Distances, weekly volume, and room left at each destination**: computed in code and handed to the model as facts.

## 1. Intake reader

**What the donor sees:** a "Fill in the items from my message" button on the donor form. The form fills in, uncertain items are flagged amber or red with a one-line note, and up to three questions suggest what to confirm with the donor. Editing a flagged field clears its flag.

**Input:** the donor's message (up to 2,000 characters) and the current local time.

**Output:** for each food, a name, quantity and unit, estimated pounds, storage type, spoilage level, a confidence level, and a note when confidence is not high. Also when the food is ready, how long the pickup window is, and the questions.

**Rules the prompt sets:** one entry per distinct food; a combined weight or count is split across foods so nothing is counted twice; unknown weights are estimated from stated rules of thumb and say so; urgency is not spoilage (frozen and shelf-stable food stays low-risk even when the donor says "ASAP"); when unsure about temperature or spoilage, pick the safer answer and lower the confidence.

**What code does around it:** the message is treated as untrusted data (instructions inside it are ignored); pickup times snap to the form's dropdown choices; a daily cap stops runaway spend; an AI failure shows a plain message and the manual form still works.

**Human checkpoint:** nothing is saved until the donor posts. The app compares the final items with what the model proposed and logs "accepted" or "edited".

**Evaluation:** 57 hand-labeled messages in `src/eval/intake-cases.ts`, including cases written after seeing earlier misses (held out before each prompt change). Original prompt on the first 32: Opus 88%, Haiku 78%, with no errors in the unsafe direction (food labeled less cold or less perishable than it is). Three rounds of prompt fixes followed, each scored on fresh cases first. Details, costs, and caveats are in the [summary](eval/intake-summary.md).

**Known limits:** Opus has not been re-run on every case since the last prompt changes. Haiku (about 40 times cheaper) miscounts combined quantities. The answer key is one person's judgment and two entries are known to disagree with current behavior.

**Cost and speed:** about 1.3¢ per message on Opus.

## 2. Destination suggestions

**What the dispatcher sees:** a "Suggest destinations" button next to the destination dropdown, on both the claim form and the set-destination form. It shows up to three ranked options, each with a fit rating (strong, reasonable, weak), a one- or two-sentence reason, and an optional caution. "Use this" fills in the dropdown; it never submits for the dispatcher.

**Input:** the structured donation (items, total pounds, strictest storage, hours left before the food should be delivered) and a list of candidate destinations with distance in miles, weekly capacity, pounds received in the last 7 days, whether they accept prepared food, and their stated need. The donor's original message is not sent.

**Output:** a ranked list with a fit and a reason for each, a caution, and whether the load contains prepared food.

**What the prompt asks it to weigh, in order:** time left, match with the destination's stated need, room under weekly capacity (and spreading load around), whether the food suits the place, and then distance. The warehouse is the fallback, not the default.

**What code enforces:**
- Destinations that can't hold the food at the right temperature are removed before the model is called.
- The model can only name destinations from the list it was given.
- If the model says the load contains prepared food, destinations that don't accept it are removed from its answer.
- A daily cap applies, and if the AI is unavailable the dropdown works as before.

**Human checkpoint:** the dispatcher picks and submits. Choosing the top suggestion is logged as "accepted"; choosing anything else is logged as "edited".

**Evaluation:** 15 baseline scenarios plus 10 harder ones in `src/eval/match-cases.ts`. The harder set (negative needs, a dietary limit, whole-load fit, vague claims, planted instructions, nothing fitting) was written after the baseline scored 15 of 15, because that set turned out too easy to tell us much. Opus 5.5 scored 15 of 15 on the baseline and 10 of 10 on the harder set, so neither set has found a weakness in it yet. Haiku 5.5, about 38 times cheaper, scored 23 of 25 and missed the same two cases on every rerun, including one where it advised splitting a load the app can't split. Details and caveats: [summary](eval/match-summary.md).

**Known limits:** one-run results on small sets labeled by the same person who wrote the prompt. Distance is straight-line, not drive time. The matcher knows nothing about whether a destination is open or has staff right now (see "Destination confirmation" in the roadmap).

**Cost and speed:** about 1.1¢ per suggestion on Opus, 2 to 5 seconds.

## 3. Drafted messages (not built)

Planned: draft a pickup confirmation to the donor, a delivery notice to the destination, and a driver brief, all shown to a person for review before anything would be sent. Real sending is a non-goal for v1, so this would produce drafts only.

## Shared controls

| Control | How it works |
|---|---|
| Human in the loop | No model output changes the database by itself. The donor posts, or the dispatcher submits. |
| Prompt-injection defense | Donor and destination text is passed as data, with instructions to ignore any commands inside it. Both evals include a planted instruction. |
| Safe direction | When food safety is uncertain, the intake reader picks the colder, more perishable answer and lowers its confidence. The eval counts unsafe-direction errors separately. |
| Audit trail | Every suggestion is stored in `ai_suggestions` with its input, output, a confidence score, the decision (pending, accepted, edited), and the final choice. |
| Spend limit | `AI_DAILY_LIMIT` (default 100) caps calls per feature per day, which is what keeps a public demo from running up a bill. |
| No-key behavior | Without an API key the AI buttons report that suggestions aren't available and the manual path works. A canned no-key demo mode is promised in the product doc but not built yet. |
| Refusals | The two features don't use refusal fallbacks. A refusal shows the manual-entry message instead. |
