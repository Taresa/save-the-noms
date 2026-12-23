import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { db, schema } from "@/db";
import { Avatar } from "@/components/avatar";
import { DeviceAlerts } from "@/components/device-alerts";
import { availabilityWarning, checkAvailability, formatMinuteOfDay, summarizeAvailability, type AvailabilityCheck } from "@/lib/availability";
import { DISPATCHER_EXTERNAL_ID } from "@/lib/onesignal";
import { addDays, hoursOf, volunteerStats, type VolunteerStats } from "@/lib/hours";
import { formatShiftDate, formatShiftTime, shiftHasStarted, shiftIsOver, shiftWindow, todayPacific } from "@/lib/shifts";
import { skillName } from "@/lib/volunteers";
import { AddHoursForm, AssignButton, AttendanceButtons, CreateShiftForm, DeleteShiftButton, RemoveHoursButton, UnassignButton } from "./forms";

export const metadata = { title: "Shifts · Save the Noms" };

type Shift = typeof schema.shifts.$inferSelect;
type ShiftAssignment = typeof schema.shiftAssignments.$inferSelect;

const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

const STATUS_STYLE: Record<ShiftAssignment["status"], { label: string; className: string }> = {
  invited: { label: "Waiting for an answer", className: "bg-amber-100 text-amber-800" },
  accepted: { label: "Accepted", className: "bg-leaf/40 text-ink" },
  declined: { label: "Declined", className: "bg-red-100 text-red-800" },
};

type Volunteer = typeof schema.volunteers.$inferSelect;

const tel = (phone: string) => `tel:${phone.replace(/\D/g, "")}`;

/** A volunteer's name that opens to their phone and email, so the dispatcher can reach them without leaving the schedule. */
function WithContact({ v, stats }: { v: Volunteer | undefined; stats?: VolunteerStats }) {
  if (!v) return <span className="font-medium text-ink">Unknown</span>;
  return (
    <details className="group relative inline-block align-top">
      <summary className="cursor-pointer list-none font-medium text-ink underline decoration-dotted underline-offset-2 [&::-webkit-details-marker]:hidden" title="Show phone and email">
        <span className="mr-1.5 inline-block align-middle">
          <Avatar avatar={v.avatar} name={v.name} size="sm" />
        </span>
        {v.name}
      </summary>
      {stats && (
        // Shown on hover or keyboard focus, and hidden once the contact details are open.
        <span role="tooltip" className="pointer-events-none absolute top-full left-0 z-10 mt-1 hidden w-64 rounded-md border border-line bg-surface p-2 text-xs font-normal text-ink-soft shadow-lg group-hover:block group-focus-within:block group-open:hidden">
          <span className="block">
            <strong className="text-ink">Last shift:</strong>{" "}
            {stats.last ? `${formatShiftDate(stats.last.date)}, ${hoursOf(stats.last.minutes)} h` : "none worked yet"}
          </span>
          <span className="block">
            <strong className="text-ink">Hours this month:</strong> {hoursOf(stats.monthMinutes)}
          </span>
          <span className="block">
            <strong className="text-ink">This year:</strong> {hoursOf(stats.yearMinutes)}
          </span>
          <span className="block">
            <strong className="text-ink">All time:</strong> {hoursOf(stats.allMinutes)}
          </span>
          <span className="mt-1 block text-muted">Shifts marked as showed up, plus self-reported hours.</span>
        </span>
      )}
      <span className="mt-1 block rounded-md border border-line bg-sunken px-2 py-1 text-sm font-normal text-ink-soft">
        <a href={tel(v.phone)} className="font-medium text-brand-strong underline">
          {v.phone}
        </a>
        <br />
        <a href={`mailto:${v.email}`} className="break-all text-brand-strong underline">
          {v.email}
        </a>
      </span>
    </details>
  );
}

