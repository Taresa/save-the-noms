# Turning the AI on and off (Vercel site)

The live demo has two modes:

| Mode | What visitors get | Cost |
|---|---|---|
| **Sample mode** (default) | Every AI button works, but the result comes from plain code and says so ("Sample result… not the AI"). Intake can only read the three example messages. | Nothing |
| **Real AI** | The model reads any message, ranks destinations by meaning, and writes the drafts. | About a cent per click |

Which mode you're in is decided by two settings in Vercel. Nothing in the code needs to change, and you never have to touch GitHub.

| Setting | Sample mode | Real AI |
|---|---|---|
| `ANTHROPIC_API_KEY` | not set | set to your key |
| `AI_MODE` | `sample` | not set (deleted) |
| `AI_DAILY_LIMIT` | doesn't matter | a small number, such as `20` |

The site header shows a badge, "AI features enabled" or "AI features disabled", that follows these same two settings. In sample mode it also invites visitors to contact you on GitHub. Use the badge as a quick check after each redeploy.

Setting names must match exactly, including capitals and underscores, with no quote marks and no spaces around the value.

Vercel's screens change now and then, so a button may be worded a little differently from this guide. The steps will still be the same.

---

## Turn the AI ON

### Before you start (once)

1. Go to **console.anthropic.com** and sign in.
2. Set a **monthly spend limit** for your account or workspace, such as $5. Look under Settings, then Limits or Billing. This is the hard stop that protects you if anything goes wrong, so don't skip it.
3. Create an **API key** (Settings, then API Keys, then Create Key). Name it `save-the-noms-vercel`. Copy the key right away, because you can't see it again.

Keep the key to yourself. Don't paste it into chat, a document in the project, or a commit. If you use a password manager, save it there.

### In Vercel

1. Go to **vercel.com**, open the **save-the-noms** project, and click **Settings**, then **Environment Variables**.
2. Click **Add** (or **Add New**).
   - Name: `ANTHROPIC_API_KEY`
   - Value: paste your key
   - Environment: **Production** (or all environments)
   - If there is a **Sensitive** switch, turn it on. It hides the value after you save.
   - Save.
3. Add a second variable:
   - Name: `AI_DAILY_LIMIT`
   - Value: `20`
   - Save. (It limits real AI calls to 20 per feature per day, about 70 cents a day at most. After that the site falls back to sample results by itself.)
4. Find **`AI_MODE`** in the list and **delete** it. This step matters: while `AI_MODE` is `sample`, the AI stays off even with a key set.
5. Redeploy so the changes take effect. Settings changes only apply to new deployments. Go to **Deployments**, open the latest one, click the **⋯** menu, choose **Redeploy**, and confirm. Wait for it to say **Ready** (about a minute).

### Check that it's really on

1. Open https://save-the-noms.vercel.app/donor.
2. **Type your own message** instead of using an example, for instance: `Bakery closing early. Around 8 trays of day-old bread and a box of muffins, ready at 6.`
3. Click **Fill in the items from my message**.
4. Real AI is working if the form fills in sensibly for your own wording and the green box does **not** say "Sample result".
5. Optional: in the Anthropic Console, open Usage. You should see a small charge appear within a few minutes.

If the form shows "isn't available right now", see Troubleshooting below.

---

## Turn the AI OFF

Pick the one that fits.

### A. Back to sample mode (normal)

Use this when your demo is over. It's free and visitors still get working buttons.

1. In Vercel, go to **Settings**, then **Environment Variables**.
2. Click **Add**:
   - Name: `AI_MODE`
   - Value: `sample` (lowercase)
   - Save.
3. **Redeploy** (Deployments, latest, ⋯, Redeploy). Wait for **Ready**.
4. Check: on the donor page, type your own message and click Fill in. You should now get the "Demo mode…" message asking you to use an example, and examples show "Sample result".

You can leave the API key stored in Vercel. With `AI_MODE=sample` it is never used. If you'd rather not keep it there, also delete `ANTHROPIC_API_KEY` in the same visit (before the redeploy).

### B. Emergency stop (right now, no redeploy)

Use this if you see a cost you don't expect or think the key has leaked.

1. In the **Anthropic Console**, go to API Keys and **delete or disable the key**. It stops working immediately.
2. Then do option A when you can.

While the key is dead, the AI buttons on the site show "isn't available right now" instead of sample results. That's expected. Option A brings the sample results back.

---

## Good to know

- **Why 20 a day?** `AI_DAILY_LIMIT` counts real AI calls over the last 24 hours, separately for each feature. After 20, the site switches to sample results on its own and says so on screen. It's a seatbelt for ordinary use, not a defense against someone attacking the site, which is why the Anthropic spend limit matters more.
- **Cost:** about 1.3 cents per intake, 1.1 cents per destination suggestion and 1.1 cents per drafted message on the default model.
- **If Anthropic's spend limit is reached,** the AI buttons show "isn't available right now" until the limit resets or you raise it. They don't switch to samples on their own. Option A fixes it.
- **For an interview or demo:** turn the AI on shortly before (steps above), run through it yourself once, then turn it off afterward (option A). Remember each change needs a redeploy.
- **No key needed to try locally:** your own computer behaves the same way. `.env.local` with `ANTHROPIC_API_KEY` means real AI. Without it (or with `AI_MODE=sample`) you get samples. See `COMMANDS.md`.

## Troubleshooting

| What you see | Likely cause | Fix |
|---|---|---|
| Still says "Sample result" after turning on | `AI_MODE` is still set, or you didn't redeploy | Delete `AI_MODE`, redeploy, wait for Ready |
| "isn't available right now" | Key typed wrongly, key disabled, or Anthropic spend limit reached | Re-enter the key in Vercel and redeploy; check the key and limits in the Anthropic Console |
| Worked, then went back to samples | The daily cap was reached | Wait for the next day, or raise `AI_DAILY_LIMIT` and redeploy |
| Your change has no effect | Variable name misspelled (names are case sensitive) or you didn't redeploy | Compare the name letter for letter, then redeploy |
| Unexpected charges | Real AI left on | Do option B, then option A |
