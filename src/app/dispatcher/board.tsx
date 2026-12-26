import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { io } from "next/cache";
import { loadBoard, type Board, type DonationView } from "@/lib/queries";
import { answerDueAt } from "@/lib/rules";
import { eligibleDrivers } from "@/lib/driver-calls";
import { STATUS_LABEL, STORAGE_LABEL, formatDuration, formatLbs, formatTime, urgency, type Urgency } from "@/lib/format";
import { AutoRefresh } from "./auto-refresh";
import { AcceptCounterButton, AdvanceButton, AskButton, AskNextButton, ClaimForm, ProviderForm } from "./controls";
import { MessageDrafts } from "./drafts";

const URGENCY_STYLE: Record<Urgency, string> = {
  overdue: "bg-red-100 text-red-800",
  critical: "bg-red-100 text-red-700",
  soon: "bg-amber-100 text-amber-800",
  ok: "bg-brand-soft text-brand-strong",
};

const STORAGE_STYLE = {
  ambient: "bg-sunken text-ink-soft",
  refrigerated: "bg-sky-100 text-sky-800",
  frozen: "bg-violet-100 text-violet-800",
} as const;

function Chip({ className, children }: { className: string; children: React.ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${className}`}>{children}</span>;
}

function SafeBy({ d, now }: { d: DonationView; now: number }) {
  if (d.status === "delivered") {
    return <Chip className="bg-brand-soft text-brand-strong">Delivered in {formatDuration(d.deliveredAt!.getTime() - d.postedAt.getTime())}</Chip>;
  }
  const left = d.safeBy.getTime() - now;
  const u = urgency(d.safeBy, now);
  return <Chip className={URGENCY_STYLE[u]}>{left <= 0 ? `Overdue ${formatDuration(left)}` : `Safe for ${formatDuration(left)}`}</Chip>;
}

function median(nums: number[]) {
  if (!nums.length) return null;
  const s = [...nums].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

function Stats({ board, now }: { board: Board; now: number }) {
  const posted = board.donations.filter((d) => d.status === "posted");
  const awaiting = posted.reduce((s, d) => s + d.totalLbs, 0);
  const timeToClaim = median(board.donations.filter((d) => d.claimedAt).map((d) => d.claimedAt!.getTime() - d.postedAt.getTime()));
  const weekAgo = now - 7 * 24 * 3600_000;
  const delivered = board.donations.filter((d) => d.status === "delivered" && d.deliveredAt!.getTime() > weekAgo).reduce((s, d) => s + d.totalLbs, 0);
  const atRisk = board.donations.filter((d) => d.status !== "delivered" && urgency(d.safeBy, now) !== "ok").length;

  const stats = [
    { label: "Waiting for dispatch", value: String(posted.length), sub: `${formatLbs(awaiting)} on offer`, tile: "[--tile:var(--color-tangerine)]" },
    { label: "Running out of time", value: String(atRisk), sub: "safe for under 8 hours", tile: "[--tile:var(--color-tomato)]" },
    { label: "Median time to claim", value: timeToClaim === null ? "–" : formatDuration(timeToClaim), sub: "posted → claimed", tile: "[--tile:var(--color-grape)]" },
    { label: "Delivered, last 7 days", value: formatLbs(delivered), sub: "in this demo data", tile: "[--tile:var(--color-leaf)]" },
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {stats.map((s) => (
        <div key={s.label} className={`tile ${s.tile}`}>
          <dt className="text-xs font-medium text-muted">{s.label}</dt>
          <dd className="mt-1 text-2xl font-semibold tracking-tight text-ink">{s.value}</dd>
          <dd className="text-xs text-muted">{s.sub}</dd>
        </div>
      ))}
    </dl>
  );
}

const REQUEST_LABEL = {
  waiting: ["Asked, waiting", "bg-amber-100 text-amber-900"],
  accepted: ["Accepted", "bg-brand-soft text-brand-strong"],
  declined: ["Declined", "bg-red-100 text-red-800"],
  countered: ["Offered a later time", "bg-amber-100 text-amber-900"],
  no_answer: ["No answer", "bg-red-100 text-red-800"],
} as const;

/** True when the current destination was asked and has had longer than it should to answer. */
const isUnanswered = (d: DonationView, now: number) =>
  d.status !== "delivered" && d.request?.status === "waiting" && now >= answerDueAt(d.request.createdAt.getTime(), d.safeBy.getTime());

/** Who is taking the load, and where they stand: shown on every card once a destination is chosen. */
function DestinationLine({ d, now }: { d: DonationView; now: number }) {
  if (d.status === "posted") return null;
  const p = d.assignment?.provider;
  if (!p) return <p className="mt-2 text-sm text-amber-800">No destination chosen yet</p>;
  const label = d.status === "delivered" ? "Delivered to" : d.status === "picked_up" ? "On the way to" : "Destination";
  const answer =
    d.status === "delivered" ? null : isUnanswered(d, now) ? REQUEST_LABEL.no_answer : d.request ? REQUEST_LABEL[d.request.status] : (["Not asked yet", "bg-sunken text-muted"] as const);
  return (
    <p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm text-ink-soft">
      <span>
        {label} <span className="font-medium text-ink">{p.name}</span> · {p.area}
      </span>
      {answer && <Chip className={answer[1]}>{answer[0]}</Chip>}
    </p>
  );
}

function Row({ d, selected, now }: { d: DonationView; selected: boolean; now: number }) {
  const summary = d.items.map((i) => i.description).join(", ");
  return (
    <Link
      href={`/dispatcher?donation=${d.id}`}
      scroll={false}
      aria-current={selected ? "true" : undefined}
      className={`block rounded-card border px-4 py-3 transition-colors ${selected ? "border-brand bg-brand-soft shadow-sm" : "border-line bg-surface hover:border-tangerine"}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium text-ink">{d.donor.name}</p>
          <p className="truncate text-sm text-muted">{summary}</p>
        </div>
        <SafeBy d={d} now={now} />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted">
        <span>{formatLbs(d.totalLbs)}</span>
        <Chip className={STORAGE_STYLE[d.storage]}>{STORAGE_LABEL[d.storage]}</Chip>
        <span>· {d.donor.area}</span>
        {d.assignment?.driver && (
          <span className="flex items-center gap-1">
            · <Avatar avatar={d.assignment.driver.avatar} name={d.assignment.driver.name} size="sm" /> {d.assignment.driver.name}
          </span>
        )}
      </div>
      <DestinationLine d={d} now={now} />
    </Link>
  );
}

