# Handoff

Written 2026-12-19, updated 2026-12-28, for whoever picks this up next (a person or a new agent session). Read this first, then [PRODUCT.md](PRODUCT.md) and [AI-FEATURES.md](AI-FEATURES.md).

Live site: https://save-the-noms.vercel.app. Repo: https://github.com/Taresa/save-the-noms.

## What this is

A portfolio demo for a senior/staff/principal AI product manager role. It shows the owner can both design and build. The app helps a food rescue organization (modeled on Feed Spokane, with real Spokane-area organization names and everything else invented) coordinate restaurants and grocers who donate surplus food, drivers who pick it up, and food providers (pantries, meal sites) who receive it. Problem statement, in the owner's words: coordination of food rescue is manual, slow, and delays getting food where it's needed.

Goals that shape decisions: be a convincing live demo, show product judgment (human in the loop, evals, safety direction), and stay cheap to run. No authentication; a role switcher stands in for it.

## State

Everything through PR #35 is merged to `main` (merge commit `2d8a50a`) and deployed to Vercel with Turso. Work happens on a branch per feature, then a PR, and merges only when the owner says so. One branch is unmerged: `model-choice-skeleton` adds a planned (not built) model-choice analysis to `PRODUCT.md` and waits for the owner's "Go".

**Scheduled jobs on the live demo (2026-12-28)**
- **Data reset, every 4 hours** (PR #35): `.github/workflows/reset-demo.yml` runs `npm run db:seed` with the `DATABASE_URL` and `DATABASE_AUTH_TOKEN` repository secrets. It erases what visitors added and keeps the AI log, so the daily cap still counts. Seeded food starts passing its safe-by time 5 hours after a reload, hence the interval. The first run, started by hand, succeeded. GitHub disables schedules in a public repo after 60 days without activity.
- **Keepalive, daily** (PR #34): `vercel.json` calls `/api/keepalive` so Turso's free plan doesn't archive the database. It backs up the reset if GitHub disables it. The live address returned `"ok":true` after the merge.
- **Still to confirm:** a timed run of each (GitHub Actions page; the cron job's logs in Vercel).
- Vercel labels cron jobs "legacy" in favor of Schedules (beta). No end date was published when checked.

**Built**
- Landing page and role switcher (Donor, Dispatcher, Driver, Food provider).
- Data model and seed (12 donors, 11 food providers including a warehouse, 6 drivers, 4 vehicles, 30 donations).
- Dispatcher dashboard: urgency-sorted board, claim and assign with food-handler, box-truck, vehicle-capacity and cold-storage checks, destination, picked up, delivered.
- Donor page with AI intake (free text to structured items, flags, questions).
- Driver page (mobile-first).
- AI destination suggestions on the dispatcher forms.
- Drafted messages on the dispatcher detail panel (pickup confirmation, delivery notice, driver brief; copy-out only). Code: `src/lib/ai/draft*.ts`, `src/app/dispatcher/draft*.ts*`.
- Three eval harnesses with reports (intake, matching, drafted messages).
- Header strip "AI features enabled/disabled" (`src/components/ai-status.tsx`); when disabled it links to github.com/Taresa as the contact. On/off steps are in `AI-SWITCH.md`; deployment is in `DEPLOY.md`.
- Double-booking warning in the claim form (amber, non-blocking), `overlappingBookings` in `src/lib/rules.ts` (PR #7).
- Destination confirmation (PRs #8-#11): the dispatcher asks a food provider to take a load; on `/provider` the provider accepts, declines with a reason, or offers a later time (30, 60, 120 or 240 minutes); the dispatcher accepts the counter. Delivery is blocked while the latest answer is declined or countered. Providers also confirm receipt (`donations.receivedConfirmedAt`). Requests carry an ETA and the driver's phone. ETA is plain arithmetic in `estimateArrival`: pickup end plus 15 minutes loading plus distance x 1.3 / 30 mph, rounded up to 5 minutes. Table: `destinationRequests` in `src/db/schema.ts`; actions in `src/app/dispatcher/actions.ts` and `src/app/provider/actions.ts`.
- Opt-in automatic fall-through (PR #12, `src/lib/fall-through.ts`): a checkbox on the ask; if the destination declines, the load moves to the next-ranked destination (the rules-based matching ranking minus already-asked providers) and a new waiting request is created. Dispatcher cards show the destination and its status.
- Volunteer availability (PR 1 of 4 for volunteer management, 2026-12-22): `volunteers` and `volunteer_availability` tables, and `drivers.volunteer_id`. A driver is a volunteer with the driving skill; the seed creates a volunteer for each of the 6 drivers with weekly times that match their old free-text note. `/volunteer` lets a person add or remove weekly times (Pacific, several days at once) and mark themselves not available. `src/lib/availability.ts` (`checkAvailability`) compares a pickup window with those times, split by day so it works across midnight, and the claim form shows an amber "Driver may not be available" note plus a hint on each driver in the dropdown. Advisory only. Contact details are copied onto the volunteer, so `drivers.name/phone` and the volunteer row can drift until PR 2 reads them from one place. Plan for the rest: PR 2 sign-up, skills, deactivate, a dispatcher-set **lead** flag (can train new volunteers), dispatcher edits of availability; PR 3 open hours, shifts, assignment (dispatcher only), OneSignal alert, accept/decline, decline alert to the dispatcher, available-volunteer list per shift, work type per shift, food safety rules; PR 4 attendance, hours reports (volunteer and dispatcher), print and CSV, total hours.
- Delivery reports (2026-12-24, first of six roadmap PRs): `/dispatcher/reports` and `/api/delivery-report`; `food_providers.county` and `rural` (set on `/provider`), `donations.miles` (driver override on `/driver`; otherwise straight-line, `src/lib/reports.ts`); `/metrics` gained miles, counties and rural pounds. Second PR (2026-12-24): response history moves slow or often-declining providers down, in code (`src/lib/response-history.ts`); seed has invented history. Third PR (2026-12-25): an unanswered request is flagged after 30 minutes (sooner when safe time is short, `answerDueAt` in `src/lib/rules.ts`) with an "Ask the next one" button; status `no_answer` needs no database change; the board refreshes every minute while a request is waiting. Fourth PR (2026-12-25): "help needed" alert to eligible drivers (`src/lib/driver-calls.ts`, table `driver_calls`), replies on `/driver`, dispatcher picks in the claim form. Next, in order: wish lists, smaller-amount counter. Decided at the time: no scheduled job for request follow-ups (the reset and keepalive above came later), history ranking stays in code (no eval re-run), mileage is estimated with driver correction.
- Volunteer sign-up and dispatcher management (PR 2 of 4, 2026-12-22): `/volunteer/signup` (name, phone, email, skills; duplicate email rejected; a notice asks visitors to use made-up details because the demo is public), and `/volunteer` now has editing of own details and skills, deactivate and reactivate (inactive people stay in the picker marked "(inactive)"), and a lead badge. `/dispatcher/volunteers` (linked from Dispatch) lists everyone with chips and shows a panel to edit details, times, availability and active status, set the **lead** flag (dispatcher only), add a volunteer as a driver (`enableDriving` creates the `drivers` row) and record food handler card and box truck qualification. Edits record `lastEditedBy` and `lastEditedAt`, and a volunteer sees "The dispatcher last changed your details or times". Editing contact details updates the linked driver row too, so the two stay in step. Skills are a placeholder list (`VOLUNTEER_SKILLS`). "Dispatcher only" is enforced by where buttons appear; there is no authentication, and `by` is a label a visitor could change.
- Shifts and alerts (PR 3 of 4, 2026-12-22): tables `open_hours`, `shifts` (Pacific date, minutes, work type, slots, instructions) and `shift_assignments` (invited, accepted, declined). `/dispatcher/shifts` sets open hours (**placeholder, every day 9-5**, editable), adds shifts (rejected outside open hours), and shows, per shift, volunteers grouped by whether their weekly times cover it (the "available volunteers" list), with skill match and lead badges. Only the dispatcher's page has the Pick button; `/volunteer` shows "Your shifts" with Accept and Decline. Picking sends a OneSignal push to External ID `volunteer-<name slug>`; declining sends one to External ID `dispatcher` and shows a red "Pick someone else" banner on the shifts page. Both need the device to have tapped the bell on that page (same mechanism as providers; `DeviceAlerts`, `src/lib/shift-notify.ts`). Push only works on the live site origin, so it can't be tried locally or in previews. `/volunteer/food-safety` lists food safety rules from `src/lib/food-safety.ts`, which are **general placeholders, not Feed Spokane's rules**. "Dispatcher only" is still enforced by where buttons appear (no authentication). Live DB: run `npm run db:reset:live` from this branch (new tables). Names on the shifts page open to the volunteer's phone and email. Sign-up has a required checkbox to accept the food safety rules, stored as `volunteers.food_safety_accepted_at` (shown on the dispatcher's volunteer panel). Attendance and hours reports are PR 4.
- Attendance and hours (PR 4 of 4, 2026-12-22): `shift_assignments.attendance` (showed / no_show, set by the dispatcher on the shifts page once a shift has started; only accepted volunteers) and a `volunteer_hours` table for hours outside shifts (**self-reported**, added by the volunteer on `/volunteer` or by the dispatcher on `/dispatcher/hours`). `src/lib/hours.ts` (`computeHours`) counts a shift at its full length only if accepted and marked "showed"; no-shows count 0 hours. `/dispatcher/hours?from=&to=` shows total hours, shift vs self-reported, a per-volunteer table, print (the app's header is hidden when printing; the demo disclaimer stays) and CSV at `/api/volunteer-hours?from=&to=`. CSV names starting with = + - @ are prefixed with an apostrophe so a spreadsheet won't run them. The CSV route has no authentication and includes names, emails and phones, like the other pages. Live DB: run `npm run db:reset:live` from this branch (new column and table). The metrics export page now points to this report for hours.
- Follow-ups after PR 4 (2026-12-22): (1) hovering or focusing a volunteer's name on the shifts page shows their last shift (date and length), and hours this month, this year and all time (`volunteerStats` in `src/lib/hours.ts`; shifts marked showed plus self-reported). (2) A volunteer with no weekly times sees an amber banner on `/volunteer`, the dispatcher's volunteer list shows a "No times listed" chip, and a OneSignal push ("Add when you're available", `notifyNoAvailability`) goes out when they sign up, when their last time is removed, or when the dispatcher taps "Send a reminder". The push re-checks that they still have no times, and only reaches a device that tapped the bell on their page (so the sign-up push rarely lands: the device isn't labeled yet). No scheduled repeat. Tested through page HTML only, because the browser tool couldn't reach the local server this time.
- Profile pictures (2026-12-22, branch `profile-avatars`): `volunteers.avatar` (nullable; drivers use their volunteer's). Eight built-in food characters drawn in `src/components/avatar.tsx`, initials when none is picked; no uploads, because the demo has no sign-in. Picked on `/volunteer` or the dispatcher's volunteer panel (not on sign-up). Shown on those pages, shifts, hours, the driver page and the dispatch board (the claim form's dropdown can't show images or links, so the chosen driver's picture and a new-tab profile link sit under it). **Before merging, add the column to the live database:** `ALTER TABLE volunteers ADD avatar text;` in the Turso SQL console. Existing rows show initials; `npm run db:reset:live` would give the seeded pictures but wipes live data.
- Metrics export (PR #13): `/metrics` page and `GET /api/metrics?period=last-7-days|last-30-days|last-12-months|all|<year>&format=csv|json` (`src/lib/metrics.ts`). Six figures matching the 2025 Annual Report and feedspokane.org terms: pounds rescued, average pounds per week, food donor locations, community agencies served, vehicles used, deliveries completed. Definitions are the owner's reading and still need confirming with Feed Spokane.

**Not built** (see "Next steps")
- A no-API-key canned demo mode beyond the rules-based sample mode (`sampleModeForced()`: no `ANTHROPIC_API_KEY` or `AI_MODE=sample`), a demo recording, the impact summary.

**Drafted messages, in brief** (checked in a real browser on 2026-12-18: draft, edit, copy, logging as accepted, disabled delivery-notice button without a destination): pickup confirmation to the donor, delivery notice to the destination, driver brief. Code gathers and formats the facts (`draft-context.ts`), the model writes (`draft.ts`), code checks the result (facts present, subject at most 70 characters, no phone number that isn't on file) and shows warnings. Dispatcher edits and copies; nothing is sent. Logged as `message` in `ai_suggestions`. Env var `DRAFT_MODEL`.

## Run it

To set up another computer: code travels through git, but installed packages, `local.db` and `.env*` files do not.

```
npm ci                # installs the exact versions in package-lock.json; without it, scripts fail with "'tsx' is not recognized"
npm run db:reset      # creates local.db and seeds it; rerun any time to restore clean data
npm run dev           # http://localhost:3000
```

Copy `.env` files between computers through a password manager (one secure note per file), never by commit, email or chat. `.env.turso` (git-ignored) holds the live `DATABASE_URL` and `DATABASE_AUTH_TOKEN` and is needed only for `npm run db:reset:live`.

`.env.local` (git-ignored) must hold `ANTHROPIC_API_KEY`. Without it the app still works and the AI buttons say suggestions aren't available. `COMMANDS.md` lists everything else (lint, type-check, evals, git). Optional env vars: `INTAKE_MODEL`, `MATCH_MODEL`, `AI_DAILY_LIMIT` (default 100 calls per feature per day), `DATABASE_URL` and `DATABASE_AUTH_TOKEN` (to point at Turso instead of the local file).

Remember to `npm run db:reset` after clicking through the app in a browser. Posting and claiming change the data, and the demo should start clean.

## Stack and conventions

Next.js 16.5 (App Router, Turbopack, **Cache Components and Partial Prefetching on**), React 19, TypeScript, Tailwind v4, Drizzle ORM with libSQL (local SQLite file; Turso for deployment because Vercel's filesystem is read-only), `@anthropic-ai/sdk` with zod structured output, `tsx` for scripts and evals.

`AGENTS.md` warns that this Next.js differs from older versions. Read the docs in `node_modules/next/dist/docs/` before writing Next code. Things already learned the hard way:
- Reading the database or the clock in a server component must be inside `<Suspense>`, and `await io()` (from `next/cache`) goes before `Date.now()` or random. A justified `eslint-disable react-hooks/purity` follows it.
- Server actions use `refresh()` from `next/cache` and `redirect()` from `next/navigation`. Files marked `"use server"` expose every export as a callable action, so server-only helpers (like `recordMatchDecision`) live in non-action modules.
- Typed route props (`PageProps<"/route">`) come from `npx next typegen`. `searchParams` is a Promise.
- After submit, React resets forms, which once left a select showing a value that differed from its state (a food-safety risk on the donor form). The donor form submits through `startTransition` instead of the form `action` prop. Watch for it in any controlled form.
- Starting `npm run dev` rewrites `next-env.d.ts`; restore it with `git checkout next-env.d.ts` before committing.
- Route types are generated by `npm run build`; run it after adding a route or `PageProps<"/route">` fails.
- Browser testing: use `http://localhost:3000` (https fails). Reseed afterward.

## Production database (read before any schema change)

- `db:reset` and `db:reset:live` now drop every table first (`src/db/drop-all.ts`). Before this, adding a NOT NULL column to a table with rows made drizzle-kit run `delete from <table>` under `--force`, which fails when other tables reference those rows. For a live schema change without wiping data, use the manual ALTER route above.
- The volunteer availability PR adds two tables and a nullable `drivers.volunteer_id`; the sign-up PR adds four columns to `volunteers`. Before merging either, run `npm run db:reset:live` from the volunteer-signup branch (it now drops and recreates every table, then reseeds).

- Schema change means `npm run db:push` against Turso **before** merging. The owner runs it in their own terminal and says so. Wait for that confirmation. Merging early broke the live site once (PR #10).
- drizzle-kit falsely warns about data loss for `NOT NULL DEFAULT false` columns when the live table has rows. Choose "No, abort", run `ALTER TABLE ... ADD <col> integer DEFAULT false NOT NULL;` in the Turso SQL console, then confirm `db:push` says "No changes detected". **Never choose the truncate option.**
- Changing an env var in Vercel needs a redeploy. After PR #11 a stale `DATABASE_AUTH_TOKEN` (the token had been rotated) produced "HTTP 400" on a plain select and looked like a missing column. Check the token before blaming the schema.
- `npm run db:reset:live` wipes and reseeds Turso (reads `.env.turso`). It is the owner's to run, and unlike the scheduled reset it wipes the AI log too. To refresh the data before sharing the link, use **Actions → Reset demo data → Run workflow**.
- The scheduled reset runs `main`'s seed against the live tables. Push a schema change to Turso before merging, or the next reset can fail.
- After each merge, check `/provider`, `/dispatcher`, `/driver`, `/donor` and `/metrics` on the live site for error digests.

## Key decisions already made (don't relitigate without a reason)

- **Human in the loop.** Models propose; a person confirms. No model output writes to the database by itself.
- **Code enforces rules, the model ranks or extracts.** Storage filtering, driver and vehicle eligibility, the prepared-food rule, safe-by hours, distances, and capacity math are all code.
- **Safe direction.** When unsure about temperature or spoilage, the intake reader picks colder and more perishable and lowers confidence. The eval counts unsafe-direction errors separately.
- **Opus 5.5 at low effort is the default** for all three features. Haiku 5.5 is about 40 times cheaper but measurably worse on combined quantities (intake) and whole-load fit (matching). Switching needs the weight-per-unit rework noted below.
- Warehouse is a destination (final stop in v1). Two-leg routing is roadmap.
- Real org names for realism, all other details invented, with a disclaimer that the demo isn't affiliated with or endorsed by anyone. Keep that disclaimer.
- Every AI suggestion is logged in `ai_suggestions` and marked accepted or edited when the person decides.

## Evals (the strongest part of the portfolio story)

| Feature | Cases | Opus 5.5 | Haiku 5.5 | Details |
|---|---|---|---|---|
| Intake | 63 | Original 32: 88%. Fresh held-out sets: 13/13, 9/11 (misses were cautious spoilage labels, weights all right), 7/7 after the urgent-frozen rule | Original 32: 78%; 91% (51/56) after fixes but overcorrects | `eval/intake-summary.md` |
| Matching | 25 (15 baseline + 10 hard) | 15/15 and 10/10 | 23/25, same two misses every rerun | `eval/match-summary.md` |
| Drafted messages | 21 | 18/21 first run; 20/21 after two wrong labels were fixed; 21/21 on a later full re-run | 18/21 first run; 21/21 after the label fix and on the full re-run | `eval/draft-summary.md` |

Protocol used, worth keeping: write fresh cases before touching the prompt, baseline, change one thing, re-run, record misses honestly, never edit a label after seeing a run unless it was wrong (and say so). Known weaknesses are listed in each summary; the main ones are that the answer keys were drafted by Claude and reviewed by one person (the owner), runs are single, and Opus hasn't been re-run on all intake cases since the last prompt changes (about 27 older cases, roughly 75 cents for a full run). A perfect Opus score on the match sets means the sets are too easy, not that matching is solved.

Known label issues, left as written: `h-pizza-late` (weight range lower than the prompt's own tray-weight rule), `banquet-hot` (expects one combined item and an unambiguous ready time), (`h-indirect-need` was fixed: hummus swapped for spinach, not yet re-run).

## Next steps

Suggested order; the owner chooses.
1. **Haiku as the draft default?** Haiku 5.5 matched Opus on the draft eval at about 1/40 the cost. Before switching: read its saved drafts in `eval-results/` for tone, add more cases, run it more than once. Also add a match case that checks cautions contain no internal ids or advice the app can't act on (splitting a load), and re-run `h-indirect-need` (now tofu and spinach).
2. **README** exists; keep it current and add screenshots or a GIF.
3. **Deployed** (Vercel plus Turso). Keep `AI_DAILY_LIMIT` low for the public demo (20 per feature is about 70 cents a day at most). Decide what the demo does when the cap is hit.
4. **Demo recording** and an impact summary (the `/metrics` export covers part of this; simulated data).
5. **Provider and dispatch follow-ups** (none requested yet): dispatcher-adjustable ETA refreshed on pickup or lateness; reminders for unconfirmed deliveries and a provider "report a problem" option; fall-through when a destination doesn't answer in time (needs a scheduled job); smaller-amount counter-offers (needs load splitting); confirming metric definitions with Feed Spokane.
6. **Browser pass on 2026-12-20 (local, AI on, no AI calls made):** confirmed a two-decline fall-through chain (Union Gospel Mission, Truth Ministries, then House of Charity), "Offer later time" followed by "Ask again", delivery blocked while a counter is open, the stale error clearing after "Ask again", claiming a posted load, and the metrics CSV endpoint (checked with curl, no file saved). **Still unverified:** the chain running out of destinations ("no other destination" message), the "Download CSV" click itself, requests created before ETAs existed. The driver page and the provider's "Confirm received" were checked later that day on a local copy. Browser-tool caveat: clicking an off-screen button by element reference silently does nothing; scroll it into view or use the keyboard. In a short window the dispatcher panel's "Claim and assign" and "Mark delivered" sit below the fold (zoom out to reach them). The demo script is [DEMO-SCRIPT.md](DEMO-SCRIPT.md).
7. Optional: dispatcher stat for AI acceptance rate (the data is already logged); run Opus on all intake cases; compute total weight in code from quantity times weight-per-unit (only matters if Haiku becomes the default for intake); polish: a vehicle name that already contains parentheses produces "Van 1 (refrigerated))" style double parentheses in drafts.

`ROADMAP.md` holds the owner's longer list of future ideas (vehicle capacity, routing, volunteer coordination, provider wish lists, destination confirmation, intelligence). Add to it when the owner floats an idea rather than letting it get lost.

## Working agreements with the owner

- Ask before any paid API run, and say the estimated cost first. **After every paid run, report the running total spent today** (the owner asked for this). Known spend: about $1.55 on intake and match evals in an earlier session, then about $0.33 on drafted messages (five live drafts, one fix re-run, both evals, one 2-case re-run), then about $0.28 (subject-prompt change: both full evals $0.243, three live drafts in the browser about $0.035). Total on 2026-12-18: about $2.16. Costs are estimated from token counts and listed prices. (One earlier small verification ran without asking and was flagged afterward.)
- Commit only when asked. The owner often says "commit this" together with the next task.
- Explain terms like "lint" when asked; the owner is a product manager, not a full-time engineer. Plain language, concrete next options, recommendation first.
- Report evals honestly: say when a result is only a small single run, and say when a label might be wrong.
- Keep `COMMANDS.md`, `ROADMAP.md`, and `AI-FEATURES.md` current when commands, ideas, or AI behavior change.
- Per feature: branch, `npx tsc --noEmit`, `npx eslint src`, `npm run build` when routes change, test in the browser, commit, PR, merge only on the owner's word. A bare "merge it" does not cover a schema change that hasn't been pushed to Turso.
- Commit messages end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`; PR bodies end with `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.

## Security and hygiene

- The Anthropic key lives only in `.env.local` (git-ignored). An earlier key was pasted into chat and has been rotated. Never print, paste, or commit key contents, and never send the owner's personal details to external services.
- A live Turso token was once pasted into chat. It was not used, and the owner rotated it. Credentials are the owner's to type in their own terminal; never run live-database commands with credentials supplied in chat (`DEPLOY.md` says the same).
- `eval-results/`, `*.db`, `.env*` (except `.env.example`), and `.next` are git-ignored. `docs/eval/` reports are meant to be committed.
- Windows notes: LF to CRLF warnings on commit are harmless. Avoid `python -` heredocs in the bash tool (one hung). To stop a stray dev server, find it by command line in PowerShell before killing it.
- Claude Code auto-compact: the owner changed the Sonnet 5.5 window to 600k in `~/.claude/settings.json`. The running session still showed 400k; `/autocompact 600000` applies it (a literal `[auto|600000]` is rejected).
