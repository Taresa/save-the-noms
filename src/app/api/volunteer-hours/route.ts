import { db, schema } from "@/db";
import { computeHours, hoursCsv, parsePeriod } from "@/lib/hours";
import { todayPacific } from "@/lib/shifts";

// Demo app: no authentication, and all data is invented. A real deployment would restrict this to the dispatcher,
// because it contains every volunteer's name, email and phone.

/** GET /api/volunteer-hours?from=2026-12-01&to=2026-12-31 returns a CSV of every volunteer's hours. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const period = parsePeriod(url.searchParams.get("from") ?? undefined, url.searchParams.get("to") ?? undefined, todayPacific(Date.now()));
  if (period.error) return Response.json({ error: period.error }, { status: 400 });

  const [volunteers, shifts, rows, extras] = await Promise.all([
    db.select().from(schema.volunteers),
    db.select().from(schema.shifts),
    db.select().from(schema.shiftAssignments),
    db.select().from(schema.volunteerHours),
  ]);
  const report = computeHours(volunteers, shifts, rows, extras, period);
  return new Response(hoursCsv(report), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="volunteer-hours-${period.from}-to-${period.to}.csv"`,
    },
  });
}
