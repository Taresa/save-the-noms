# Deploying the demo (Vercel + Turso)

Goal: a public link anyone can open, with no cost beyond free tiers, and no way for visitors to run up an AI bill.

Why two services: Vercel runs the app, but its file system is read-only, so the local `local.db` file can't be the database. Turso hosts the same kind of SQLite database online. The app already supports it through two settings.

**Recommended setup for a public demo:** deploy with `AI_MODE=sample`. Every AI button then returns a clearly labeled sample result made by plain code, which costs nothing and can't be abused. Turn on the real AI later, with a low cap, if you want people to see it (see step 6).

Things only you can do are marked **You**. Anything that asks you to sign up, log in, or paste a secret is yours; nobody else (including an AI assistant) should type those for you.

## 1. Create the database on Turso (You)

1. Sign up at turso.tech (free tier is enough).
2. In the Turso dashboard, create a database, for example `save-the-noms`. Pick a region near Spokane (a US West region).
3. Open the database and copy its **URL** (starts with `libsql://`).
4. Create a **token** for that database (the dashboard has a "Create token" or "Generate token" button) and copy it. Read and write access is needed.

Treat the token like a password. Don't paste it into chat, a file in the repo, or a commit.

## 2. Put the tables and demo data into it (You, from a terminal in the project folder)

PowerShell, one session:

```powershell
$env:DATABASE_URL = "libsql://YOUR-DATABASE-URL"
$env:DATABASE_AUTH_TOKEN = "YOUR-TOKEN"
npm run db:reset
```

`db:reset` creates the tables and then loads the seed (12 donors, 11 food providers, 6 drivers, 4 vehicles, 30 donations). Close the terminal afterward so the token isn't left in the session.

**Easier for every later refresh:** put the two values in a file called `.env.turso` in the project folder (it is git-ignored, so it stays on your computer) and run `npm run db:reset:live`. It reads the file, shows which database it is about to erase, and waits for you to type `RESET`. Use this instead of pasting the token into a terminal. Don't put these values in `.env.local`: the app reads that file in `npm run dev`, which would point your practice runs at the live data. Expect "Seeded 12 donors..." at the end. If you see an authentication error, the token is wrong or lacks write access.

## 3. Put the code on GitHub (You)

Vercel deploys from a GitHub repository. (This project's repo is already on GitHub as `save-the-noms`; if you are deploying a copy, create an empty repository there and push the project to it.) The `.gitignore` already keeps `.env.local` and `local.db` out. Check with `git status` that no `.env` file is staged before you push.

## 4. Create the Vercel project (You)

1. Sign up at vercel.com with GitHub (the free "Hobby" plan is fine for a personal demo).
2. **Add New → Project**, import the repository. Framework preset: Next.js (detected automatically). Leave build and output settings alone.
3. Before clicking Deploy, open **Environment Variables** and add:

| Name | Value |
|---|---|
| `DATABASE_URL` | the Turso URL from step 1 |
| `DATABASE_AUTH_TOKEN` | the Turso token from step 1 |
| `AI_MODE` | `sample` |

Do not add `ANTHROPIC_API_KEY` yet.

4. Click **Deploy**. When it finishes, Vercel shows the public address (something like `save-the-noms.vercel.app`).

## 5. Check it

Open the address and run through:
- `/donor`: click "Canceled party" under "Try an example", then "Fill in the items from my message". It should say it's a sample result.
- `/dispatcher`: open a donation and click "Suggest destinations". It should say it's a sample ranking from simple rules.
- On a claimed donation, "Draft a message": the draft should say it's from a fixed template.
- The footer disclaimer (not affiliated with Feed Spokane or any organization shown) is visible.

If a page errors, open the deployment's **Logs** in Vercel. The usual causes are a mistyped `DATABASE_URL` or token.

## 6. Optional: turn on the real AI with a spending guard (You)

The full step-by-step version, including turning it back off, is in [AI-SWITCH.md](AI-SWITCH.md).

Only if you want visitors to see the model. Do both guards:

1. In the Anthropic Console, set a **monthly spend limit** on the key's workspace to an amount you're comfortable losing (for example $5). This is the hard stop.
2. In Vercel, add `ANTHROPIC_API_KEY`, set `AI_DAILY_LIMIT` to a small number (for example `20`; it's per feature per day), and **delete the `AI_MODE` variable**. Redeploy.

With a key and a cap set, the app uses the real model until the day's cap is reached and then falls back to sample results by itself, with the screen saying so. Setting `AI_MODE=sample` again switches the AI off at once.

Note the cap counts real AI calls stored in the database, over a rolling 24 hours. It protects against ordinary use, not a determined attacker, which is why the Anthropic spend limit matters.

## Automatic reset

`.github/workflows/reset-demo.yml` is a GitHub Actions workflow (a script GitHub runs on a schedule) that reseeds the live database every 4 hours. **Everything visitors add is erased at the next run.** The AI suggestion log is kept, so the daily spending cap still counts.

- **Set it up (You):** on GitHub, open the repo's **Settings → Secrets and variables → Actions** and add `DATABASE_URL` and `DATABASE_AUTH_TOKEN`, the same values Vercel uses.
- **Reset now:** **Actions → Reset demo data → Run workflow**. Do this right before sharing the link.
- **Stop it:** **Actions → Reset demo data → ··· → Disable workflow**.
- **Limits:** GitHub can start runs late, and [disables schedules in a public repo after 60 days without activity](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows).
- **Schema changes:** the reset reloads data only. Push table changes first, as before.

## Things to know before sharing the link

- **Anyone can change the data.** There's no login, by design (a role switcher stands in). Visitors can claim donations, assign drivers and post new ones. The data is fictional, but it will drift and get messy.
- **The demo data goes stale.** Times in the seed are relative to when it was loaded, so "safe for 5 hours" slowly turns into "overdue". The [automatic reset](#automatic-reset) refreshes it every 4 hours. `npm run db:reset:live` still works, and unlike the automatic one it wipes the AI log too.
- **Real names, fictional everything else.** The data uses real Spokane-area organization names with invented contacts, quantities and events, and the disclaimer says the demo isn't affiliated with or endorsed by any of them. Keep that disclaimer.
- **Nothing is sent.** Drafted messages are copy-out only. No email, text or notification leaves the app.

## Keeping the database awake

Turso's free plan [archives a database after 10 days of inactivity](https://docs.turso.tech/cli/group/unarchive.md), and bringing it back is a manual step. So `vercel.json` defines a [Vercel cron job](https://vercel.com/docs/cron-jobs) (a scheduled task) that calls `/api/keepalive` once a day, at some point between 13:00 and 14:00 UTC. That route reads one row.

- **Check it:** in Vercel, open the cron job's logs. Each daily run should show status 200. Cron jobs run only on the production deployment, and Vercel doesn't retry a failed run.
- **If the database is already archived** (pages that load data show errors): with Turso's command-line tool, run `turso group list`, then `turso group unarchive <group-name>`. On Windows the tool [needs WSL](https://docs.turso.tech/cli/installation) (a Linux environment inside Windows).
- **Not guaranteed:** Turso doesn't say what counts as activity. Load the live site before you share the link.

## Later (not built)

Simple password protection for the dispatcher view, and a canned screenshot-and-GIF walkthrough for people who don't click through.