function Group({ title, hint, rows, selectedId, now, limit }: { title: string; hint?: string; rows: DonationView[]; selectedId: number | null; now: number; limit?: number }) {
  if (!rows.length) return null;
  const shown = limit ? rows.slice(0, limit) : rows;
  return (
    <section>
      <h2 className="mb-2 flex items-baseline gap-2 text-sm font-semibold text-ink">
        {title} <span className="font-normal text-muted">{rows.length}</span>
        {hint && <span className="ml-auto text-xs font-normal text-muted">{hint}</span>}
      </h2>
      <div className="space-y-2">
        {shown.map((d) => (
          <Row key={d.id} d={d} selected={d.id === selectedId} now={now} />
        ))}
      </div>
      {limit && rows.length > limit && <p className="mt-2 text-xs text-muted">Showing the {limit} most recent of {rows.length}.</p>}
    </section>
  );
}

function DestinationAnswer({ d, now }: { d: DonationView; now: number }) {
  const r = d.request;
  const provider = d.assignment!.provider!;
  return (
    <div className="space-y-2 py-1">
      {d.declinedBefore.length > 0 && (
        <p className="text-muted">
          Already declined: {d.declinedBefore.map((x) => `${x.providerName}${x.reason ? ` (${x.reason})` : ""}`).join("; ")}.
        </p>
      )}
      {d.unansweredBefore.length > 0 && <p className="text-muted">Didn&apos;t answer in time: {d.unansweredBefore.join(", ")}.</p>}
      {r?.autoAsked && <p className="text-muted">Asked automatically after the previous destination declined.</p>}
      {r?.status === "declined" && r.autoFallThrough && <p className="text-muted">Automatic fall-through found no other destination that can take this load.</p>}
      {r?.status === "waiting" && !isUnanswered(d, now) && (
        <p className="font-medium text-amber-800">
          Asked {provider.name}. Waiting for their answer until {formatTime(new Date(answerDueAt(r.createdAt.getTime(), d.safeBy.getTime())))}.
        </p>
      )}
      {r && isUnanswered(d, now) && (
        <div className="space-y-2 rounded-md border border-red-200 bg-red-50 px-3 py-2">
          <p role="alert" className="font-medium text-red-800">
            No answer from {provider.name} after {formatDuration(now - r.createdAt.getTime())}.
          </p>
          <p className="text-xs text-red-800">Call them, give them longer, or pass the load to the next best destination.</p>
          <AskNextButton donationId={d.id} />
        </div>
      )}
      {r?.status === "accepted" && <p className="font-medium text-brand-strong">{provider.name} accepted this load.</p>}
      {r?.status === "countered" && r.counterArrivalAt && (
        <div className="space-y-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2">
          <p className="font-medium text-amber-900">
            {provider.name} can&apos;t take it that early. They offered to receive it around {formatTime(r.counterArrivalAt)}.
          </p>
          <p className="text-xs text-amber-900">Accept the new time, ask again, or choose a different destination below.</p>
          <AcceptCounterButton donationId={d.id} label={`Accept ${formatTime(r.counterArrivalAt)}`} />
        </div>
      )}
      {r?.expectedArrivalAt && r.status !== "declined" && <p className="text-muted">Told them to expect it around {formatTime(r.expectedArrivalAt)} (estimate).</p>}
      {r?.status === "declined" && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 font-medium text-red-800">
          {provider.name} declined: {r.declineReason ?? "no reason given"}. Choose another destination below, or ask again.
        </p>
      )}
      {!r && d.status !== "delivered" && <p className="text-muted">Not asked yet.</p>}
      {(!r || r.status === "declined" || r.status === "countered") && d.status !== "delivered" && <AskButton donationId={d.id} providerName={provider.name} declined={r?.status === "declined" || r?.status === "countered"} />}
    </div>
  );
}

