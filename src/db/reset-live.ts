/**
 * Resets the LIVE (Turso) demo database: recreates the tables and reloads the seed data.
 *
 *   npm run db:reset:live
 *
 * Reads DATABASE_URL and DATABASE_AUTH_TOKEN from .env.turso (git-ignored). Refuses to run unless the address is a
 * real libsql:// address, the placeholders are replaced, and the person types RESET. It never prints the token.
 * This wipes every donation, assignment and AI log in the live database, so it is a separate command from
 * `npm run db:reset`, which only touches the local file.
 */
import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createInterface } from "node:readline/promises";

const FILE = ".env.turso";

function stop(message: string): never {
  console.error(`\n${message}\n`);
  process.exit(1);
}

async function main() {
  if (!existsSync(FILE)) stop(`${FILE} not found. Create it in the project folder with DATABASE_URL and DATABASE_AUTH_TOKEN (see docs/DEPLOY.md).`);
  process.loadEnvFile(FILE);

  const url = process.env.DATABASE_URL ?? "";
  const token = process.env.DATABASE_AUTH_TOKEN ?? "";
  if (!url.startsWith("libsql://")) stop(`DATABASE_URL in ${FILE} must start with libsql:// (it is the Turso address, not the local file).`);
  if (url.includes("PASTE-") || token.includes("PASTE-") || !token) stop(`${FILE} still has placeholder values. Replace them with your real Turso URL and token, then try again.`);

  const host = new URL(url.replace("libsql://", "https://")).host;
  if (!process.stdin.isTTY) stop("This command asks for confirmation, so it has to be run in an interactive terminal.");

  console.log(`\nThis will ERASE and reload all data in the live database:\n  ${host}\nThe public demo will show fresh seed data afterward.\n`);
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = (await rl.question("Type RESET to continue (anything else cancels): ")).trim();
  rl.close();
  if (answer !== "RESET") stop("Cancelled. Nothing was changed.");

  // Child processes inherit the Turso settings loaded above, so they act on the live database.
  console.log("\nClearing old tables...");
  execSync("npx tsx src/db/drop-all.ts", { stdio: "inherit" });
  console.log("\nCreating tables...");
  execSync("npx drizzle-kit push --force", { stdio: "inherit" });
  console.log("\nLoading demo data...");
  execSync("npx tsx src/db/seed.ts", { stdio: "inherit" });
  console.log(`\nDone. The live demo at ${host} now has fresh data.`);
}

main().catch((e) => stop(`Failed: ${e instanceof Error ? e.message.replaceAll(process.env.DATABASE_AUTH_TOKEN ?? "\u0000", "[token hidden]") : "unknown error"}`));
