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
| `npm run db:push` | Creates or updates the database tables to match `src/db/schema.ts`. Run it after changing the schema. |
| `npm run db:seed` | Clears all data, then fills the database with the demo data from `src/db/seed.ts`. Safe to re-run. Dates are relative to the time you run it. |
| `npm run db:reset` | Runs `db:push`, then `db:seed`. The "make it all fresh" shortcut. |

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
