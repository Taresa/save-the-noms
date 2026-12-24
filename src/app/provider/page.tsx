import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { IdentityPicker } from "@/components/identity-picker";
import { STORAGE_LABEL, formatDuration, formatLbs, formatTime, urgency } from "@/lib/format";
import { providerExternalId } from "@/lib/onesignal";
import { loadBoard, type DonationView } from "@/lib/queries";
import { ProviderAlerts } from "./alerts";
import { LocationForm } from "./location-form";
import { ConfirmReceivedForm, RespondForm } from "./respond-form";

export const metadata = { title: "Food provider · Save the Noms" };

const tel = (phone: string) => `tel:${phone.replace(/\D/g, "")}`;

/** Expected arrival and who is driving, from the request. Older requests have no estimate. */
function Arrival({ d }: { d: DonationView }) {
  const driver = d.assignment?.driver;
  const eta = d.request?.expectedArrivalAt;
  if (!eta && !driver) return null;
  return (
    <p className="text-sm text-ink-soft">
      {eta && (
        <>
          Expected around <span className="font-medium text-ink">{formatTime(eta)}</span> <span className="text-muted">(estimate)</span>.{" "}
        </>
      )}
      {driver && (
        <>
          Driver: {driver.name},{" "}
          <a href={tel(driver.phone)} className="font-medium text-brand-strong underline">
            {driver.phone}
          </a>
          .
        </>
      )}
    </p>
  );
}

function Load({ d, now, hideSafety, children }: { d: DonationView; now: number; hideSafety?: boolean; children?: React.ReactNode }) {
  const left = d.safeBy.getTime() - now;
  const u = urgency(d.safeBy, now);
  const tone = u === "overdue" || u === "critical" ? "text-red-700" : u === "soon" ? "text-amber-800" : "text-muted";
  return (
    <li className="space-y-3 card p-4">
      <div>
        <h3 className="font-semibold text-ink">
          {formatLbs(d.totalLbs)} · {STORAGE_LABEL[d.storage]}
        </h3>
        <p className="text-sm text-muted">
          From {d.donor.name} · {d.donor.area}
        </p>
        {!hideSafety && <p className={`text-sm font-medium ${tone}`}>{left <= 0 ? "Past its safe-by time" : `Food is safe for ${formatDuration(left)}`}</p>}
      </div>
      <ul className="space-y-0.5 text-sm text-ink-soft">
        {d.items.map((i) => (
          <li key={i.id}>
            {i.quantity} {i.unit} · {i.description}
          </li>
        ))}
      </ul>
      {children}
    </li>
  );
}

