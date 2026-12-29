# Demo script

A recording script for the live site (https://save-the-noms.vercel.app). It starts by turning the AI on and ends by turning it off. Plan on about 10 minutes of walkthrough plus the two Vercel visits. The click-by-click Vercel steps are in [AI-SWITCH.md](AI-SWITCH.md); this file says where they fall in the recording.

Everything in the walkthrough was clicked through in a browser on 2026-12-20 against a local copy with the AI on, except where marked "not checked". The AI calls were not run in that pass (no paid calls without asking), so the first real AI run is your rehearsal.

## Cost

About 1.3 cents per intake, 1.1 cents per destination suggestion and 1.1 cents per drafted message. This script makes about 6 AI calls, so roughly 7 cents per take, and the rehearsal doubles it. Keep `AI_DAILY_LIMIT` at 20 (per feature per day), which leaves room for two or three takes.

## Before you record

Do these an hour ahead, not on camera.

1. Anthropic Console: confirm a monthly spend limit is set and you have an API key named `save-the-noms-vercel`. Keep the key out of the recording.
2. On GitHub, open **Actions → Reset demo data → Run workflow** and wait for the green check. The data also resets on its own every 4 hours, so avoid recording across a run (about 12:17, 4:17 and 8:17 Pacific, AM and PM; GitHub can start late). The script assumes the seed: 12 donors, 11 food providers, 6 drivers, 4 vehicles, 30 donations.
3. Browser window: as wide as you can, and zoom out to 80% or 67% (Ctrl and minus). The dispatcher's right-hand panel is taller than a short window, which pushes "Claim and assign" and "Mark delivered" below the fold.
4. Open these in separate tabs, in this order: Vercel project settings, the live site `/donor`, `/dispatcher`, `/provider`, `/metrics`.
5. Close anything with personal details (email, other tabs, bookmarks bar).
6. Set up notifications for Scene 5:
   - In OneSignal, under Settings, Keys & IDs, create an App API key. In Vercel, add it as `ONESIGNAL_API_KEY` with **Sensitive** on, then redeploy. Do this off camera.
   - On the phone you'll show: Android, open the live site in Chrome. iPhone (iOS 16.4 or later), in Safari use Share, then **Add to Home Screen**, and open the site from that icon.
   - Open **Food provider**, choose the organization you'll play, tap the bell (bottom right) and allow notifications. The page should say this device gets alerts for that organization.

## How to record

Record the computer and the phone separately, then put them together. It's easier than mirroring the phone, and you can retake either one.

- **Computer:** OBS Studio or Loom, capturing the browser window and your microphone. Record at 1920×1080 if you can.
- **Phone:** the built-in screen recorder.
- **Editing:** Clipchamp (included with Windows 11). Trim the redeploy waits and show the phone beside the computer at the moment you click **Ask**.
- **Test first:** record 10 seconds on the phone while sending yourself an alert. Do Not Disturb and screen-recording privacy settings can hide the banner. On iPhone, look under Settings, Notifications, Screen Sharing.
- **Privacy:** turn off other apps' notifications on both devices.
- **Takes:** one per scene. Also cut a 2 to 3 minute highlight (problem, AI intake, dispatcher, phone alert, evals) to lead with, and link the full version.

## Part 1. Turn the AI on (about 2 minutes on camera)

Say: "The live site runs in a free sample mode by default. Real AI costs about a cent a click, so it's off until I turn it on."

1. Show the header badge on the live site: **AI features disabled**, with the GitHub contact link.
2. Vercel, project **save-the-noms**, Settings, Environment Variables.
3. Show that `AI_MODE` is set to `sample`. Delete it.
4. Add `ANTHROPIC_API_KEY`. Turn the **Sensitive** switch on **before** you paste. Cut or blur the recording while the key is on screen, or do this step off camera and show the finished list with the value hidden.
5. Add `AI_DAILY_LIMIT` = `20`.
6. Deployments, latest, the three-dot menu, **Redeploy**. Wait for **Ready** (about a minute; trim it in editing).
7. Reload the live site. The badge should read **AI features enabled**. If it still says disabled, see Troubleshooting in AI-SWITCH.md. Don't continue until it flips.

## Part 2. The walkthrough

Problem statement to open with: food rescue coordination is manual and slow, and that delays getting food where it's needed. The app models Feed Spokane with real organization names and invented details, and it isn't affiliated with or endorsed by them.

### Scene 1. Landing and roles (30 seconds)

Open `/`. Point at the role switcher: Donor, Dispatcher, Driver, Food provider. Say there's no sign-in; the switcher stands in for it.

### Scene 2. Donor posts surplus food, AI intake (90 seconds)

1. Go to `/donor`. Keep "You are" on the default donor.
2. In "Tell us about it", type your own message so it's clear the AI is real and not canned:
   `Bakery closing early. Around 8 trays of day-old bread and a box of muffins, ready at 6.`
3. Click **Fill in the items from my message**.
4. Show: the form fills in, and the green box does **not** say "Sample result". Point out any amber or red flags and the questions it suggests. Say the safe direction: when unsure about temperature or spoilage, it picks the colder, more perishable answer and lowers its confidence.
5. Edit one field on purpose (for example a weight) so the flag clears. Say: nothing is saved until the donor reviews and posts.
6. Point at **Ready for pickup** (a date picker) and **Someone can come between** (a from and until time range, in Pacific time). The AI sets them from the message (check the result on your rehearsal; the stored examples were checked, a live "ready at 6" was not); the donor can change any of it.
7. Click **Post donation**.

Fallback if the AI call fails on camera: use the **Try an example** buttons (Canceled party, Pantry overstock, Failing freezer). In sample mode those still work, but they say "Sample result", so retake the AI part if you can.

### Scene 3. Dispatcher claims and assigns (2 minutes)

1. Go to `/dispatcher`. Point at the four stats and that the board is ordered by how long the food stays safe.
2. Open your new bakery donation (use the list; the order is by urgency). Say the safe-by time is plain code, not AI.
3. In the claim panel, open the **Driver** and **Vehicle** dropdowns and let the rules show: Beth Anderson has "no food handler card", and the Box truck is "can't hold refrigerated". Say code enforces these and the model can't bypass them.
4. Pick Marcus Lindqvist and Van 1 (refrigerated). The amber **Possible double-booking** box appears. If the pickup window falls outside the driver's weekly times, a second amber box, **Driver may not be available**, appears too; the dropdown also marks who is "not available then". The pickup windows move with the time you reset the data, so check which drivers are free on rehearsal day. Say both warn without blocking, and that drivers set their times on the **Volunteer** page. Say it warns without blocking.
5. Click **Suggest destinations** (AI). Show up to three ranked options with a fit rating, a reason and a caution. Click **Use this** on one. Say it fills the dropdown and never submits for the dispatcher.
6. Click **Claim and assign**. The card moves to "Claimed, waiting for pickup".
7. In "Draft a message", click **Pickup confirmation to donor** (AI). Show the draft, edit a word, click copy. Say nothing is sent. Code checks that the facts are present, the subject is 70 characters or fewer, and no phone number appears that isn't on file.

### Scene 4. Destination confirmation and fall-through (2 minutes)

Use a load that's already picked up so you don't have to click through pickup: **Davenport Grand Hotel** (scrambled eggs and potatoes, fruit), under "Picked up, on the way".

1. Open it. Tick **If they decline, automatically ask the next best destination**, then click **Ask [destination] if they can take it**. The card shows "Asked, waiting" and the ETA that was told to them.
2. Go to `/provider`. In "You are", choose the destination that was asked. Under "Can you take these?", set a reason (for example "No space") and click **Decline**.
3. Back on the dispatcher, the same load is now asked of the next destination, with the note "Asked automatically after the previous destination declined." and an "Already declined" line with the reason.
4. On `/provider`, switch to that next destination and use **Offer later time** (for example "1 hour later").
5. On the dispatcher, the panel shows the offer with **Accept [time]** and **Ask [destination] again**. Click **Mark delivered** first to show it's blocked: "The destination asked for a later arrival time. Accept the new time or choose a different destination before it can be delivered."
6. Click **Ask [destination] again** (the red message clears and the status returns to "Asked, waiting"), or **Accept** the new time.

Tested locally this way: Union Gospel Mission declined, then Truth Ministries declined, then House of Charity offered a later time. The order the fall-through picks comes from the rules-based ranking, so on the live site read the name off the screen and don't assume it.

Not checked: running the chain until every destination has declined (the "no other destination" message), and, on the live site, the driver and **Confirm received** steps (both worked on a local copy on 2026-12-20).

### Scene 5. Phone notifications with OneSignal (90 seconds)

Say: "Everyone except the driver uses this as a website, so web push is how it would reach their phones. There are no accounts to create."

1. On the phone, on **Food provider**, show the line saying this device gets alerts for your organization, then go to the Home Screen. Don't lock the phone, because that can stop its screen recording.
2. On the computer, on `/dispatcher`, set a load's destination to that organization and click **Ask [destination] if they can take it**.
3. Show the notification arriving: who is asking about what, how much, and when it's expected. Tap it: that provider's page opens with the request.
4. Tap **Accept** on the phone and show the dispatcher's status change after a reload.
5. Tap the bell and choose **Turn off** to show that people can leave.

Say: "The app sends this itself when the dispatcher asks, including when a decline automatically moves on to the next provider." Also say that anyone can pick any organization in this demo, so a real deployment would verify identity first.

Checked on 2026-12-20: a notification arrived on a real phone. Not checked: tapping it, accepting from the phone, and turning alerts off. Rehearse those.

### Scene 6. Driver view (30 seconds)

Open `/driver`, mobile-first. **I picked it up** and **I delivered it** worked on a local copy. A load with no destination can't be marked delivered, and most claimed loads start without one, so set a destination on the dispatcher first.

### Scene 7. Metrics export (45 seconds)

Open `/metrics`. Show the six figures that match the terms on feedspokane.org and its 2025 Annual Report: pounds rescued, average pounds per week, food donor locations, community agencies served, vehicles used, deliveries completed. Click through the period buttons. The **Download CSV** and **View JSON** buttons both work (the CSV endpoint was checked: it returns a file named `save-the-noms-metrics-<period>.csv` with six rows). Say plainly that the data is simulated and that the definitions are your reading of Feed Spokane's terms and still need confirming with them. The "Not in this export" list at the bottom shows what the app can't produce.

### Scene 8. Evals, the proof (60 seconds)

Show [docs/eval/](eval/) or the README. Numbers to quote (from HANDOFF.md; they are small single runs, and Claude drafted the answer keys and one person reviewed them, so say so):

| Feature | Cases | Opus 5.5 | Haiku 5.5 |
|---|---|---|---|
| Intake | 63 | Original 32: 88%; fresh held-out sets 13/13, 9/11, 7/7 | Original 32: 78%; 91% after fixes but overcorrects |
| Matching | 25 | 15/15 and 10/10 (the sets are too easy, not proof it's solved) | 23/25 |
| Drafted messages | 21 | 21/21 | 21/21 |

Key points: models propose and a person confirms; code enforces the rules and the model only extracts or ranks; Haiku is about 40 times cheaper but measurably worse on combined quantities and whole-load fit, which is why Opus is the default.

## Part 3. Turn the AI off (about 1 minute on camera)

Say: "Now I put it back to free sample mode."

1. Vercel, Settings, Environment Variables.
2. Add `AI_MODE` = `sample` (lowercase).
3. Optional: delete `ANTHROPIC_API_KEY` too, so no key stays stored.
4. Redeploy. Wait for **Ready**.
5. Reload the live site. The badge reads **AI features disabled** and links to github.com/Taresa.
6. Prove it on `/donor`: type your own message and click **Fill in the items from my message**. You should get the "Demo mode…" message asking you to use an example. Then click an example, which shows "Sample result… not the AI".

Emergency stop if something looks wrong during the take: delete the API key in the Anthropic Console (instant), then do the steps above. While the key is dead, the AI buttons say "isn't available right now" instead of showing sample results.

## After recording

1. Confirm the badge says disabled on the live site.
2. In the Anthropic Console, check Usage; expect a few cents.
3. Run the **Reset demo data** workflow again so visitors see clean data.
4. Tell me the spend so I can add it to the running total in HANDOFF.md.

## Not verified by me

- The AI buttons themselves (intake, suggest destinations, drafts): not run in the browser pass, to avoid paid calls without asking.
- The live site and Vercel: I didn't touch them. Everything above was clicked through on a local copy.
- Phone notifications (Scene 5): subscribing and receiving work. Tapping the notification, accepting from the phone and turning alerts off haven't been tried.
- A decline chain that runs out of destinations.
- Timings are estimates, not measured.
