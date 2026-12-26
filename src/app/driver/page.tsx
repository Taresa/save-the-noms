import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { Avatar } from "@/components/avatar";
import { DeviceAlerts } from "@/components/device-alerts";
import { IdentityPicker } from "@/components/identity-picker";
import { STORAGE_LABEL, formatDuration, formatLbs, formatTime, urgency } from "@/lib/format";
import { START_DELAYS_MIN, startTime } from "@/lib/driver-calls";
import { volunteerExternalId } from "@/lib/onesignal";
import { loadBoard, type DonationView } from "@/lib/queries";
import { deliveryMiles } from "@/lib/reports";
import { AdvanceButton } from "../dispatcher/controls";
import { HelpForm } from "./help-form";
import { MilesForm } from "./miles-form";

export const metadata = { title: "Driver · Save the Noms" };

const tel = (phone: string) => `tel:${phone.replace(/\D/g, "")}`;

function Call({ name, phone, role }: { name: string; phone: string; role?: string | null }) {
  return (
    <a href={tel(phone)} className="flex items-center justify-between rounded-lg border border-line-strong px-3 py-2.5 text-sm active:bg-sunken">
      <span className="text-ink-soft">
        {name}
        {role ? <span className="text-muted">, {role}</span> : null}
      </span>
      <span className="font-medium text-brand-strong">Call {phone}</span>
    </a>
  );
}

function Pickup({ d, now }: { d: DonationView; now: number }) {
  const provider = d.assignment?.provider ?? null;
  const left = d.safeBy.getTime() - now;
  const u = urgency(d.safeBy, now);
  const tone = u === "overdue" || u === "critical" ? "text-red-700" : u === "soon" ? "text-amber-800" : "text-muted";
  const pickedUp = d.status === "picked_up";

  return (
    <li className="card space-y-3 border-t-4 border-t-sky p-4">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-muted">{pickedUp ? "Deliver next" : "Pick up"}</p>
        <h2 className="text-lg font-semibold tracking-tight text-ink">{pickedUp ? (provider?.name ?? "Destination not set yet") : d.donor.name}</h2>
        <p className="text-sm text-muted">
          {pickedUp ? (provider ? provider.area : "Check with the dispatcher") : d.donor.area} · {formatLbs(d.totalLbs)} · {STORAGE_LABEL[d.storage]}
        </p>
        {pickedUp && (
          <p className="text-sm text-ink-soft">
            From {d.donor.name} · {d.donor.area}
          </p>
        )}
        <p className={`mt-1 text-sm font-medium ${tone}`}>{left <= 0 ? "Past its safe-by time" : `Food is safe for ${formatDuration(left)}`}</p>
      </div>

      <ul className="space-y-1 text-sm text-ink-soft">
        {d.items.map((i) => (
          <li key={i.id}>
            {i.quantity} {i.unit} · {i.description}
          </li>
        ))}
      </ul>

      {!pickedUp && (
        <p className="text-sm text-muted">
          Pickup window: {formatTime(d.pickupStart)} to {formatTime(d.pickupEnd)}
          {d.assignment?.vehicle ? ` · take ${d.assignment.vehicle.name}` : ""}
        </p>
      )}

      <div className="space-y-2">
        {pickedUp && provider ? (
          <Call name={provider.contactName} role={provider.contactRole} phone={provider.contactPhone} />
        ) : (
          <Call name={d.donor.contactName} phone={d.donor.contactPhone} />
        )}
      </div>

      {d.status === "claimed" && <AdvanceButton donationId={d.id} to="picked_up" label="I picked it up" />}
      {pickedUp && <AdvanceButton donationId={d.id} to="delivered" label="I delivered it" />}
    </li>
  );
}

const DELAY_LABEL: Record<number, string> = { 0: "Right away", 30: "In 30 minutes", 60: "In 1 hour", 120: "In 2 hours" };