async function ProviderView({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await io();
  const [params, board] = await Promise.all([searchParams, loadBoard()]);
  const raw = Array.isArray(params.provider) ? params.provider[0] : params.provider;
  const provider = board.providers.find((p) => p.id === Number(raw)) ?? board.providers[0];
  // eslint-disable-next-line react-hooks/purity -- request-time read after `await io()`
  const now = Date.now();

  const mine = board.donations.filter((d) => d.assignment?.provider?.id === provider.id);
  const bySafeBy = (a: DonationView, b: DonationView) => a.safeBy.getTime() - b.safeBy.getTime();
  const awaiting = mine.filter((d) => d.status !== "delivered" && d.request?.status === "waiting").sort(bySafeBy);
  const coming = mine.filter((d) => d.status !== "delivered" && d.request?.status !== "waiting" && d.request?.status !== "declined").sort(bySafeBy);
  const received = mine.filter((d) => d.status === "delivered").sort((a, b) => b.deliveredAt!.getTime() - a.deliveredAt!.getTime());

  const unconfirmed = received.filter((d) => !d.receivedConfirmedAt);

  const weekAgo = now - 7 * 24 * 3600_000;
  const totalLbs = received.reduce((s, d) => s + d.totalLbs, 0);
  const weekLbs = received.filter((d) => d.deliveredAt!.getTime() > weekAgo).reduce((s, d) => s + d.totalLbs, 0);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="hero space-y-3 [--hero:var(--color-berry)]">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{provider.name}</h1>
        <IdentityPicker label="You are" basePath="/provider" param="provider" current={provider.id} options={board.providers.map((p) => ({ id: p.id, name: p.name }))} />
        <ProviderAlerts externalId={providerExternalId(provider.name)} name={provider.name} />
      </div>

      <section aria-label="Received from Feed Spokane">
        <dl className="grid grid-cols-3 gap-3">
          {[
            { label: "Received from Feed Spokane", tile: "[--tile:var(--color-leaf)]", value: formatLbs(totalLbs), sub: `${received.length} ${received.length === 1 ? "delivery" : "deliveries"} in this demo data` },
            { label: "Last 7 days", tile: "[--tile:var(--color-sky)]", value: formatLbs(weekLbs), sub: "delivered to you" },
            { label: "To answer or confirm", tile: "[--tile:var(--color-berry)]", value: String(awaiting.length + unconfirmed.length), sub: `${awaiting.length} to answer, ${unconfirmed.length} to confirm` },
          ].map((s) => (
            <div key={s.label} className={`tile ${s.tile}`}>
              <dt className="text-xs font-medium text-muted">{s.label}</dt>
              <dd className="mt-1 text-2xl font-semibold tracking-tight text-ink">{s.value}</dd>
              <dd className="text-xs text-muted">{s.sub}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-ink">Can you take these?</h2>
        {awaiting.length === 0 ? (
          <p className="rounded-card border border-dashed border-line-strong px-4 py-6 text-center text-sm text-muted">No requests waiting for you.</p>
        ) : (
          <ul className="space-y-3">
            {awaiting.map((d) => (
              <Load key={d.id} d={d} now={now}>
                <p className="text-sm text-muted">The dispatcher is asking whether you can receive this.</p>
                <Arrival d={d} />
                <RespondForm requestId={d.request!.id} />
              </Load>
            ))}
          </ul>
        )}
      </section>

      {unconfirmed.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-ink">Did this arrive?</h2>
          <ul className="space-y-3">
            {unconfirmed.map((d) => (
              <Load key={d.id} d={d} now={now} hideSafety>
                <p className="text-sm text-muted">Marked delivered {formatTime(d.deliveredAt!)}. Confirm once the food is in your hands, so the dispatcher knows it arrived.</p>
                <ConfirmReceivedForm donationId={d.id} providerId={provider.id} />
              </Load>
            ))}
          </ul>
        </section>
      )}

      {coming.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-ink">On its way to you</h2>
          <ul className="space-y-3">
            {coming.map((d) => (
              <Load key={d.id} d={d} now={now}>
                <p className="text-sm text-muted">
                  {d.request?.status === "accepted"
                    ? "You accepted this load."
                    : d.request?.status === "countered" && d.request.counterArrivalAt
                      ? `You offered to take it around ${formatTime(d.request.counterArrivalAt)}. Waiting for the dispatcher.`
                      : "Heading your way; the dispatcher hasn't asked for an answer."} Status: {d.status === "picked_up" ? "picked up, on the way" : "claimed, waiting for pickup"}.
                </p>
                {d.request?.status === "accepted" && <Arrival d={d} />}
              </Load>
            ))}
          </ul>
        </section>
      )}

      {received.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-ink">Recently received</h2>
          <ul className="space-y-1.5 text-sm text-muted">
            {received.slice(0, 6).map((d) => (
              <li key={d.id}>
                {formatLbs(d.totalLbs)} from {d.donor.name} · {formatTime(d.deliveredAt!)}{d.receivedConfirmedAt ? " · confirmed" : ""}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card space-y-3 p-4">
        <h2 className="text-sm font-semibold text-ink">Your location</h2>
        <p className="text-sm text-muted">Used in the yearly figures for counties served and rural deliveries.</p>
        <LocationForm key={provider.id} providerId={provider.id} county={provider.county} rural={provider.rural} />
        <Link href={`/dispatcher/reports?for=provider:${provider.id}`} className="block text-sm font-medium text-brand-strong underline">
          Your delivery report
        </Link>
      </section>
    </div>
  );
}

export default function ProviderPage({ searchParams }: PageProps<"/provider">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <ProviderView searchParams={searchParams} />
    </Suspense>
  );
}