/** Who can still be asked to drive this load, and what those already asked said. */
function helpFor(board: Board, d: DonationView) {
  const asked = new Set(d.calls.map((c) => c.driverId));
  return {
    canAsk: eligibleDrivers(board, d).filter((x) => !asked.has(x.id)).length,
    replies: d.calls.map((c) => ({
      driverId: c.driverId,
      name: board.drivers.find((x) => x.id === c.driverId)?.name ?? "A driver",
      status: c.status,
      startAt: c.startAt?.getTime() ?? null,
    })),
  };
}

function Detail({ d, board, now }: { d: DonationView; board: Board; now: number }) {
  const a = d.assignment;
  const timeline = [
    ["Posted", d.postedAt],
    ["Claimed", d.claimedAt],
    ["Picked up", d.pickedUpAt],
    ["Delivered", d.deliveredAt],
    ["Receipt confirmed by destination", d.receivedConfirmedAt],
  ] as const;

  return (
    <aside className="card space-y-5 p-5 lg:sticky lg:top-4">
      <header>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-ink">{d.donor.name}</h2>
            <p className="text-sm text-muted">{d.donor.area} · {formatLbs(d.totalLbs)} · {STORAGE_LABEL[d.storage]}</p>
          </div>
          <Chip className="bg-sunken text-ink-soft">{STATUS_LABEL[d.status]}</Chip>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <SafeBy d={d} now={now} />
          {d.status === "delivered" && (d.receivedConfirmedAt ? <Chip className="bg-brand-soft text-brand-strong">Receipt confirmed</Chip> : <Chip className="bg-amber-100 text-amber-900">Awaiting receipt confirmation</Chip>)}
        </div>
      </header>

      {d.rawMessage && (
        <blockquote className="border-l-2 border-line-strong pl-3 text-sm italic text-ink-soft">“{d.rawMessage}”</blockquote>
      )}

      <section>
        <h3 className="mb-1.5 text-sm font-semibold text-ink">Items</h3>
        <table className="w-full text-sm">
          <tbody className="divide-y divide-line">
            {d.items.map((i) => (
              <tr key={i.id}>
                <td className="py-1.5 pr-2 text-ink">{i.description}</td>
                <td className="py-1.5 pr-2 text-muted">{i.quantity} {i.unit}</td>
                <td className="py-1.5 text-right"><Chip className={STORAGE_STYLE[i.storageType]}>{STORAGE_LABEL[i.storageType]}</Chip></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="grid grid-cols-2 gap-4 text-sm">
        <div>
          <h3 className="mb-1 font-semibold text-ink">Pickup window</h3>
          <p className="text-muted">{formatTime(d.pickupStart)} to {formatTime(d.pickupEnd)}</p>
        </div>
        <div>
          <h3 className="mb-1 font-semibold text-ink">Donor contact</h3>
          <p className="text-muted">{d.donor.contactName}<br />{d.donor.contactPhone}</p>
        </div>
      </section>

      {a && (
        <section className="space-y-0.5 text-sm">
          <h3 className="mb-1 font-semibold text-ink">Assignment</h3>
          <p className="flex items-center gap-1.5 text-muted">
            Driver: {a.driver && <Avatar avatar={a.driver.avatar} name={a.driver.name} size="sm" />} {a.driver?.name ?? "–"}
          </p>
          <p className="text-muted">Vehicle: {a.vehicle?.name ?? "–"}</p>
          <p className="text-muted">Destination: {a.provider ? `${a.provider.name} (${a.provider.area})` : "Not chosen yet"}</p>
          {a.provider && <DestinationAnswer d={d} now={now} />}
          {a.provider && <p className="text-muted">Contact: {a.provider.contactName}, {a.provider.contactRole} · {a.provider.contactPhone}</p>}
        </section>
      )}

      {d.status !== "delivered" && (
        <section className="space-y-4 border-t border-line pt-4">
          {d.status === "posted" && (
            <ClaimForm donationId={d.id} storage={d.storage} totalLbs={d.totalLbs} pickupWindow={{ start: d.pickupStart.getTime(), end: d.pickupEnd.getTime() }} drivers={board.drivers} help={helpFor(board, d)} vehicles={board.vehicles} providers={board.providers} />
          )}
          {d.status !== "posted" && (
            <ProviderForm key={a?.provider?.id ?? "none"} donationId={d.id} storage={d.storage} providers={board.providers} currentId={a?.provider?.id ?? null} />
          )}
          {d.status === "claimed" && <AdvanceButton donationId={d.id} to="picked_up" label="Mark picked up" />}
          {/* Keyed on the destination's answer so an old "can't deliver yet" message goes away once the answer changes. */}
          {d.status === "picked_up" && <AdvanceButton key={`${d.request?.id ?? "none"}-${d.request?.status ?? "none"}`} donationId={d.id} to="delivered" label="Mark delivered" />}
        </section>
      )}

      {(d.status === "claimed" || d.status === "picked_up") && a?.driver && (
        <MessageDrafts key={`${d.id}-${a.provider?.id ?? "none"}`} donationId={d.id} hasDestination={!!a.provider} />
      )}

      <section>
        <h3 className="mb-1.5 text-sm font-semibold text-ink">Timeline</h3>
        <ol className="space-y-1 text-sm">
          {timeline.map(([label, at]) => (
            <li key={label} className={at ? "text-ink-soft" : "text-faint"}>
              {label}: {at ? `${formatTime(at)} (${formatDuration(now - at.getTime())} ago)` : "–"}
            </li>
          ))}
        </ol>
      </section>
    </aside>
  );
}

export async function DispatcherBoard({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await io(); // everything below depends on the current time and live data
  const [params, board] = await Promise.all([searchParams, loadBoard()]);
  const donation = Array.isArray(params.donation) ? params.donation[0] : params.donation;
  // Request-time read, after `await io()` above, so it is never baked into the static shell.
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();

  const bySafeBy = (a: DonationView, b: DonationView) => a.safeBy.getTime() - b.safeBy.getTime();
  const posted = board.donations.filter((d) => d.status === "posted").sort(bySafeBy);
  const claimed = board.donations.filter((d) => d.status === "claimed").sort(bySafeBy);
  const pickedUp = board.donations.filter((d) => d.status === "picked_up").sort(bySafeBy);
  const delivered = board.donations.filter((d) => d.status === "delivered").sort((a, b) => b.deliveredAt!.getTime() - a.deliveredAt!.getTime());

  const requested = Number(donation);
  const selected =
    board.donations.find((d) => d.id === requested) ?? posted[0] ?? claimed[0] ?? pickedUp[0] ?? delivered[0] ?? null;

  return (
    <div className="space-y-6">
      {board.donations.some((d) => (d.status !== "delivered" && d.request?.status === "waiting") || (d.status === "posted" && d.calls.length > 0)) && <AutoRefresh seconds={60} />}
      <Stats board={board} now={now} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
        <div className="space-y-6">
          <Group title="Needs dispatch" hint="most urgent first" rows={posted} selectedId={selected?.id ?? null} now={now} />
          <Group title="Claimed, waiting for pickup" rows={claimed} selectedId={selected?.id ?? null} now={now} />
          <Group title="Picked up, on the way" rows={pickedUp} selectedId={selected?.id ?? null} now={now} />
          <Group title="Delivered" rows={delivered} selectedId={selected?.id ?? null} now={now} limit={5} />
        </div>
        {selected ? <Detail d={selected} board={board} now={now} /> : <p className="text-sm text-muted">No donations yet.</p>}
      </div>
    </div>
  );
}
