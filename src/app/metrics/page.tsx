import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { loadBoard } from "@/lib/queries";
import { FIXED_PERIODS, NOT_AVAILABLE, computeMetrics, isValidPeriodKey, yearsWithDeliveries } from "@/lib/metrics";

export const metadata = { title: "Metrics export · Save the Noms" };

const fmt = (n: number) => n.toLocaleString("en-US");

async function MetricsView({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await io();
  const [params, board] = await Promise.all([searchParams, loadBoard()]);
  const raw = Array.isArray(params.period) ? params.period[0] : params.period;
  // eslint-disable-next-line react-hooks/purity -- request-time read after `await io()`
  const now = Date.now();
  const key = raw && isValidPeriodKey(raw) ? raw : "last-30-days";
  const report = computeMetrics(board, key, now);
  const periods = [...FIXED_PERIODS.slice(0, 3), ...yearsWithDeliveries(board).map((y) => ({ key: String(y), label: String(y) })), FIXED_PERIODS[3]];
  const day = (t: number) => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Los_Angeles" });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Metrics export</h1>
        <p className="text-sm text-muted">
          The figures Feed Spokane publishes on its Impact page and in its annual report, worked out from delivered loads here. Download them to update the website or a report.
        </p>
      </div>

      <nav aria-label="Period" className="flex flex-wrap gap-1.5">
        {periods.map((p) => (
          <Link
            key={p.key}
            href={`/metrics?period=${p.key}`}
            aria-current={p.key === report.period.key ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${p.key === report.period.key ? "bg-brand text-white" : "bg-sunken text-ink-soft hover:text-ink"}`}
          >
            {p.label}
          </Link>
        ))}
      </nav>

      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-ink">
            {report.period.label} <span className="font-normal text-muted">· {day(report.period.start)} to {day(report.period.end)}</span>
          </h2>
          <div className="flex gap-2 text-sm">
            <a href={`/api/metrics?period=${report.period.key}&format=csv`} className="rounded-md border border-brand bg-surface px-3 py-1.5 font-medium text-brand-strong hover:bg-brand-soft">
              Download CSV
            </a>
            <a href={`/api/metrics?period=${report.period.key}&format=json`} className="rounded-md border border-line-strong bg-surface px-3 py-1.5 font-medium text-ink hover:bg-canvas">
              View JSON
            </a>
          </div>
        </div>

        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {report.metrics.map((m) => (
            <div key={m.metric} className="rounded-card border border-line bg-surface px-4 py-3">
              <dt className="text-xs font-medium text-muted">{m.siteLabel || "Deliveries completed"}</dt>
              <dd className="mt-1 text-2xl font-semibold tracking-tight text-ink">
                {fmt(m.value)} <span className="text-sm font-normal text-muted">{m.unit}</span>
              </dd>
              <dd className="mt-1 text-xs text-muted">{m.definition}</dd>
              {!m.shownOnSite && <dd className="mt-1 text-xs font-medium text-ink-soft">Not on the website</dd>}
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h2 className="mb-1 text-sm font-semibold text-ink">Not in this export</h2>
        <ul className="list-disc space-y-0.5 pl-5 text-sm text-muted">
          {NOT_AVAILABLE.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export default function MetricsPage({ searchParams }: PageProps<"/metrics">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <MetricsView searchParams={searchParams} />
    </Suspense>
  );
}
