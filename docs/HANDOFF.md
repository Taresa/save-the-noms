# Handoff

Written 2026-12-19 for whoever picks this up next (a person or a new agent session). Read this first, then [PRODUCT.md](PRODUCT.md) and [AI-FEATURES.md](AI-FEATURES.md).

## What this is

A portfolio demo for a senior/staff/principal AI product manager role. It shows the owner can both design and build. The app helps a food rescue organization (modeled on Feed Spokane, with real Spokane-area organization names and everything else invented) coordinate restaurants and grocers who donate surplus food, drivers who pick it up, and food providers (pantries, meal sites) who receive it. Problem statement, in the owner's words: coordination of food rescue is manual, slow, and delays getting food where it's needed.

Goals that shape decisions: be a convincing live demo, show product judgment (human in the loop, evals, safety direction), and stay cheap to run. No authentication; a role switcher stands in for it.

## State

Branch `init-git-repo` (main branch is `main`). All work is committed as of the last commit on this branch (drafted messages, draft eval, `h-indirect-need` fix).

**Built**
- Landing page and role switcher (Donor, Dispatcher, Driver).
- Data model and seed (12 donors, 11 food providers including a warehouse, 6 drivers, 4 vehicles, 30 donations).
- Dispatcher dashboard: urgency-sorted board, claim and assign with food-handler, box-truck, vehicle-capacity and cold-storage checks, destination, picked up, delivered.
- Donor page with AI intake (free text to structured items, flags, questions).
- Driver page (mobile-first).
- AI destination suggestions on the dispatcher forms.
- Drafted messages on the dispatcher detail panel (pickup confirmation, delivery notice, driver brief; copy-out only). Code: `src/lib/ai/draft*.ts`, `src/app/dispatcher/draft*.ts*`.
- Three eval harnesses with reports (intake, matching, drafted messages).

**Not built** (in rough priority order, see "Next steps")
- A real README (still the create-next-app default).
- Deployment, a no-API-key demo mode, a demo recording, the impact summary.

**Drafted messages, in brief** (checked in a real browser on 2026-12-18: draft, edit, copy, logging as accepted, disabled delivery-notice button without a destination): pickup confirmation to the donor, delivery notice to the destination, driver brief. Code gathers and formats the facts (`draft-context.ts`), the model writes (`draft.ts`), code checks the result (facts present, subject at most 70 characters, no phone number that isn't on file) and shows warnings. Dispatcher edits and copies; nothing is sent. Logged as `message` in `ai_suggestions`. Env var `DRAFT_MODEL`.

## Run it

```
npm install
npm run db:reset      # creates local.db and seeds it; rerun any time to restore clean data
npm run dev           # http://localhost:3000
```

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
| Intake | 57 | Original 32: 88%. Fresh held-out sets: 13/13, 9/11 (misses were cautious spoilage labels, weights all right), 7/7 after the urgent-frozen rule | Original 32: 78%; 91% (51/56) after fixes but overcorrects | `eval/intake-summary.md` |
| Matching | 25 (15 baseline + 10 hard) | 15/15 and 10/10 | 23/25, same two misses every rerun | `eval/match-summary.md` |
| Drafted messages | 21 | 18/21 first run; 20/21 after two wrong labels were fixed and re-run | 18/21 first run; 21/21 after the same | `eval/draft-summary.md` |

Protocol used, worth keeping: write fresh cases before touching the prompt, baseline, change one thing, re-run, record misses honestly, never edit a label after seeing a run unless it was wrong (and say so). Known weaknesses are listed in each summary; the main ones are that the answer keys are one person's judgment, runs are single, and Opus hasn't been re-run on all intake cases since the last prompt changes (about 27 older cases, roughly 75 cents for a full run). A perfect Opus score on the match sets means the sets are too easy, not that matching is solved.

Known label issues, left as written: `h-pizza-late` (weight range lower than the prompt's own tray-weight rule), `banquet-hot` (expects one combined item and an unambiguous ready time), (`h-indirect-need` was fixed: hummus swapped for spinach, not yet re-run).

## Next steps

Suggested order; the owner chooses.
1. **Haiku as the draft default?** Haiku 5.5 matched Opus on the draft eval at about 1/40 the cost. Before switching: read its saved drafts in `eval-results/` for tone, add more cases, run it more than once. Also add a match case that checks cautions contain no internal ids or advice the app can't act on (splitting a load), and re-run `h-indirect-need` (now tofu and spinach).
2. **README**: pitch, live link, screenshots or GIF, disclaimer, link to `AI-FEATURES.md` and the eval summaries.
3. **Deploy**: Vercel plus Turso. Set `AI_DAILY_LIMIT` low for a public demo. Decide what the demo does with no key or when the cap is hit (a canned no-key mode is promised in PRODUCT.md but not built).
4. **Demo recording** and an impact summary (pounds rescued, time to claim; simulated).
5. Optional: dispatcher stat for AI acceptance rate (the data is already logged); run Opus on all intake cases; compute total weight in code from quantity times weight-per-unit (only matters if Haiku becomes the default for intake); polish: a vehicle name that already contains parentheses produces "Van 1 (refrigerated))" style double parentheses in drafts.

`ROADMAP.md` holds the owner's longer list of future ideas (vehicle capacity, routing, volunteer coordination, provider wish lists, destination confirmation, intelligence). Add to it when the owner floats an idea rather than letting it get lost.

## Working agreements with the owner

- Ask before any paid API run, and say the estimated cost first. **After every paid run, report the running total spent today** (the owner asked for this). Known spend: about $1.55 on intake and match evals in an earlier session, then about $0.33 on drafted messages (five live drafts, one fix re-run, both evals, one 2-case re-run), then about $0.28 (subject-prompt change: both full evals $0.243, three live drafts in the browser about $0.035). Total on 2026-12-18: about $2.16. Costs are estimated from token counts and listed prices. (One earlier small verification ran without asking and was flagged afterward.)
- Commit only when asked. The owner often says "commit this" together with the next task.
- Explain terms like "lint" when asked; the owner is a product manager, not a full-time engineer. Plain language, concrete next options, recommendation first.
- Report evals honestly: say when a result is only a small single run, and say when a label might be wrong.
- Keep `COMMANDS.md`, `ROADMAP.md`, and `AI-FEATURES.md` current when commands, ideas, or AI behavior change.

## Security and hygiene

- The Anthropic key lives only in `.env.local` (git-ignored). An earlier key was pasted into chat and has been rotated. Never print, paste, or commit key contents, and never send the owner's personal details to external services.
- `eval-results/`, `*.db`, `.env*` (except `.env.example`), and `.next` are git-ignored. `docs/eval/` reports are meant to be committed.
- Windows notes: LF to CRLF warnings on commit are harmless. Avoid `python -` heredocs in the bash tool (one hung). To stop a stray dev server, find it by command line in PowerShell before killing it.
- Claude Code auto-compact: the owner changed the Sonnet 5.5 window to 600k in `~/.claude/settings.json`. The running session still showed 400k; `/autocompact 600000` applies it (a literal `[auto|600000]` is rejected).
