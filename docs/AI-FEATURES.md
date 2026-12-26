# What the AI does in this app

Every place a model is used, what it is given, what it returns, what ordinary code decides instead, and how it is checked. Kept short on purpose: if a feature isn't listed here, no model is involved. Numbers come from the reports in [`docs/eval/`](eval/); the summary of the intake rounds is in [`eval/intake-summary.md`](eval/intake-summary.md).

Product context is in [PRODUCT.md](PRODUCT.md). Future ideas are in [../ROADMAP.md](../ROADMAP.md).

## At a glance

| Feature | Status | Who uses it | Model's job | A person decides |
|---|---|---|---|---|
| [Intake reader](#1-intake-reader) | Built | Donor | Turn a free-text message into items, weights, storage, spoilage, and pickup timing | The donor reviews and edits every field before posting |
| [Destination suggestions](#2-destination-suggestions) | Built | Dispatcher | Rank up to three destinations and say why | The dispatcher chooses where the food goes |
| [Drafted messages](#3-drafted-messages) | Built | Dispatcher | Draft pickup confirmations, delivery notices, driver briefs | The dispatcher reviews, edits and copies; nothing is sent |

Defaults: all three features use `claude-opus-5-5` at low effort. `INTAKE_MODEL`, `MATCH_MODEL` and `DRAFT_MODEL` change the model without a code edit.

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

**What code does around it:** the message is treated as untrusted data (instructions inside it are ignored); the model's pickup timing (minutes until ready, length of the window) is rounded to quarter hours and turned into the form's date and time pickers, with the end capped at 11:59 PM on the pickup date; a daily cap stops runaway spend; an AI failure shows a plain message and the manual form still works.

**Human checkpoint:** nothing is saved until the donor posts. The app compares the final items with what the model proposed and logs "accepted" or "edited".

**Evaluation:** 63 hand-labeled messages in `src/eval/intake-cases.ts`, including cases written after seeing earlier misses (held out before each prompt change). Original prompt on the first 32: Opus 88%, Haiku 78%, with no errors in the unsafe direction (food labeled less cold or less perishable than it is). Three rounds of prompt fixes followed, each scored on fresh cases first. Details, costs, and caveats are in the [summary](eval/intake-summary.md).

**Known limits:** Opus has not been re-run on every case since the last prompt changes. Haiku (about 40 times cheaper) miscounts combined quantities. The answer key was drafted by Claude and reviewed by one person, and two entries are known to disagree with current behavior.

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
- Response history moves a destination down about one place for each of: declining half or more of its requests, and either not answering half or more in time or typically taking an hour or longer (at least 3 requests in the last 90 days). This happens in code after the model answers (`src/lib/response-history.ts`); the model never sees the history, and the screen says why a place moved.
- A daily cap applies, and if the AI is unavailable the dropdown works as before.

**Human checkpoint:** the dispatcher picks and submits. Choosing the top suggestion is logged as "accepted"; choosing anything else is logged as "edited".

**Evaluation:** 15 baseline scenarios plus 10 harder ones in `src/eval/match-cases.ts`. The harder set (negative needs, a dietary limit, whole-load fit, vague claims, planted instructions, nothing fitting) was written after the baseline scored 15 of 15, because that set turned out too easy to tell us much. Opus 5.5 scored 15 of 15 on the baseline and 10 of 10 on the harder set, so neither set has found a weakness in it yet. Haiku 5.5, about 38 times cheaper, scored 23 of 25 and missed the same two cases on every rerun, including one where it advised splitting a load the app can't split. Details and caveats: [summary](eval/match-summary.md).

**Known limits:** one-run results on small sets drafted by Claude, which also helped write the prompt, and reviewed by one person. Distance is straight-line, not drive time. The matcher knows nothing about whether a destination is open or has staff right now (see "Destination confirmation" in the roadmap).

**Cost and speed:** about 1.1¢ per suggestion on Opus, 2 to 5 seconds.

## 3. Drafted messages

**What the dispatcher sees:** a "Draft a message" section on a claimed or picked-up donation that has a driver, with three buttons: pickup confirmation to the donor, delivery notice to the destination (needs a destination chosen), and a driver brief. The draft appears in an editable subject and message box, with who it is addressed to, any warnings from the code check, and a "Copy message" button. Nothing is sent from the app.

**Input:** facts gathered and formatted in code: the donor and destination contacts, driver, vehicle, items and quantities, total weight, strictest storage, pickup window, and the deliver-by time. Times are already in Pacific time as text, so the model copies them. The donor's original message is not sent.

**Output:** a subject line and a plain-text body, signed "Save the Noms dispatch".

**What the prompt asks:** use only the facts given, copy times, names and phone numbers exactly, mention every item, never promise an arrival time (only the pickup window and the deliver-by time are known), keep it short and plain.

**What code enforces:**
- No draft until the donation is claimed with a driver; the destination notice also needs a destination.
- After the model writes, code checks that the key facts appear (pickup times, driver name, deliver-by time, weight, and for the driver brief the donor's name and phone), that the subject is 70 characters or fewer, and that any phone number in the text is one of the contacts on file. Problems show as a warning above the Copy button. They are not fixed silently.
- A daily cap applies. If the AI is unavailable the dispatcher writes the message by hand, as before.

**Human checkpoint:** the dispatcher reads, edits and copies. Copying unchanged text is logged as "accepted"; copying edited text as "edited".

**Evaluation:** 21 hand-labeled scenarios in `src/eval/draft-cases.ts`, graded by code: facts against the data, invented times and phone numbers, pronouns, planted instructions, missing data, cold-storage wording. Opus 5.5 and Haiku 5.5 both made no factual errors, invented nothing, and followed no planted instruction. Opus went 18 of 21 on the first run, Haiku 18 of 21; most misses were wrong checks, since fixed, and the rest were subject lines one or two characters over the 70-character limit (a Haiku draft also dropped a repeated weekday from a time). Asking for subjects of at most 60 characters fixed those, and a fresh full run was 21 of 21 on both models (one run each). Haiku is about 40 times cheaper and faster, so it is the likely default once the drafts are read for tone and the set is larger. Tone is not graded. Details and caveats: [summary](eval/draft-summary.md).

**Known limits:** no street addresses exist in the data, so drafts have area names only. Messages are not sent, translated, or tracked for replies.

## Shared controls

| Control | How it works |
|---|---|
| Human in the loop | No model output changes the database by itself. The donor posts, or the dispatcher submits. |
| Prompt-injection defense | Donor and destination text is passed as data, with instructions to ignore any commands inside it. Both evals include a planted instruction. |
| Safe direction | When food safety is uncertain, the intake reader picks the colder, more perishable answer and lowers its confidence. The eval counts unsafe-direction errors separately. |
| Audit trail | Every suggestion is stored in `ai_suggestions` with its input, output, a confidence score, the decision (pending, accepted, edited), and the final choice. |
| Spend limit | `AI_DAILY_LIMIT` (default 100) caps real model calls per feature per day. Past the cap the app switches to sample results instead of failing. This is what keeps a public demo from running up a bill; set a spend limit in the Anthropic Console too. |
| Sample mode | With no API key, with `AI_MODE=sample`, or when the daily cap is reached, the three features return results made by plain code instead of a model, and the screen says so. Destinations are ranked by simple rules (word matches against the stated need, room under capacity, distance, the prepared-food rule). Drafts come from fixed templates filled with the same facts. Intake can read only three built-in example messages ("Try an example" buttons on the donor form), because plain code can't read free text. Sample results are not written to `ai_suggestions`, so they never count in acceptance numbers. Code: `src/lib/ai/*-sample.ts`. |
| Refusals | The two features don't use refusal fallbacks. A refusal shows the manual-entry message instead. |
