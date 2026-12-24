import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { PrintButton } from "@/components/print-button";
import { formatLbs } from "@/lib/format";
import { parsePeriod } from "@/lib/hours";
import { loadBoard } from "@/lib/queries";
import { computeDeliveryReport, parseScope } from "@/lib/reports";
import { todayPacific } from "@/lib/shifts";

export const metadata = { title: "Delivery reports · Save the Noms" };

const dayLabel = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const th = "px-3 py-2 font-medium";
const num = "px-3 py-2 text-right";

async function ReportView({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await io();
  const [params, board] = await Promise.all([searchParams, loadBoard()]);
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  // eslint-disable-next-line react-hooks/purity -- request-time read after `await io()`
  const today = todayPacific(Date.now());
  const period = parsePeriod(one(params.from), one(params.to), today);
  const scope = parseScope(one(params.for));
  const report = computeDeliveryReport(board, scope, period);
  const value = scope.id === null ? scope.kind : `${scope.kind}:${scope.id}`;
  const query = `for=${value}&from=${period.from}&to=${period.to}`;
  const everyone = scope.kind === "donor" ? "All donors" : "All food providers";
  const byName = <T extends { name: string }>(list: T[]) => [...list].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="space-y-6">
      <form method="get" className="card flex flex-wrap items-end gap-3 p-4 print:hidden">
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink-soft">Report on</span>
          <select key={value} name="for" defaultValue={value} className="field w-auto max-w-full">
            <option value="provider">All food providers</option>
            <option value="donor">All donors</option>
            <optgroup label="One food provider">
              {byName(board.providers).map((p) => (
                <option key={p.id} value={`provider:${p.id}`}>
                  {p.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="One donor">
              {byName(board.donors).map((d) => (
                <option key={d.id} value={`donor:${d.id}`}>
                  {d.name}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink-soft">From</span>
          <input type="date" name="from" required defaultValue={period.from} className="field w-auto" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink-soft">To</span>
          <input type="date" name="to" required defaultValue={period.to} className="field w-auto" />
        </label>
        <button type="submit" className="btn btn-primary">
          Show report
        </button>
        <span className="ml-auto flex flex-wrap gap-2">
          <PrintButton label="Print report" />
          <a href={`/api/delivery-report?${query}`} className="btn btn-outline">
            Download CSV
          </a>
        </span>
      </form>
      {"error" in period && period.error && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 print:hidden">
          {period.error} Showing the last 30 days instead.
        </p>
      )}

      <section aria-label="Report" className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-ink">
            {report.name ?? everyone}, {dayLabel(period.from)} to {dayLabel(period.to)}
          </h2>
          <p className="text-sm text-muted">
            {report.totals.deliveries} {report.totals.deliveries === 1 ? "delivery" : "deliveries"} · {formatLbs(report.totals.lbs)} · {report.totals.miles} miles. Weights are estimates, not scale
            weights, so this is not a tax receipt. Miles are straight-line estimates unless the driver entered them; one organization&apos;s list marks estimates with *. Demo data: all figures are invented.
          </p>
        </div>

        {report.lines.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line-strong px-4 py-8 text-center text-sm text-muted">No deliveries in this period.</p>
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full text-left text-sm">
              {scope.id === null ? (
                <>
                  <thead className="border-b border-line text-muted">
                    <tr>
                      <th scope="col" className={th}>{scope.kind === "donor" ? "Donor" : "Food provider"}</th>
                      <th scope="col" className={`${th} text-right`}>Deliveries</th>
                      <th scope="col" className={`${th} text-right`}>Pounds</th>
                      <th scope="col" className={`${th} text-right`}>Miles</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {report.organizations.map((o) => (
                      <tr key={o.id}>
                        <td className="px-3 py-2 font-medium text-ink">
                          <Link href={`/dispatcher/reports?for=${scope.kind}:${o.id}&from=${period.from}&to=${period.to}`} className="underline print:no-underline">
                            {o.name}
                          </Link>
                        </td>
                        <td className={num}>{o.deliveries}</td>
                        <td className={num}>{o.lbs.toLocaleString("en-US")}</td>
                        <td className={num}>{o.miles}</td>
                      </tr>
                    ))}
                  </tbody>
                </>
              ) : (
                <>
                  <thead className="border-b border-line text-muted">
                    <tr>
                      <th scope="col" className={th}>Delivered</th>
                      <th scope="col" className={th}>{scope.kind === "donor" ? "Went to" : "From"}</th>
                      <th scope="col" className={th}>Food</th>
                      <th scope="col" className={`${th} text-right`}>Pounds</th>
                      <th scope="col" className={`${th} text-right`}>Miles</th>
                      <th scope="col" className={th}>Receipt confirmed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {report.lines.map((l) => (
                      <tr key={l.id}>
                        <td className="whitespace-nowrap px-3 py-2">{dayLabel(l.date)}</td>
                        <td className="px-3 py-2">{scope.kind === "donor" ? l.provider : l.donor}</td>
                        <td className="px-3 py-2 text-ink-soft">{l.items}</td>
                        <td className={num}>{l.lbs.toLocaleString("en-US")}</td>
                        <td className={`${num} whitespace-nowrap`}>{l.miles === null ? "" : `${l.miles}${l.milesEstimated ? "*" : ""}`}</td>
                        <td className="px-3 py-2">{l.confirmed ? "Yes" : "Not yet"}</td>
                      </tr>
                    ))}
                  </tbody>
                </>
              )}
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default function ReportsPage({ searchParams }: PageProps<"/dispatcher/reports">) {
  return (
    <>
      <div className="hero mb-6 flex flex-wrap items-end justify-between gap-3 [--hero:var(--color-sky)] print:hidden">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Delivery reports</h1>
          <p className="text-sm text-muted">What each donor gave and each food provider received. For thank-you letters and grant reports.</p>
        </div>
        <Link href="/dispatcher" className="text-sm font-medium text-brand-strong underline">
          Back to dispatch
        </Link>
      </div>
      <Suspense fallback={<p className="text-sm text-muted">Loading report…</p>}>
        <ReportView searchParams={searchParams} />
      </Suspense>
    </>
  );
}