/** A load that needs a driver, which the dispatcher asked this driver about. */
function HelpNeeded({ d, call, now }: { d: DonationView; call: DonationView["calls"][number]; now: number }) {
  // Before the window opens every choice means "when it opens", so only one is offered.
  const seen = new Set<number>();
  const options = START_DELAYS_MIN.flatMap((delay) => {
    const at = startTime(delay, d.pickupStart.getTime(), now);
    if (at > d.pickupEnd.getTime() || seen.has(at)) return [];
    seen.add(at);
    return [{ delay, label: at === d.pickupStart.getTime() && at > now ? "When the window opens" : DELAY_LABEL[delay] }];
  });
  return (
    <li className="card space-y-3 border-t-4 border-t-tangerine p-4">
      <div>
        <h3 className="font-semibold text-ink">{d.donor.name}</h3>
        <p className="text-sm text-muted">
          {d.donor.area} · {formatLbs(d.totalLbs)} · {STORAGE_LABEL[d.storage]}
        </p>
        <p className="text-sm text-muted">
          Pickup window: {formatTime(d.pickupStart)} to {formatTime(d.pickupEnd)}
        </p>
      </div>
      {call.status === "coming" && call.startAt && (
        <p role="status" className="text-sm font-medium text-brand-strong">
          You said you can start around {formatTime(call.startAt)}. The dispatcher chooses who goes.
        </p>
      )}
      {call.status === "cant" && (
        <p role="status" className="text-sm text-muted">
          You said you can&apos;t. You can still change your mind.
        </p>
      )}
      <HelpForm callId={call.id} options={options} />
    </li>
  );
}

async function DriverView({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await io();
  const [params, board] = await Promise.all([searchParams, loadBoard()]);
  const raw = Array.isArray(params.driver) ? params.driver[0] : params.driver;
  const driver = board.drivers.find((d) => d.id === Number(raw)) ?? board.drivers[0];
  // eslint-disable-next-line react-hooks/purity -- request-time read after `await io()`
  const now = Date.now();

  const helpWanted = board.donations
    .filter((d) => d.status === "posted" && now <= d.pickupEnd.getTime())
    .flatMap((d) => d.calls.filter((c) => c.driverId === driver.id).map((call) => ({ d, call })))
    .sort((a, b) => a.d.safeBy.getTime() - b.d.safeBy.getTime());
  const mine = board.donations.filter((d) => d.assignment?.driver?.id === driver.id);
  const active = mine.filter((d) => d.status === "claimed" || d.status === "picked_up").sort((a, b) => a.safeBy.getTime() - b.safeBy.getTime());
  const done = mine.filter((d) => d.status === "delivered").sort((a, b) => b.deliveredAt!.getTime() - a.deliveredAt!.getTime());
  const deliveredLbs = done.reduce((s, d) => s + d.totalLbs, 0);

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="hero space-y-3 [--hero:var(--color-sky)]">
        <div className="flex items-center gap-3">
          <Avatar avatar={driver.avatar} name={driver.name} size="xl" />
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Your pickups</h1>
        </div>
        <IdentityPicker label="You are" basePath="/driver" param="driver" current={driver.id} options={board.drivers.map((d) => ({ id: d.id, name: d.name }))} />
        <DeviceAlerts
          externalId={volunteerExternalId(driver.name)}
          on={`This device gets an alert when the dispatcher needs help from ${driver.name}.`}
          off={`To get an alert when the dispatcher needs help from ${driver.name}, tap the bell.`}
        />
        {driver.volunteerId && (
          <Link href={`/volunteer?volunteer=${driver.volunteerId}`} className="block text-sm font-medium text-brand-strong underline">
            Set when you&apos;re available
          </Link>
        )}
        {!driver.foodHandlerCard && (
          <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            You&apos;re still in training, so the dispatcher can&apos;t assign you pickups yet.
          </p>
        )}
      </div>

      {helpWanted.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-ink">Help needed</h2>
          <ul className="space-y-3">
            {helpWanted.map(({ d, call }) => (
              <HelpNeeded key={call.id} d={d} call={call} now={now} />
            ))}
          </ul>
        </section>
      )}

      {active.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line-strong px-4 py-8 text-center text-sm text-muted">Nothing assigned to you right now.</p>
      ) : (
        <ul className="space-y-4">
          {active.map((d) => (
            <Pickup key={d.id} d={d} now={now} />
          ))}
        </ul>
      )}

      {done.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-ink">
            Delivered · {done.length} {done.length === 1 ? "run" : "runs"}, {formatLbs(deliveredLbs)}
          </h2>
          <ul className="space-y-1.5 text-sm text-muted">
            {done.slice(0, 4).map((d) => {
              const distance = deliveryMiles(d);
              const trip = `${d.donor.name} → ${d.assignment?.provider?.name ?? "provider"}`;
              return (
                <li key={d.id} className="space-y-1 py-1">
                  <p>
                    {trip} · {formatTime(d.deliveredAt!)}
                  </p>
                  {distance && <MilesForm donationId={d.id} miles={distance.miles} estimated={distance.estimated} label={trip} />}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

export default function DriverPage({ searchParams }: PageProps<"/driver">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <DriverView searchParams={searchParams} />
    </Suspense>
  );
}
