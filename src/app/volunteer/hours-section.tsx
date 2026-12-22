import { schema } from "@/db";
import { computeHours, hoursOf, parsePeriod } from "@/lib/hours";
import { formatShiftDate, formatShiftTime, todayPacific } from "@/lib/shifts";
import { skillName } from "@/lib/volunteers";
import { LogHoursForm, RemoveHoursEntry } from "./hours-forms";

type Volunteer = typeof schema.volunteers.$inferSelect;
type Shift = typeof schema.shifts.$inferSelect;
type ShiftRow = typeof schema.shiftAssignments.$inferSelect;
type Extra = typeof schema.volunteerHours.$inferSelect;

const dayLabel = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** A volunteer's own hours for a chosen period: shifts they were marked as attending, hours they reported, and a form to add more. */
export function MyHours({
  me,
  shifts,
  rows,
  extras,
  from,
  to,
  nowMs,
}: {
  me: Volunteer;
  shifts: Shift[];
  rows: ShiftRow[];
  extras: Extra[];
  from?: string;
  to?: string;
  nowMs: number;
}) {
  const today = todayPacific(nowMs);
  const period = parsePeriod(from, to, today);
  const mine = rows.filter((r) => r.volunteerId === me.id);
  const myExtras = extras.filter((e) => e.volunteerId === me.id);
  const report = computeHours([me], shifts, mine, myExtras, period);
  const total = report.rows[0];

  const attended = mine
    .filter((r) => r.status === "accepted" && r.attendance === "showed")
    .flatMap((r) => {
      const shift = shifts.find((s) => s.id === r.shiftId);
      return shift && shift.date >= period.from && shift.date <= period.to ? [shift] : [];
    })
    .sort((a, b) => b.date.localeCompare(a.date));
  const reported = myExtras.filter((e) => e.date >= period.from && e.date <= period.to).sort((a, b) => b.date.localeCompare(a.date));

  return (
    <section className="card space-y-3 p-4">
      <h2 className="font-semibold text-ink">Your hours</h2>
      <form method="get" className="flex flex-wrap items-end gap-3">
        <input type="hidden" name="volunteer" value={me.id} />
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink-soft">From</span>
          <input type="date" name="from" required defaultValue={period.from} className="field w-auto" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink-soft">To</span>
          <input type="date" name="to" required defaultValue={period.to} className="field w-auto" />
        </label>
        <button type="submit" className="btn btn-outline">
          Show
        </button>
      </form>
      {period.error && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {period.error} Showing the last 30 days instead.
        </p>
      )}
      <p className="text-sm text-ink-soft">
        {dayLabel(period.from)} to {dayLabel(period.to)}:{" "}
        <strong className="text-lg text-ink">{hoursOf(total?.totalMinutes ?? 0)} hours</strong>
        <span className="block text-muted">
          {hoursOf(total?.shiftMinutes ?? 0)} from shifts, {hoursOf(total?.extraMinutes ?? 0)} reported by you or the dispatcher
          {total && total.noShows > 0 ? `. ${total.noShows} ${total.noShows === 1 ? "shift" : "shifts"} marked as missed.` : "."}
        </span>
      </p>

      {attended.length > 0 && (
        <div>
          <p className="text-sm font-medium text-ink">Shifts you worked</p>
          <ul className="divide-y divide-line text-sm">
            {attended.map((s) => (
              <li key={s.id} className="py-2">
                {formatShiftDate(s.date)}, {formatShiftTime(s)} · {skillName(s.workType)} · {hoursOf(s.endMinute - s.startMinute)} h
              </li>
            ))}
          </ul>
        </div>
      )}
      {reported.length > 0 && (
        <div>
          <p className="text-sm font-medium text-ink">Hours reported (not checked by anyone)</p>
          <ul className="divide-y divide-line text-sm">
            {reported.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 py-2">
                <span>
                  {dayLabel(e.date)} · {hoursOf(e.minutes)} h{e.note ? ` · ${e.note}` : ""}
                  {e.reportedBy === "dispatcher" && <span className="text-muted"> (added by the dispatcher)</span>}
                </span>
                <RemoveHoursEntry hoursId={e.id} volunteerId={me.id} />
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-2 border-t border-line pt-3">
        <h3 className="text-sm font-semibold text-ink">Report hours</h3>
        <p className="text-sm text-muted">Worked outside a shift? Add it here. Time on shifts is counted when the dispatcher marks you as having shown up.</p>
        <LogHoursForm volunteerId={me.id} by="volunteer" today={today} />
      </div>
    </section>
  );
}
