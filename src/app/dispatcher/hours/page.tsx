import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { db, schema } from "@/db";
import { Avatar } from "@/components/avatar";
import { PrintButton } from "@/components/print-button";
import { computeHours, hoursOf, parsePeriod } from "@/lib/hours";
import { todayPacific } from "@/lib/shifts";
import { LogHoursForm } from "../../volunteer/hours-forms";

export const metadata = { title: "Volunteer hours · Save the Noms" };

const dayLabel = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

async function HoursView({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await io();
  const [params, volunteers, shifts, rows, extras] = await Promise.all([
    searchParams,
    db.select().from(schema.volunteers),
    db.select().from(schema.shifts),
    db.select().from(schema.shiftAssignments),
    db.select().from(schema.volunteerHours),
  ]);
  // eslint-disable-next-line react-hooks/purity -- request-time read after `await io()`
  const today = todayPacific(Date.now());
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const period = parsePeriod(one(params.from), one(params.to), today);
  const report = computeHours(volunteers, shifts, rows, extras, period);
  const t = report.totals;
  const tiles = [
    { label: "Total volunteer hours", value: hoursOf(t.totalMinutes), tone: "[--tile:var(--color-leaf)]" },
    { label: "Hours from shifts", value: hoursOf(t.shiftMinutes), tone: "[--tile:var(--color-sky)]" },
    { label: "Self-reported hours", value: hoursOf(t.extraMinutes), tone: "[--tile:var(--color-sun)]" },
    { label: "People who volunteered", value: String(t.volunteers), tone: "[--tile:var(--color-grape)]" },
  ];
  const csv = `/api/volunteer-hours?from=${period.from}&to=${period.to}`;

  return (
    <div className="space-y-6">
      <form method="get" className="card flex flex-wrap items-end gap-3 p-4 print:hidden">
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink-soft">From</span>
          <input type="date" name="from" required defaultValue={period.from} className="field w-auto" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink-soft">To</span>
          <input type="date" name="to" required defaultValue={period.to} className="field w-auto" />
        </label>
        <button type="submit" className="btn btn-primary">
          Show this period
        </button>
        <span className="ml-auto flex flex-wrap gap-2">
          <PrintButton label="Print report" />
          <a href={csv} className="btn btn-outline">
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
            Volunteer hours, {dayLabel(period.from)} to {dayLabel(period.to)}
          </h2>
          <p className="text-sm text-muted">
            Shift hours count the full length of a shift for volunteers who accepted it and were marked as showing up. Self-reported hours were entered by the volunteer or the dispatcher and
            haven&apos;t been checked. Demo data: all names and hours are invented.
          </p>
        </div>

        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {tiles.map((x) => (
            <div key={x.label} className={`tile p-4 ${x.tone}`}>
              <dt className="text-sm text-muted">{x.label}</dt>
              <dd className="text-2xl font-semibold text-ink">{x.value}</dd>
            </div>
          ))}
        </dl>

        <div className="card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-muted">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">Volunteer</th>
                <th scope="col" className="px-3 py-2 font-medium">Contact</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Shifts</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Shift hours</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Self-reported</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Total hours</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">No-shows</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {report.rows.map((r) => (
                <tr key={r.volunteer.id}>
                  <td className="px-3 py-2 font-medium text-ink">
                    <span className="mr-2 inline-block align-middle print:hidden">
                      <Avatar avatar={r.volunteer.avatar} name={r.volunteer.name} size="sm" />
                    </span>
                    {r.volunteer.name}
                    {r.volunteer.isLead && <span className="ml-1.5 rounded-full bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand-strong">Lead</span>}
                    {!r.volunteer.active && <span className="ml-1.5 text-xs font-normal text-muted">(inactive)</span>}
                  </td>
                  <td className="px-3 py-2 text-ink-soft">
                    {r.volunteer.phone}
                    <br />
                    {r.volunteer.email}
                  </td>
                  <td className="px-3 py-2 text-right">{r.shifts}</td>
                  <td className="px-3 py-2 text-right">{hoursOf(r.shiftMinutes)}</td>
                  <td className="px-3 py-2 text-right">{hoursOf(r.extraMinutes)}</td>
                  <td className="px-3 py-2 text-right font-semibold text-ink">{hoursOf(r.totalMinutes)}</td>
                  <td className="px-3 py-2 text-right">{r.noShows}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-line font-semibold text-ink">
              <tr>
                <td className="px-3 py-2">Total</td>
                <td />
                <td className="px-3 py-2 text-right">{t.shifts}</td>
                <td className="px-3 py-2 text-right">{hoursOf(t.shiftMinutes)}</td>
                <td className="px-3 py-2 text-right">{hoursOf(t.extraMinutes)}</td>
                <td className="px-3 py-2 text-right">{hoursOf(t.totalMinutes)}</td>
                <td className="px-3 py-2 text-right">{t.noShows}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <section className="card space-y-3 p-4 print:hidden">
        <h2 className="font-semibold text-ink">Add hours for a volunteer</h2>
        <p className="text-sm text-muted">For time outside a shift, such as a pop-up or a driver&apos;s pickups, when a volunteer tells you about it. It is marked as reported by the dispatcher.</p>
        <LogHoursForm by="dispatcher" today={today} volunteers={[...volunteers].sort((a, b) => a.name.localeCompare(b.name)).map((v) => ({ id: v.id, name: v.name }))} />
      </section>
    </div>
  );
}

export default function HoursPage({ searchParams }: PageProps<"/dispatcher/hours">) {
  return (
    <>
      <div className="hero mb-6 flex flex-wrap items-end justify-between gap-3 [--hero:var(--color-leaf)] print:hidden">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Volunteer hours</h1>
          <p className="text-sm text-muted">Everyone&apos;s hours for a period. Print it or download it for a report.</p>
        </div>
        <span className="flex gap-4 text-sm font-medium">
          <Link href="/dispatcher/shifts" className="text-brand-strong underline">
            Shifts
          </Link>
          <Link href="/dispatcher" className="text-brand-strong underline">
            Back to dispatch
          </Link>
        </span>
      </div>
      <Suspense fallback={<p className="text-sm text-muted">Loading hours…</p>}>
        <HoursView searchParams={searchParams} />
      </Suspense>
    </>
  );
}
