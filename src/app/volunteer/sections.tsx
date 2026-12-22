import Link from "next/link";
import { schema } from "@/db";
import { formatMinuteOfDay } from "@/lib/availability";
import { formatShiftDate, formatShiftTime, shiftIsOver } from "@/lib/shifts";
import { skillName } from "@/lib/volunteers";
import { RemoveTime, type By } from "./forms";
import { RespondButtons } from "./shift-forms";

// Monday first, to match the form.
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

type Volunteer = typeof schema.volunteers.$inferSelect;
type Time = typeof schema.volunteerAvailability.$inferSelect;

/** The weekly times, one per line with a Remove button. Shared by the volunteer's page and the dispatcher's. */
export function TimesList({ volunteer, times, by }: { volunteer: Volunteer; times: Time[]; by: By }) {
  if (times.length === 0) return <p className="text-sm text-ink-soft">No times added yet.</p>;
  return (
    <ul className="divide-y divide-line text-sm">
      {DAY_ORDER.flatMap((d) =>
        times
          .filter((w) => w.weekday === d)
          .sort((a, b) => a.startMinute - b.startMinute)
          .map((w) => {
            const label = `${schema.WEEKDAYS[d]} ${formatMinuteOfDay(w.startMinute)} to ${formatMinuteOfDay(w.endMinute)}`;
            return (
              <li key={w.id} className="flex items-center justify-between gap-3 py-2">
                <span>
                  <span className="font-medium text-ink">{schema.WEEKDAYS[d]}</span> {formatMinuteOfDay(w.startMinute)} to {formatMinuteOfDay(w.endMinute)}
                </span>
                <RemoveTime volunteerId={volunteer.id} windowId={w.id} label={label} by={by} />
              </li>
            );
          }),
      )}
    </ul>
  );
}

/** Tells a volunteer when the dispatcher last changed their record, so an edit after a phone call isn't a surprise. */
export function DispatcherEditNote({ volunteer }: { volunteer: Volunteer }) {
  if (volunteer.lastEditedBy !== "dispatcher" || !volunteer.lastEditedAt) return null;
  const when = volunteer.lastEditedAt.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles" });
  return <p className="text-sm text-muted">The dispatcher last changed your details or times on {when} (Pacific).</p>;
}

type Shift = typeof schema.shifts.$inferSelect;
type ShiftRow = typeof schema.shiftAssignments.$inferSelect;

/**
 * The shifts the dispatcher picked this volunteer for. Questions ("Can you do this?") come first, then what they
 * agreed to. Shifts that are over, and ones they declined, aren't shown.
 */
export function MyShifts({ volunteerId, shifts, rows }: { volunteerId: number; shifts: Shift[]; rows: ShiftRow[] }) {
  // eslint-disable-next-line react-hooks/purity -- request-time read after `await io()` in the page
  const now = Date.now();
  const mine = rows
    .filter((r) => r.status !== "declined")
    .flatMap((r) => {
      const shift = shifts.find((s) => s.id === r.shiftId);
      return shift && !shiftIsOver(shift, now) ? [{ row: r, shift }] : [];
    })
    .sort((a, b) => a.shift.date.localeCompare(b.shift.date) || a.shift.startMinute - b.shift.startMinute);
  const waiting = mine.filter((m) => m.row.status === "invited");
  const accepted = mine.filter((m) => m.row.status === "accepted");

  const card = ({ row, shift }: { row: ShiftRow; shift: Shift }) => (
    <li key={row.id} className="space-y-2 py-3">
      <p className="font-medium text-ink">
        {formatShiftDate(shift.date)}, {formatShiftTime(shift)}
      </p>
      <p className="text-sm text-ink-soft">
        <strong>{skillName(shift.workType)}</strong>
        {shift.instructions ? `: ${shift.instructions}` : ""}
      </p>
      <RespondButtons assignmentId={row.id} volunteerId={volunteerId} status={row.status as "invited" | "accepted"} />
    </li>
  );

  return (
    <section className="card space-y-3 p-4">
      <h2 className="font-semibold text-ink">Your shifts</h2>
      {mine.length === 0 && <p className="text-sm text-ink-soft">Nothing yet. When the dispatcher picks you for a shift, it shows up here.</p>}
      {waiting.length > 0 && (
        <div>
          <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            The dispatcher picked you for {waiting.length === 1 ? "a shift" : `${waiting.length} shifts`}. Can you do {waiting.length === 1 ? "it" : "them"}?
          </p>
          <ul className="divide-y divide-line">{waiting.map(card)}</ul>
        </div>
      )}
      {accepted.length > 0 && (
        <div>
          <p className="text-sm font-medium text-ink">You said yes to</p>
          <ul className="divide-y divide-line">{accepted.map(card)}</ul>
        </div>
      )}
      <p className="text-sm text-muted">
        Before your first shift, read the{" "}
        <Link href="/volunteer/food-safety" className="font-medium text-brand-strong underline">
          food safety rules
        </Link>
        .
      </p>
    </section>
  );
}
