import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { summarizeAvailability } from "@/lib/availability";
import { skillName } from "@/lib/volunteers";
import { Avatar } from "@/components/avatar";
import { ActiveToggle, AddTimes, AvailabilityToggle, AvatarPicker, DetailsForm } from "../../volunteer/forms";
import { TimesList } from "../../volunteer/sections";
import { EnableDriving, LeadToggle, QualificationToggle, RemindButton } from "./forms";

export const metadata = { title: "Volunteers · Save the Noms" };

type Volunteer = typeof schema.volunteers.$inferSelect;

const tel = (phone: string) => `tel:${phone.replace(/\D/g, "")}`;

function Chip({ className, children }: { className: string; children: React.ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${className}`}>{children}</span>;
}

function StatusChips({ v, isDriver, noTimes }: { v: Volunteer; isDriver: boolean; noTimes?: boolean }) {
  return (
    <>
      {!v.active && <Chip className="bg-sunken text-ink-soft">Inactive</Chip>}
      {v.active && v.unavailable && <Chip className="bg-amber-100 text-amber-800">Not available</Chip>}
      {v.active && noTimes && <Chip className="bg-amber-100 text-amber-800">No times listed</Chip>}
      {v.isLead && <Chip className="bg-brand-soft text-brand-strong">Lead</Chip>}
      {isDriver && <Chip className="bg-sky-100 text-sky-800">Driver</Chip>}
    </>
  );
}

async function VolunteersView({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await io();
  const [params, volunteers, allTimes, drivers, assignments] = await Promise.all([
    searchParams,
    db.select().from(schema.volunteers),
    db.select().from(schema.volunteerAvailability),
    db.select().from(schema.drivers),
    db.select().from(schema.assignments),
  ]);
  const raw = Array.isArray(params.volunteer) ? params.volunteer[0] : params.volunteer;
  const sorted = [...volunteers].sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));
  const selected = sorted.find((v) => v.id === Number(raw)) ?? sorted[0];
  const driverOf = (volunteerId: number) => drivers.find((d) => d.volunteerId === volunteerId);

  // Pickups a driver still has to do, so deactivating someone doesn't quietly strand a load.
  const driver = selected ? driverOf(selected.id) : undefined;
  const mine = driver ? assignments.filter((a) => a.driverId === driver.id).map((a) => a.donationId) : [];
  const open = mine.length ? await db.select().from(schema.donations).where(inArray(schema.donations.id, mine)) : [];
  const openPickups = open.filter((d) => d.status === "claimed" || d.status === "picked_up").length;

  const active = volunteers.filter((v) => v.active);
  const stats = [
    { label: "Active volunteers", value: active.length, tone: "[--tile:var(--color-leaf)]" },
    { label: "Leads", value: active.filter((v) => v.isLead).length, tone: "[--tile:var(--color-grape)]" },
    { label: "Drivers", value: active.filter((v) => driverOf(v.id)).length, tone: "[--tile:var(--color-sky)]" },
    { label: "Marked not available", value: active.filter((v) => v.unavailable).length, tone: "[--tile:var(--color-sun)]" },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className={`tile p-4 ${s.tone}`}>
            <p className="text-sm text-muted">{s.label}</p>
            <p className="text-2xl font-semibold text-ink">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]">
        <section aria-label="Volunteers">
          <ul className="space-y-2">
            {sorted.map((v) => {
              const times = allTimes.filter((w) => w.volunteerId === v.id);
              const picked = v.id === selected?.id;
              return (
                <li key={v.id}>
                  <Link
                    href={`/dispatcher/volunteers?volunteer=${v.id}`}
                    scroll={false}
                    className={`card block p-3 transition ${picked ? "border-brand bg-brand-soft" : "hover:border-line-strong"} ${v.active ? "" : "opacity-70"}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-2 font-medium text-ink">
                        <Avatar avatar={v.avatar} name={v.name} />
                        {v.name}
                      </span>
                      <span className="flex flex-wrap gap-1">
                        <StatusChips v={v} isDriver={!!driverOf(v.id)} noTimes={times.length === 0} />
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-muted">{v.skills.length ? v.skills.map(skillName).join(" · ") : "No skills listed"}</p>
                    <p className="text-sm text-muted">{summarizeAvailability(times)}</p>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        {selected && (
          <aside className="card h-fit space-y-5 p-4 lg:sticky lg:top-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-lg font-semibold text-ink">
                  <Avatar avatar={selected.avatar} name={selected.name} size="lg" />
                  {selected.name}
                </h2>
                <span className="flex flex-wrap gap-1">
                  <StatusChips v={selected} isDriver={!!driver} noTimes={allTimes.every((w) => w.volunteerId !== selected.id)} />
                </span>
              </div>
              <p className="text-sm text-ink-soft">
                <a href={tel(selected.phone)} className="font-medium text-brand-strong underline">
                  {selected.phone}
                </a>{" "}
                · {selected.email}
              </p>
              <p className="text-xs text-muted">
                {selected.foodSafetyAcceptedAt
                  ? `Accepted the food safety rules on ${selected.foodSafetyAcceptedAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Los_Angeles" })}.`
                  : "Has not accepted the food safety rules (signed up before the checkbox existed)."}
              </p>
              <p className="text-xs text-muted">Changes made here are marked as made by the dispatcher, and the volunteer sees that on their page.</p>
            </div>

            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-ink">Status</h3>
              {selected.active ? (
                <>
                  <AvailabilityToggle volunteerId={selected.id} unavailable={selected.unavailable} by="dispatcher" />
                  <ActiveToggle volunteerId={selected.id} active by="dispatcher" />
                  {driver && openPickups > 0 && (
                    <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                      {selected.name} has {openPickups} {openPickups === 1 ? "pickup" : "pickups"} in progress. Deactivating doesn&apos;t move them, so check them on the board.
                    </p>
                  )}
                </>
              ) : (
                <>
                  <p className="text-sm text-ink-soft">Deactivated, so they don&apos;t show up when you choose someone. Their history is kept.</p>
                  <ActiveToggle volunteerId={selected.id} active={false} by="dispatcher" />
                </>
              )}
            </section>

            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-ink">Lead</h3>
              <p className="text-sm text-muted">A lead can train new volunteers on how to process food. Only you can set this.</p>
              <LeadToggle volunteerId={selected.id} isLead={selected.isLead} />
            </section>

            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-ink">Driving</h3>
              {driver ? (
                <>
                  <QualificationToggle volunteerId={selected.id} field="foodHandlerCard" value={driver.foodHandlerCard} label="Food handler card" />
                  <QualificationToggle volunteerId={selected.id} field="boxTruckQualified" value={driver.boxTruckQualified} label="Box truck qualified" />
                  {!driver.foodHandlerCard && <p className="text-sm text-muted">Without a food handler card they can&apos;t be assigned pickups.</p>}
                </>
              ) : (
                <>
                  <p className="text-sm text-muted">{selected.skills.includes("driving") ? "Says they can drive. Add them as a driver to assign pickups." : "Not a driver."}</p>
                  <EnableDriving volunteerId={selected.id} />
                </>
              )}
            </section>

            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-ink">When they can help</h3>
              {selected.active && allTimes.every((w) => w.volunteerId !== selected.id) && (
                <div className="space-y-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                  <p>{selected.name} hasn&apos;t listed any times, so you can&apos;t tell when they&apos;re free. You can add times for them below, or remind them to.</p>
                  <RemindButton volunteerId={selected.id} />
                </div>
              )}
              <TimesList volunteer={selected} times={allTimes.filter((w) => w.volunteerId === selected.id)} by="dispatcher" />
              <AddTimes volunteerId={selected.id} by="dispatcher" />
            </section>

            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-ink">Picture</h3>
              <AvatarPicker key={selected.id} volunteerId={selected.id} name={selected.name} current={selected.avatar} by="dispatcher" />
            </section>

            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-ink">Details and skills</h3>
              <DetailsForm
                volunteerId={selected.id}
                by="dispatcher"
                initial={{ name: selected.name, phone: selected.phone, email: selected.email, skills: selected.skills }}
                submitLabel="Save details"
              />
            </section>
          </aside>
        )}
      </div>
    </div>
  );
}

export default function VolunteersPage({ searchParams }: PageProps<"/dispatcher/volunteers">) {
  return (
    <>
      <div className="hero mb-6 flex flex-wrap items-end justify-between gap-3 [--hero:var(--color-leaf)]">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Volunteers</h1>
          <p className="text-sm text-muted">Who is signed up, what they can do, and when they can help. You can change anything here if a volunteer reaches out.</p>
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
      <Suspense fallback={<p className="text-sm text-muted">Loading volunteers…</p>}>
        <VolunteersView searchParams={searchParams} />
      </Suspense>
    </>
  );
}
