# Commands

Quick reference for commands used in this project. Run them from the project folder. Add new ones here as we go.

## App

| Command | What it does |
|---|---|
| `npm install` | Installs the project's dependencies. Run it once after cloning, or after `package.json` changes. |
| `npm run dev` | Starts the app locally with live reload. Open http://localhost:3000. Stop it with Ctrl+C. |
| `npm run build` | Builds the production version. A good check that everything compiles before deploying. |
| `npm start` | Runs the production build (run `npm run build` first). |
| `npm run lint` | Checks the code for style problems and likely mistakes. |
| `npx tsc --noEmit` | Type-checks the TypeScript without producing any files. |

## Database

The local database is a SQLite file named `local.db`. It is created by these commands and ignored by git.

| Command | What it does |
|---|---|
| `npm run db:push` | Creates or updates the database tables to match `src/db/schema.ts`. Run it after changing the schema. For the live Turso database, set `DATABASE_URL` and `DATABASE_AUTH_TOKEN` in your terminal session first, so the new table exists before the new code is deployed (or use `db:reset:live`, which also wipes the data). |
| `npm run db:seed` | Clears all data except the AI suggestion log, then fills the database with the demo data from `src/db/seed.ts`. Safe to re-run. Dates are relative to the time you run it. |
| `npm run db:reset:live` | Drops every table, recreates them and reloads the **live** demo database on Turso. Reads `DATABASE_URL` and `DATABASE_AUTH_TOKEN` from `.env.turso` (git-ignored, never committed), refuses to run with placeholder values or a non-Turso address, and makes you type `RESET` first. Use it to refresh the public demo's data before sharing the link. |
| `npm run db:reset` | Drops every table (`src/db/drop-all.ts`), runs `db:push`, then `db:seed`. The "make it all fresh" shortcut. Dropping first avoids a drizzle-kit failure when a new NOT NULL column is added to a table that already has rows other tables point at. |

## Settings (environment variables)

Set these in `.env.local` for local use, or in Vercel for a deployed demo. `.env.example` lists them all. Never commit `.env.local`.

| Name | What it does |
|---|---|
| `ANTHROPIC_API_KEY` | Turns on the real AI features. Without it the AI buttons return labeled sample results. |
| `AI_MODE=sample` | Forces sample results even when a key is set. Free, and safe for a public demo. |
| `AI_DAILY_LIMIT` | Real AI calls per feature per day (default 100). Past it, sample results are used. |
| `DATABASE_URL`, `DATABASE_AUTH_TOKEN` | Use a Turso database instead of `local.db`. Used with `npm run db:reset` and on Vercel. See `docs/DEPLOY.md`. |

## AI evaluation

These call the Anthropic API, so **each run costs real money** (a full run on the default model is roughly 50 cents). The API key is read from `.env.local`.

| Command | What it does |
|---|---|
| `npm run eval:match` | Runs the hand-labeled destination-matching scenarios (15 baseline plus 10 harder ones tagged `hard`; use `--tag hard` for only the harder set) through the matcher and prints how often the top choice is acceptable, whether rule-breaking suggestions slip through, cost, and speed. Also writes a report to `docs/eval/`. Takes the same `--model`, `--only`, `--tag`, and `--label` options as the intake eval. |
| `npm run eval:draft` | Runs the 21 hand-labeled drafted-message scenarios through the draft writer and checks facts, invented times and phone numbers, pronouns, and per-scenario rules by code. Tone is not graded; the drafts are saved in `eval-results/` to read. Costs about 25 cents on Opus (under a cent on Haiku). Takes `--model`, `--only`, `--tag`, and `--label`. |
| `npm run eval:intake -- --tag holdout3` | Runs only the cases with that tag (for example a fresh set written before a prompt change). |
| `npm run eval:intake -- --label baseline` | Adds a label to the report file name, so a before-the-fix run isn't overwritten by the after-the-fix run. |
| `npm run eval:intake` | Runs all the hand-labeled donation messages (57 and counting) through the intake reader and prints accuracy, safety errors, cost, and speed. Also writes a report to `docs/eval/`. |
| `npm run eval:intake -- --model claude-haiku-5-5` | Same, with a different model, so models can be compared on accuracy and cost. |
| `npm run eval:intake -- --only lasagna,injection` | Runs only the named cases. Handy for checking one fix cheaply. |

## Git

| Command | What it does |
|---|---|
| `git status` | Shows which files changed and which are staged for commit. |
| `git log --oneline` | Shows the commit history, one line per commit. |
| `git add <file>` | Stages a file for the next commit. |
| `git commit -m "message"` | Saves the staged changes as a commit. |
| `git diff` | Shows the changes you haven't staged yet. |

## Files you shouldn't commit

- `.env.local` holds the API key. It is ignored by git. Never paste its contents into chat or an issue.
- `local.db` is the local database, ignored by git. Rebuild it any time with `npm run db:reset`.
