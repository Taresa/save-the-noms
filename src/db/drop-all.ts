/**
 * Drops every table so the next `drizzle-kit push` builds them fresh. The reset commands run this first.
 *
 * Why: when a new NOT NULL column is added to a table that already has rows, drizzle-kit wants to run
 * `delete from <table>` first, and with --force it does, which fails if other tables still point at those rows.
 * The reset commands erase everything anyway, so starting from no tables is simpler and can't fail that way.
 *
 * It acts on whatever DATABASE_URL points at (local.db when unset), so only the reset commands call it.
 */
import { sql } from "drizzle-orm";
import { db } from "./index";

async function main() {
  const rows = await db.all<{ name: string }>(sql`select name from sqlite_master where type = 'table' and name not like 'sqlite_%' and name not like '_cf_%' and name not like 'libsql_%'`);
  let remaining = rows.map((r) => r.name);
  // A table that others still reference can't go first, so retry until the referencing ones are gone.
  for (let pass = 0; pass < 10 && remaining.length > 0; pass++) {
    const failed: string[] = [];
    for (const name of remaining) {
      try {
        await db.run(sql.raw(`drop table \`${name.replaceAll("`", "")}\``));
      } catch {
        failed.push(name);
      }
    }
    remaining = failed;
  }
  if (remaining.length > 0) throw new Error(`Could not drop: ${remaining.join(", ")}`);
  console.log(`Dropped ${rows.length} tables.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
