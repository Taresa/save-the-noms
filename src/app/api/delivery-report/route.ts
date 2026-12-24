import { parsePeriod } from "@/lib/hours";
import { loadBoard } from "@/lib/queries";
import { computeDeliveryReport, deliveryCsv, parseScope } from "@/lib/reports";
import { todayPacific } from "@/lib/shifts";

// Demo app: no authentication, and all data is invented. A real deployment would limit each organization to its own report.

/** GET /api/delivery-report?for=provider:3&from=2026-12-01&to=2026-12-31 returns a CSV. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const period = parsePeriod(url.searchParams.get("from") ?? undefined, url.searchParams.get("to") ?? undefined, todayPacific(Date.now()));
  if (period.error) return Response.json({ error: period.error }, { status: 400 });

  const scope = parseScope(url.searchParams.get("for") ?? undefined);
  const report = computeDeliveryReport(await loadBoard(), scope, period);
  const who = `${scope.kind}${scope.id === null ? "s" : `-${scope.id}`}`;
  return new Response(deliveryCsv(report), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="deliveries-${who}-${period.from}-to-${period.to}.csv"`,
    },
  });
}
