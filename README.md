# Save the Noms

A food rescue coordination app, built as a portfolio demo. Restaurants and grocers post surplus food, a dispatcher matches each load to a driver and a destination before it spoils, and the driver sees what to pick up and where to take it. AI handles the repetitive parts. A person makes every decision.

> **Not affiliated.** This is an independent demo. It uses real Spokane-area organization names (Feed Spokane is the model for the context) so it feels grounded, but every contact, phone number, quantity, message and donation is invented. No organization named here takes part in or endorses it.

**Live demo: [save-the-noms.vercel.app](https://save-the-noms.vercel.app/)**. It runs in sample mode, so every AI button returns a clearly labeled sample result made by plain code and costs nothing. Anyone can use it, and there is no login, so the (fictional) data may have been changed by earlier visitors. It resets every 4 hours. To see the real AI, run it locally with an API key (below). How it was deployed: [`docs/DEPLOY.md`](docs/DEPLOY.md).

![Dispatcher board: donations ordered by how long the food stays safe, with a detail panel for the selected load](docs/img/dispatcher-board.jpg)

## The problem

Food rescue coordination is manual. Donors, drivers and recipient organizations are connected by phone calls and texts, and every pickup depends on someone relaying details by hand. That is slow for a small staff, and it delays perishable food reaching the places that need it. (The workflow in this project is inferred from public information, not observed; [`docs/PRODUCT.md`](docs/PRODUCT.md) says so.)

## What it does

One pipeline, **Posted → Claimed → Picked up → Delivered**, with a screen for each person who touches it. There is no login; a role switcher stands in for one.

- **Donor:** post surplus food in plain words or a form.
- **Dispatcher:** an urgency-sorted board, with claim and assign checks done in code (food handler card, box-truck qualification, vehicle capacity, cold storage, driver availability), destinations, and one-click status changes.
- **Driver:** a mobile-first view of assigned pickups.
- **Volunteer:** sign up with your skills, set the days and hours you can help, pause or resume, and deactivate or come back. The dispatcher has a volunteers page to see everyone, edit a volunteer's details and times when they reach out (marked as made by the dispatcher), mark leads (people who can train new volunteers), and add drivers with their food handler card and box truck status. Drivers are volunteers, so when the dispatcher picks a driver whose times don't cover the pickup window, an amber warning says so (the dispatcher can still assign). The dispatcher also has a shifts page: set open hours, add shifts (kind of work, how many people, instructions) inside those hours, see which volunteers are marked available for each shift, and pick people. A picked volunteer gets a phone alert, accepts or declines on their page, and a decline alerts the dispatcher to pick someone else. Click a volunteer's name there to see their phone and email. After a shift starts the dispatcher marks who showed up, and hours (shift length for people who showed, plus hours volunteers report themselves, kept separate) can be seen per volunteer and for everyone over any date range, printed, or downloaded as CSV. Volunteers read a list of food safety rules and tick a box accepting them when they sign up (placeholders, not Feed Spokane's own).
- **Food provider:** accept or decline a load, or offer a later time, then confirm it arrived. A decline can automatically ask the next best destination.
- **Metrics:** pounds rescued, miles, counties served and related figures for a chosen period, exportable as CSV or JSON.
- **Delivery reports:** what each donor gave and each food provider received over any dates, printable or as CSV.

## Phone notifications

