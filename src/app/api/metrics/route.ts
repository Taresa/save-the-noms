import { loadBoard } from "@/lib/queries";
import { computeMetrics, isValidPeriodKey, toCsv } from "@/lib/metrics";

// Demo app: no authentication, and all data is invented. A real deployment would restrict who can export.

/** GET /api/metrics?period=last-30-days|last-7-days|last-12-months|all|<year>&format=csv|json */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const period = url.searchParams.get("period") ?? "last-30-days";
  const format = url.searchParams.get("format") ?? "json";
  if (!isValidPeriodKey(period)) return Response.json({ error: "period must be last-7-days, last-30-days, last-12-months, all, or a four-digit year" }, { status: 400 });
  if (format !== "csv" && format !== "json") return Response.json({ error: "format must be csv or json" }, { status: 400 });

  const report = computeMetrics(await loadBoard(), period, Date.now());
  if (format === "csv") {
    return new Response(toCsv(report), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="save-the-noms-metrics-${report.period.key}.csv"`,
      },
    });
  }
  return Response.json({
    generatedAt: new Date(report.generatedAt).toISOString(),
    period: { key: report.period.key, label: report.period.label, start: new Date(report.period.start).toISOString(), end: new Date(report.period.end).toISOString() },
    metrics: report.metrics,
  });
}
