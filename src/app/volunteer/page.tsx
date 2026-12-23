import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { db, schema } from "@/db";
import { IdentityPicker } from "@/components/identity-picker";
import { Avatar } from "@/components/avatar";
import { AddTimes, ActiveToggle, AvailabilityToggle, AvatarPicker, DetailsForm } from "./forms";
import { DeviceAlerts } from "@/components/device-alerts";
import { volunteerExternalId } from "@/lib/onesignal";
import { MyHours } from "./hours-section";
import { DispatcherEditNote, MyShifts, TimesList } from "./sections";

export const metadata = { title: "Volunteer · Save the Noms" };

async function VolunteerView({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await io();
  const [params, volunteers, allTimes, shifts, shiftRows, extras] = await Promise.all([
    searchParams,
    db.select().from(schema.volunteers),
    db.select().from(schema.volunteerAvailability),
    db.select().from(schema.shifts),
    db.select().from(schema.shiftAssignments),
    db.select().from(schema.volunteerHours),
  ]);
  const raw = Array.isArray(params.volunteer) ? params.volunteer[0] : params.volunteer;
  // Active volunteers first, then people who deactivated, so they can still find their way back.
  const people = [...volunteers].sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));
  const me = people.find((v) => v.id === Number(raw)) ?? people[0];

  if (!me) {
    return (
      <p className="rounded-xl border border-dashed border-line-strong px-4 py-8 text-center text-sm text-muted">
        No volunteers yet. <Link href="/volunteer/signup" className="font-medium text-brand-strong underline">Sign up</Link> to be the first.
      </p>
    );
  }

  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  // eslint-disable-next-line react-hooks/purity -- request-time read after `await io()`
  const now = Date.now();
  const times = allTimes.filter((w) => w.volunteerId === me.id);

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="hero space-y-3 [--hero:var(--color-leaf)]">
        <div className="flex items-center gap-3">
          <Avatar avatar={me.avatar} name={me.name} size="xl" />
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Your volunteer page</h1>
        </div>
        <IdentityPicker
          label="You are"
          basePath="/volunteer"
          param="volunteer"
          current={me.id}
          options={people.map((v) => ({ id: v.id, name: v.active ? v.name : `${v.name} (inactive)` }))}
        />
        <Link href="/volunteer/signup" className="block text-sm font-medium text-brand-strong underline">
          New here? Sign up to volunteer
        </Link>
        {me.isLead && (
          <p className="rounded-md border border-brand-line bg-brand-soft px-3 py-2 text-sm text-brand-strong">
            <strong>You&apos;re a volunteer lead.</strong> The dispatcher knows you can train new volunteers on how to process food.
          </p>
        )}
        <DispatcherEditNote volunteer={me} />
        {me.active && (
          <DeviceAlerts
            externalId={volunteerExternalId(me.name)}
            on={`This device gets an alert when the dispatcher picks ${me.name} for a shift.`}
            off={`To get an alert when the dispatcher picks ${me.name} for a shift, tap the bell.`}
          />
        )}
        <Link href="/volunteer/food-safety" className="block text-sm font-medium text-brand-strong underline">
          Food safety rules
        </Link>
      </div>

      {!me.active ? (
        <section className="card space-y-3 p-4">
          <h2 className="font-semibold text-ink">You&apos;re not an active volunteer</h2>
          <p className="text-sm text-ink-soft">The dispatcher won&apos;t ask you to help. Your details and times are kept, so you can come back any time.</p>
          <ActiveToggle volunteerId={me.id} active={me.active} by="volunteer" />
        </section>
      ) : (
        <>
          {times.length === 0 && (
            <section role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <h2 className="font-semibold">Add when you&apos;re available</h2>
              <p className="mt-1">You haven&apos;t listed any days or hours yet. The dispatcher can&apos;t plan shifts or pickups around you until you do. Use &ldquo;Add times&rdquo; below.</p>
            </section>
          )}

          <MyShifts volunteerId={me.id} shifts={shifts} rows={shiftRows.filter((r) => r.volunteerId === me.id)} />

          <MyHours me={me} shifts={shifts} rows={shiftRows} extras={extras} from={one(params.from)} to={one(params.to)} nowMs={now} />

          <section className="card space-y-3 p-4">
            <h2 className="font-semibold text-ink">Right now</h2>
            {me.unavailable ? (
              <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                You&apos;re marked <strong>not available</strong>. The dispatcher will see that before asking you to help. Your weekly times below are kept.
              </p>
            ) : (
              <p className="text-sm text-ink-soft">You&apos;re marked available at the times below.</p>
            )}
            <AvailabilityToggle volunteerId={me.id} unavailable={me.unavailable} by="volunteer" />
          </section>

          <section className="card space-y-3 p-4">
            <h2 className="font-semibold text-ink">When you can help</h2>
            <p className="text-sm text-muted">Every week, in Pacific time. The dispatcher sees this when choosing who to send.</p>
            <TimesList volunteer={me} times={times} by="volunteer" />
          </section>

          <section className="card space-y-3 p-4">
            <h2 className="font-semibold text-ink">Add times</h2>
            <AddTimes volunteerId={me.id} by="volunteer" />
          </section>

          <section className="card space-y-3 p-4">
            <h2 className="font-semibold text-ink">Your picture</h2>
            <p className="text-sm text-muted">The dispatcher sees it next to your name. Pick one, or keep your initials.</p>
            <AvatarPicker volunteerId={me.id} name={me.name} current={me.avatar} by="volunteer" />
          </section>

          <section className="card space-y-3 p-4">
            <h2 className="font-semibold text-ink">About you</h2>
            <DetailsForm volunteerId={me.id} by="volunteer" initial={{ name: me.name, phone: me.phone, email: me.email, skills: me.skills }} submitLabel="Save my details" />
          </section>

          <section className="card space-y-3 p-4">
            <h2 className="font-semibold text-ink">Need to step away?</h2>
            <p className="text-sm text-muted">Deactivating takes you off the dispatcher&apos;s lists. Nothing is deleted, and you can reactivate any time.</p>
            <ActiveToggle volunteerId={me.id} active={me.active} by="volunteer" />
          </section>
        </>
      )}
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