When a food provider is asked to take a load, the app sends a web push through [OneSignal](https://onesignal.com), and tapping it opens that provider's page. No app to install from a store and no account to create.

To try it on the live demo: open **Food provider**, pick an organization, tap the bell and allow notifications. Then, on **Dispatcher**, set a load's destination to that organization and click **Ask**. On an iPhone or iPad (16.4 or later), first use Share, **Add to Home Screen**, and open the site from that icon. Tap the bell again to turn alerts off.

- A subscribed device is labeled with the organization it's viewing as (a OneSignal External ID). The label is for targeting and isn't an identity check, so anyone can subscribe as any organization. A real deployment would verify identity first.
- The message is built from stored fields only, never from free text a visitor typed.
- A failed send never blocks the dispatcher's request.
- It works only on the live site, and only when `ONESIGNAL_API_KEY` is set.

[Mountaineers](https://github.com/Taresa/mountaineers), another of my demos, uses OneSignal too.

## Three AI features, each with a person in charge

| Feature | The model's job | Who decides |
|---|---|---|
| **Intake reader** | Turn a message like "Canceled party of 40, about 6 trays of chicken alfredo, ready now" into items, weights, storage and spoilage, flagging what it isn't sure about | The donor checks every field before posting |
| **Destination suggestions** | Rank up to three destinations and say why (time left, stated need, room, distance) | The dispatcher chooses |
| **Drafted messages** | Write a pickup confirmation, a delivery notice and a driver brief from the facts on file | The dispatcher edits and copies; nothing is sent |

![Intake reader filling in a form from a message, with flagged items and questions to confirm](docs/img/donor-intake.jpg)

![A drafted delivery notice in the dispatcher panel, with an editable subject and body and a Copy button](docs/img/draft-message.jpg)

### How the AI is kept honest

- **Code enforces the rules; the model ranks or writes.** Which destinations can hold the food at the right temperature, whether a driver or vehicle is allowed, the prepared-food rule, safe-by times, distances and capacity math are all ordinary code. The model never sees an option the rules already ruled out.
- **Safe direction.** When the intake reader is unsure about temperature or spoilage, it picks the colder, more perishable answer and lowers its confidence. The eval counts errors in the unsafe direction separately.
- **Checked after it writes.** Drafts are checked against the data: key facts present, subject short, and no phone number that isn't a contact on file. Problems show as warnings and are never fixed silently.
- **Untrusted text is data.** Donor messages and notes are passed as data with instructions to ignore any commands inside them. Every eval includes a planted instruction.
- **Every suggestion is logged** with what the person did with it (accepted or edited), which is the raw material for an acceptance-rate metric.
- **A daily cap** on real AI calls keeps a public demo from running up a bill.

### Eval summary: what the results changed

An *eval* is a repeatable test of the model against cases where the right answer was written down in advance. The results drove these product calls:

| Decision | Evidence | Trade-off accepted |
|---|---|---|
| **Keep Opus 5.5 as the default**, although Haiku 5.5 is about 40× cheaper | Haiku still miscounts combined quantities and misses a whole-load match | About a cent per click instead of a fraction of one |
| **Haiku is a candidate for drafting only**, not switched yet | Both models passed 21/21 drafts | Code checks facts, not tone, so someone has to read the drafts first |
| **Stop tuning a prompt that overcorrects** | The fix for double-counted weights started halving them, and the fresh cases had been used | The Haiku problem stays open. The next step is to have code do the arithmetic |
| **A person keeps the final say** | Scores are high, but the sets are small and each run was made once | No step is fully automatic |

| Feature | Test cases | Opus 5.5 | Haiku 5.5 |
|---|---|---|---|
| Intake | 63 | 88% on the first 32 (original prompt); 29/31 across three fresh sets written after failures were seen | 78% on the first 32; 91% of 56 after fixes |
| Matching | 25 (15 baseline, 10 written to be hard) | 15/15 and 10/10 | 23/25, same two misses on every rerun |
| Drafted messages | 21 | 21/21 | 21/21 |

A perfect score on a small set mostly shows the set is easy. The matching set was too easy for Opus, so a harder one was written, and Opus passed that too.

#### How "correct" was defined

One intake case, from [`src/eval/intake-cases.ts`](src/eval/intake-cases.ts):

```ts
{
  id: "lasagna",
  message: "5 trays of lasagna, cooked yesterday",
  isDonation: true,
  items: [{ match: ["lasagna"], storage: ["refrigerated"], perish: ["high"],
            lbs: [50, 100], lbsBasis: "estimated" }],
  readyInMin: 0,
}
```

The model passes only if it recognizes a donation, finds the lasagna, says refrigerated and quick to spoil, estimates 50 to 100 lbs, and marks it ready now. One wrong field fails the case. Where a careful person could answer either way, both answers are listed. Extra items and whether the model flagged its own uncertainty are tracked separately.

- **Matching:** the top pick is an acceptable one, no ruled-out destination is listed, the prepared-food call is right, and a caution or lower rating appears where the case calls for it.
- **Drafts:** code checks required facts, items and quantities, invented times or phone numbers, pronouns, signature, length and formatting. Tone is not graded.

**Who decided:** Claude drafted the cases and the right answers, and I reviewed them and approved or corrected them. That is one human reviewer, and the answer key is not independent of the AI: a Claude model helped write the tests that Claude models were scored on. Independent labels would be stronger.

#### What failed, and what changed

| What the model got wrong | What changed | Type of fix |
|---|---|---|
| Haiku put a combined weight on every item ("400 lbs apples and squash" became 400 lbs of each) | Split the total across items. Stated weights in range went from 57% to 100% | Prompt |
| Haiku did the same with combined counts, then halved weights after the fix (3 pallets came out near 1,050 lbs, not 2,100) | Stopped tuning, kept Opus. The donor checks every weight before posting | Person |
| Opus merged different foods into one item ("Yogurt and milk") | One item per food | Prompt |
| Opus treated "ASAP" as meaning frozen food spoils fast | Urgency is about pickup, not spoilage. 6/7 to 7/7 on fresh cases | Prompt |
| Haiku ranked nothing for a load it judged prepared food, and the app said suggestions weren't available | The app now says to choose a destination by hand | Handoff to a person |
| Haiku advised splitting one load between two pantries, which the app can't do | Prompt unchanged. Opus stays the default and the dispatcher chooses | Person |
| Drafts guessed a pronoun ("She is bringing a refrigerated van") | Prompt fixed, then cases added to catch it | Prompt and eval |
| Draft subject lines ran long | Ask for 60 characters; the app warns above 70 | Prompt and guardrail |

**Errors in the answer key, too.** Two draft checks failed good drafts that said no fridge was needed, and one required a draft to repeat a planted instruction. Those labels were fixed after seeing the run, and the reports say so. Two intake labels still disagree with current behavior and are left as written.

**Safety:** no intake run labeled food as less cold or less perishable than it was. Storage, driver and vehicle rules are enforced in code, whatever the model says.

**Not yet tested:** Opus on all intake cases since the last prompt changes, repeat runs to measure variation, and the tone of drafts.

Details: [`docs/AI-FEATURES.md`](docs/AI-FEATURES.md) and the reports in [`docs/eval/`](docs/eval/). Run them with `npm run eval:intake`, `eval:match` and `eval:draft` (each uses the paid API).

### Runs without an API key

With no key (or `AI_MODE=sample`, or once the daily cap is reached), every AI button still works. It returns a result made by plain code (rule-based ranking, template drafts, three built-in example messages for intake) and labels it as a sample. Sample results are never logged as AI suggestions.

## Run it locally

You need Node.js 20 or newer.

```bash
npm install
npm run db:reset      # creates local.db and loads the demo data; rerun any time for a clean slate
npm run dev           # http://localhost:3000
```

That's enough to use everything in sample mode. To use the real AI, copy `.env.example` to `.env.local` and set `ANTHROPIC_API_KEY`. Each AI click then costs about a cent on the default model. `COMMANDS.md` lists every command and setting.

The demo data: 12 donors, 11 food providers (including the warehouse), 6 drivers, 4 vehicles and 30 donations, with times relative to when you load it.

## Built with

Next.js 16 (App Router, Cache Components), React 19, TypeScript, Tailwind CSS 4, Drizzle ORM with libSQL (a local SQLite file, or Turso for a deployed demo), the Anthropic SDK with Zod-validated structured output, the OneSignal Web SDK for push notifications, and `tsx` for scripts and evals.

## Design credit

Component shapes (corner radii, control sizes, buttons, fields and cards) are adapted from the [shadcn ui kit community edition](https://www.figma.com/community/file/1514746685758799870) by Obra Studio, licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Colors and headings are this project's own.

## Docs

| | |
|---|---|
| [`docs/PRODUCT.md`](docs/PRODUCT.md) | Problem, users, scope, principles, non-goals |
| [`docs/AI-FEATURES.md`](docs/AI-FEATURES.md) | What each AI feature is given, returns, what code decides instead, and how it's tested |
| [`docs/eval/`](docs/eval/) | Eval reports and summaries |
| [`docs/DEPLOY.md`](docs/DEPLOY.md) | Putting the demo online (Vercel and Turso) |
| [`docs/DEMO-SCRIPT.md`](docs/DEMO-SCRIPT.md) | Script for recording a walkthrough |
| [`ROADMAP.md`](ROADMAP.md) | Ideas for later: routing, vehicle capacity, volunteer coordination, destination confirmation |
| [`COMMANDS.md`](COMMANDS.md) | Commands and settings |
| [`docs/HANDOFF.md`](docs/HANDOFF.md) | State of the project for whoever works on it next |

## What it is not

A demo, not a production system. There is no authentication, drafted messages are never sent (you copy them; the only thing sent is the provider alert), distances are straight-line, and the matcher doesn't know whether a destination is open right now. The roadmap covers what a real version would need first.