function Chip({ className, children }: { className: string; children: React.ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${className}`}>{children}</span>;
}

const staffed = (rows: ShiftAssignment[]) => rows.filter((r) => r.status !== "declined").length;

async function ShiftsView({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await io();
  const [params, shifts, assignments, volunteers, allTimes, openHours, extras] = await Promise.all([
    searchParams,
    db.select().from(schema.shifts),
    db.select().from(schema.shiftAssignments),
    db.select().from(schema.volunteers),
    db.select().from(schema.volunteerAvailability),
    db.select().from(schema.openHours),
    db.select().from(schema.volunteerHours),
  ]);
  // eslint-disable-next-line react-hooks/purity -- request-time read after `await io()`
  const now = Date.now();
  const raw = Array.isArray(params.shift) ? params.shift[0] : params.shift;

  const upcoming = shifts
    .filter((s) => !shiftIsOver(s, now))
    .sort((a, b) => a.date.localeCompare(b.date) || a.startMinute - b.startMinute);
  const rowsOf = (shiftId: number) => assignments.filter((a) => a.shiftId === shiftId);
  const nameOf = (volunteerId: number) => volunteers.find((v) => v.id === volunteerId)?.name ?? "Unknown";
  const selected = upcoming.find((s) => s.id === Number(raw)) ?? upcoming[0];

  // Shifts that lost someone and still have an open spot: the dispatcher needs to pick again.
  const needsReplacement = upcoming.filter((s) => rowsOf(s.id).some((r) => r.status === "declined") && staffed(rowsOf(s.id)) < s.slots);

  const today = todayPacific(now);
  const statsOf = (volunteerId: number) => volunteerStats(volunteerId, shifts, assignments, extras, today);
  // Shifts that have started in the last 30 days and have someone who accepted: the dispatcher records who showed up.
  const recent = shifts
    .filter((s) => shiftHasStarted(s, now) && s.date >= addDays(today, -30) && rowsOf(s.id).some((r) => r.status === "accepted"))
    .sort((a, b) => b.date.localeCompare(a.date) || b.startMinute - a.startMinute);
  const unmarked = recent.reduce((n, s) => n + rowsOf(s.id).filter((r) => r.status === "accepted" && !r.attendance).length, 0);
  const hoursSorted = DAY_ORDER.flatMap((d) => openHours.filter((h) => h.weekday === d).sort((a, b) => a.startMinute - b.startMinute));

  return (
    <div className="space-y-6">
      {needsReplacement.length > 0 && (
        <section aria-label="Needs a replacement" className="rounded-xl border border-red-200 bg-red-50 p-4">
          <h2 className="font-semibold text-red-900">Pick someone else</h2>
          <ul className="mt-2 space-y-1 text-sm text-red-900">
            {needsReplacement.map((s) => {
              const declined = rowsOf(s.id).filter((r) => r.status === "declined").map((r) => nameOf(r.volunteerId));
              return (
                <li key={s.id}>
                  <Link href={`/dispatcher/shifts?shift=${s.id}`} scroll={false} className="font-medium underline">
                    {skillName(s.workType)}, {formatShiftDate(s.date)}, {formatShiftTime(s)}
                  </Link>{" "}
                  · {declined.join(", ")} declined
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]">
        <section aria-label="Upcoming shifts" className="space-y-2">
          <h2 className="text-lg font-semibold text-ink">Upcoming shifts</h2>
          {upcoming.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line-strong px-4 py-8 text-center text-sm text-muted">No shifts yet. Add one below.</p>
          ) : (
            <ul className="space-y-2">
              {upcoming.map((s) => {
                const rows = rowsOf(s.id);
                const picked = s.id === selected?.id;
                const count = staffed(rows);
                return (
                  <li key={s.id}>
                    <Link
                      href={`/dispatcher/shifts?shift=${s.id}`}
                      scroll={false}
                      className={`card block p-3 transition ${picked ? "border-brand bg-brand-soft" : "hover:border-line-strong"}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-ink">
                          {formatShiftDate(s.date)}, {formatShiftTime(s)}
                        </span>
                        <Chip className={count >= s.slots ? "bg-leaf/40 text-ink" : "bg-amber-100 text-amber-800"}>
                          {count} of {s.slots} {count >= s.slots ? "filled" : "picked"}
                        </Chip>
                      </div>
                      <p className="mt-1 text-sm text-muted">{skillName(s.workType)}</p>
                      {rows.length > 0 && (
                        <p className="mt-1 flex flex-wrap gap-1">
                          {rows.map((r) => (
                            <Chip key={r.id} className={STATUS_STYLE[r.status].className}>
                              {nameOf(r.volunteerId)}: {STATUS_STYLE[r.status].label.toLowerCase()}
                            </Chip>
                          ))}
                        </p>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {selected && <ShiftPanel shift={selected} rows={rowsOf(selected.id)} volunteers={volunteers} allTimes={allTimes} nameOf={nameOf} statsOf={statsOf} />}
      </div>

      {recent.length > 0 && (
        <section aria-label="Did they show up?" className="card space-y-3 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-semibold text-ink">Did they show up?</h2>
            <Link href="/dispatcher/hours" className="text-sm font-medium text-brand-strong underline">
              Volunteer hours report
            </Link>
          </div>
          <p className="text-sm text-muted">
            Mark each volunteer who accepted a shift. Hours count only for people marked as showing up.
            {unmarked > 0 ? ` ${unmarked} not marked yet.` : " Everyone is marked."}
          </p>
          <ul className="divide-y divide-line">
            {recent.map((s) => (
              <li key={s.id} className="space-y-2 py-3">
                <p className="text-sm">
                  <span className="font-medium text-ink">
                    {formatShiftDate(s.date)}, {formatShiftTime(s)}
                  </span>{" "}
                  · {skillName(s.workType)}
                  {!shiftIsOver(s, now) && <span className="ml-2 text-muted">(in progress)</span>}
                </p>
                <ul className="space-y-2">
                  {rowsOf(s.id)
                    .filter((r) => r.status === "accepted")
                    .map((r) => (
                      <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <WithContact v={volunteers.find((x) => x.id === r.volunteerId)} stats={statsOf(r.volunteerId)} />
                        <AttendanceButtons assignmentId={r.id} attendance={r.attendance} name={nameOf(r.volunteerId)} />
                      </li>
                    ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card space-y-3 p-4">
          <h2 className="font-semibold text-ink">Add a shift</h2>
          <p className="text-sm text-muted">A shift has to be inside Feed Spokane&apos;s open hours. Tell volunteers what kind of work it is and what to do.</p>
          <CreateShiftForm today={today} />
        </section>

        <section className="card space-y-3 p-4">
          <h2 className="font-semibold text-ink">Feed Spokane open hours</h2>
          <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            These are placeholder hours. Change them to Feed Spokane&apos;s real hours before relying on them.
          </p>
          {hoursSorted.length === 0 ? (
            <p className="text-sm text-ink-soft">No open hours yet, so no shifts can be added.</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {hoursSorted.map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-3 py-2">
                  <span>
                    <span className="font-medium text-ink">{schema.WEEKDAYS[h.weekday]}</span> {formatMinuteOfDay(h.startMinute)} to {formatMinuteOfDay(h.endMinute)}
                  </span>
                  <RemoveHoursButton hoursId={h.id} label={`${schema.WEEKDAYS[h.weekday]} hours`} />
                </li>
              ))}
            </ul>
          )}
          <AddHoursForm />
        </section>
      </div>
    </div>
  );
}

const GROUPS: { kind: "ok" | "partial" | "other"; title: string; note: string }[] = [
  { kind: "ok", title: "Marked available for this shift", note: "Their weekly times cover the whole shift." },
  { kind: "partial", title: "Available for part of it", note: "Their times cover only some of the shift." },
  { kind: "other", title: "Not marked available", note: "You can still pick them if they said yes by phone." },
];

function groupOf(check: AvailabilityCheck): "ok" | "partial" | "other" {
  return check.kind === "ok" ? "ok" : check.kind === "partial" ? "partial" : "other";
}

function ShiftPanel({
  shift,
  rows,
  volunteers,
  allTimes,
  nameOf,
  statsOf,
}: {
  shift: Shift;
  rows: ShiftAssignment[];
  volunteers: (typeof schema.volunteers.$inferSelect)[];
  allTimes: (typeof schema.volunteerAvailability.$inferSelect)[];
  nameOf: (id: number) => string;
  statsOf: (id: number) => VolunteerStats;
}) {
  const window = shiftWindow(shift);
  // Someone who declined can be asked again, so only people currently on the shift are left out of the list.
  const onShift = new Set(rows.filter((r) => r.status !== "declined").map((r) => r.volunteerId));
  const candidates = volunteers
    .filter((v) => v.active && !onShift.has(v.id))
    .map((v) => {
      const times = allTimes.filter((w) => w.volunteerId === v.id);
      const check = window ? checkAvailability(window, { active: v.active, unavailable: v.unavailable, windows: times }) : ({ kind: "no-times" } as const);
      return { v, times, check, matches: v.skills.includes(shift.workType) };
    })
    // People with the right skill first, then leads, then by name.
    .sort((a, b) => Number(b.matches) - Number(a.matches) || Number(b.v.isLead) - Number(a.v.isLead) || a.v.name.localeCompare(b.v.name));
  const full = staffed(rows) >= shift.slots;

  return (
    <aside className="card h-fit space-y-5 p-4 lg:sticky lg:top-4">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold text-ink">{skillName(shift.workType)}</h2>
        <p className="text-sm text-ink-soft">
          {formatShiftDate(shift.date)}, {formatShiftTime(shift)} · {shift.slots} {shift.slots === 1 ? "person" : "people"} needed
        </p>
        <p className="text-sm text-muted">{shift.instructions ?? "No instructions added."}</p>
      </div>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-ink">On this shift</h3>
        {rows.length === 0 ? (
          <p className="text-sm text-muted">Nobody picked yet.</p>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="flex flex-wrap items-center gap-2">
                  <WithContact v={volunteers.find((x) => x.id === r.volunteerId)} stats={statsOf(r.volunteerId)} />
                  <Chip className={STATUS_STYLE[r.status].className}>{STATUS_STYLE[r.status].label}</Chip>
                </span>
                <UnassignButton assignmentId={r.id} name={nameOf(r.volunteerId)} />
              </li>
            ))}
          </ul>
        )}
        {rows.some((r) => r.status === "declined") && !full && <p className="text-sm text-red-800">Someone declined. Pick another volunteer below.</p>}
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-ink">Who can do it</h3>
        {full && <p className="rounded-md border border-line bg-sunken px-3 py-2 text-sm text-ink-soft">This shift has all the people it needs. Remove someone or add a shift if you need more.</p>}
        {GROUPS.map((g) => {
          const list = candidates.filter((c) => groupOf(c.check) === g.kind);
          if (list.length === 0) return null;
          return (
            <div key={g.kind} className="space-y-1">
              <p className="text-sm font-medium text-ink">
                {g.title} ({list.length})
              </p>
              <p className="text-xs text-muted">{g.note}</p>
              <ul className="divide-y divide-line">
                {list.map(({ v, times, check, matches }) => {
                  const warning = g.kind === "ok" ? null : availabilityWarning(v.name, check, "shift");
                  return (
                    <li key={v.id} className="flex items-start justify-between gap-3 py-2">
                      <div className="min-w-0 space-y-0.5 text-sm">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <WithContact v={v} stats={statsOf(v.id)} />
                          {v.isLead && <Chip className="bg-brand-soft text-brand-strong">Lead</Chip>}
                          {matches ? <Chip className="bg-leaf/40 text-ink">Does {skillName(shift.workType).toLowerCase()}</Chip> : <Chip className="bg-sunken text-ink-soft">Doesn&apos;t list this work</Chip>}
                        </div>
                        <p className="text-muted">{summarizeAvailability(times)}</p>
                        {warning && <p className="text-amber-800">{warning}</p>}
                      </div>
                      {!full && <AssignButton shiftId={shift.id} volunteerId={v.id} name={v.name} />}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
        {candidates.length === 0 && <p className="text-sm text-muted">No other active volunteers to pick from.</p>}
      </section>

      <section>
        <DeleteShiftButton shiftId={shift.id} />
      </section>
    </aside>
  );
}

export default function ShiftsPage({ searchParams }: PageProps<"/dispatcher/shifts">) {
  return (
    <>
      <div className="hero mb-6 space-y-2 [--hero:var(--color-sun)]">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">Shifts</h1>
            <p className="text-sm text-muted">Set what needs staffing during Feed Spokane&apos;s open hours, then pick volunteers. They get an alert and answer yes or no.</p>
          </div>
          <span className="flex gap-4 text-sm font-medium">
            <Link href="/dispatcher/hours" className="text-brand-strong underline">
              Hours
            </Link>
            <Link href="/dispatcher/volunteers" className="text-brand-strong underline">
              Volunteers
            </Link>
            <Link href="/dispatcher" className="text-brand-strong underline">
              Back to dispatch
            </Link>
          </span>
        </div>
        <DeviceAlerts
          externalId={DISPATCHER_EXTERNAL_ID}
          on="This device gets an alert when a volunteer declines a shift."
          off="To get an alert when a volunteer declines a shift, tap the bell."
        />
      </div>
      <Suspense fallback={<p className="text-sm text-muted">Loading shifts…</p>}>
        <ShiftsView searchParams={searchParams} />
      </Suspense>
    </>
  );
}
