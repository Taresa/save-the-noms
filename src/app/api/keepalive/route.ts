import { connection } from "next/server";
import { db, schema } from "@/db";

/**
 * GET /api/keepalive — the Vercel cron job in vercel.json calls this once a day.
 *
 * Turso's free plan archives a database after 10 days of inactivity, and bringing it back is a manual step.
 * Reading one real row keeps the live database in use. No secret: it returns no data and reads far less
 * than the public dispatcher board does.
 */
export async function GET() {
  await connection(); // Run on every request. Without this the build could run the query once and serve a saved answer.
  await db.select({ id: schema.donors.id }).from(schema.donors).limit(1);
  return Response.json({ ok: true, checkedAt: new Date().toISOString() });
}
