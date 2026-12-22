import { Suspense } from "react";
import { io } from "next/cache";
import { db, schema } from "@/db";
import { IdentityPicker } from "@/components/identity-picker";
import { formatMinuteOfDay } from "@/lib/availability";
import { AddTimes, AvailabilityToggle, RemoveTime } from "./forms";

export const metadata = { title: "Volunteer · Save the Noms" };

// Monday first, to match the form.
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

async function VolunteerView({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await io();
  const [params, volunteers, allTimes] = await Promise.all([
    searchParams,
    db.select().from(schema.volunteers),
    db.select().from(schema.volunteerAvailability),
  ]);
  const raw = Array.isArray(params.volunteer) ? params.volunteer[0] : params.volunteer;
  const people = volunteers.filter((v) => v.active).sort((a, b) => a.name.localeCompare(b.name));
  const me = people.find((v) => v.id === Number(raw)) ?? people[0];

  if (!me) {
    return <p className="rounded-xl border border-dashed border-line-strong px-4 py-8 text-center text-sm text-muted">No volunteers yet.</p>;
  }

  const times = allTimes.filter((w) => w.volunteerId === me.id);

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="hero space-y-3 [--hero:var(--color-leaf)]">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Your volunteer times</h1>
        <IdentityPicker label="You are" basePath="/volunteer" param="volunteer" current={me.id} options={people.map((v) => ({ id: v.id, name: v.name }))} />
      </div>

      <section className="card space-y-3 p-4">
        <h2 className="font-semibold text-ink">Right now</h2>
        {me.unavailable ? (
          <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            You&apos;re marked <strong>not available</strong>. The dispatcher will see that before asking you to help. Your weekly times below are kept.
          </p>
        ) : (
          <p className="text-sm text-ink-soft">You&apos;re marked available at the times below.</p>
        )}
        <AvailabilityToggle volunteerId={me.id} unavailable={me.unavailable} />
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="font-semibold text-ink">When you can help</h2>
        <p className="text-sm text-muted">Every week, in Pacific time. The dispatcher sees this when choosing who to send.</p>
        {times.length === 0 ? (
          <p className="text-sm text-ink-soft">You haven&apos;t added any times yet.</p>
        ) : (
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
                      <RemoveTime volunteerId={me.id} windowId={w.id} label={label} />
                    </li>
                  );
                }),
            )}
          </ul>
        )}
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="font-semibold text-ink">Add times</h2>
        <AddTimes volunteerId={me.id} />
      </section>
    </div>
  );
}

export default function VolunteerPage({ searchParams }: PageProps<"/volunteer">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <VolunteerView searchParams={searchParams} />
    </Suspense>
  );
}
