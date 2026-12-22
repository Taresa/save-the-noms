import { schema } from "@/db";
import { formatMinuteOfDay } from "@/lib/availability";
import { RemoveTime, type By } from "./forms";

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
