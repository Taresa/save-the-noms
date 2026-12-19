import Link from "next/link";
import { io } from "next/cache";
import { loadBoard, type Board, type DonationView } from "@/lib/queries";
import { STATUS_LABEL, STORAGE_LABEL, formatDuration, formatLbs, formatTime, urgency, type Urgency } from "@/lib/format";
import { AdvanceButton, ClaimForm, ProviderForm } from "./controls";
import { MessageDrafts } from "./drafts";

const URGENCY_STYLE: Record<Urgency, string> = {
  overdue: "bg-red-100 text-red-800",
  critical: "bg-red-50 text-red-700",
  soon: "bg-amber-50 text-amber-800",
  ok: "bg-stone-100 text-stone-600",
};

const STORAGE_STYLE = {
  ambient: "bg-stone-100 text-stone-700",
  refrigerated: "bg-sky-50 text-sky-800",
  frozen: "bg-indigo-50 text-indigo-800",
} as const;

function Chip({ className, children }: { className: string; children: React.ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${className}`}>{children}</span>;
}

function SafeBy({ d, now }: { d: DonationView; now: number }) {
  if (d.status === "delivered") {
    return <Chip className="bg-emerald-50 text-emerald-800">Delivered in {formatDuration(d.deliveredAt!.getTime() - d.postedAt.getTime())}</Chip>;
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
    { label: "Waiting for dispatch", value: String(posted.length), sub: `${formatLbs(awaiting)} on offer` },
    { label: "Running out of time", value: String(atRisk), sub: "safe for under 8 hours" },
    { label: "Median time to claim", value: timeToClaim === null ? "–" : formatDuration(timeToClaim), sub: "posted → claimed" },
    { label: "Delivered, last 7 days", value: formatLbs(delivered), sub: "in this demo data" },
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {stats.map((s) => (
        <div key={s.label} className="rounded-lg border border-stone-200 bg-white px-4 py-3">
          <dt className="text-xs font-medium text-stone-500">{s.label}</dt>
          <dd className="mt-1 text-2xl font-semibold tracking-tight text-stone-900">{s.value}</dd>
          <dd className="text-xs text-stone-500">{s.sub}</dd>
        </div>
      ))}
    </dl>
  );
}

function Row({ d, selected, now }: { d: DonationView; selected: boolean; now: number }) {
  const summary = d.items.map((i) => i.description).join(", ");
  return (
    <Link
      href={`/dispatcher?donation=${d.id}`}
      scroll={false}
      aria-current={selected ? "true" : undefined}
      className={`block rounded-lg border px-4 py-3 transition-colors ${selected ? "border-emerald-600 bg-emerald-50/50" : "border-stone-200 bg-white hover:border-stone-300"}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium text-stone-900">{d.donor.name}</p>
          <p className="truncate text-sm text-stone-600">{summary}</p>
        </div>
        <SafeBy d={d} now={now} />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-stone-500">
        <span>{formatLbs(d.totalLbs)}</span>
        <Chip className={STORAGE_STYLE[d.storage]}>{STORAGE_LABEL[d.storage]}</Chip>
        <span>· {d.donor.area}</span>
        {d.assignment?.driver && <span>· {d.assignment.driver.name}</span>}
      </div>
    </Link>
  );
}

function Group({ title, hint, rows, selectedId, now, limit }: { title: string; hint?: string; rows: DonationView[]; selectedId: number | null; now: number; limit?: number }) {
  if (!rows.length) return null;
  const shown = limit ? rows.slice(0, limit) : rows;
  return (
    <section>
      <h2 className="mb-2 flex items-baseline gap-2 text-sm font-semibold text-stone-800">
        {title} <span className="font-normal text-stone-500">{rows.length}</span>
        {hint && <span className="ml-auto text-xs font-normal text-stone-500">{hint}</span>}
      </h2>
      <div className="space-y-2">
        {shown.map((d) => (
          <Row key={d.id} d={d} selected={d.id === selectedId} now={now} />
        ))}
      </div>
      {limit && rows.length > limit && <p className="mt-2 text-xs text-stone-500">Showing the {limit} most recent of {rows.length}.</p>}
    </section>
  );
}

function Detail({ d, board, now }: { d: DonationView; board: Board; now: number }) {
  const a = d.assignment;
  const timeline = [
    ["Posted", d.postedAt],
    ["Claimed", d.claimedAt],
    ["Picked up", d.pickedUpAt],
    ["Delivered", d.deliveredAt],
  ] as const;

  return (
    <aside className="space-y-5 rounded-lg border border-stone-200 bg-white p-5 lg:sticky lg:top-4">
      <header>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-stone-900">{d.donor.name}</h2>
            <p className="text-sm text-stone-600">{d.donor.area} · {formatLbs(d.totalLbs)} · {STORAGE_LABEL[d.storage]}</p>
          </div>
          <Chip className="bg-stone-100 text-stone-700">{STATUS_LABEL[d.status]}</Chip>
        </div>
        <div className="mt-2"><SafeBy d={d} now={now} /></div>
      </header>

      {d.rawMessage && (
        <blockquote className="border-l-2 border-stone-300 pl-3 text-sm italic text-stone-700">“{d.rawMessage}”</blockquote>
      )}

      <section>
        <h3 className="mb-1.5 text-sm font-semibold text-stone-800">Items</h3>
        <table className="w-full text-sm">
          <tbody className="divide-y divide-stone-100">
            {d.items.map((i) => (
              <tr key={i.id}>
                <td className="py-1.5 pr-2 text-stone-800">{i.description}</td>
                <td className="py-1.5 pr-2 text-stone-600">{i.quantity} {i.unit}</td>
                <td className="py-1.5 text-right"><Chip className={STORAGE_STYLE[i.storageType]}>{STORAGE_LABEL[i.storageType]}</Chip></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="grid grid-cols-2 gap-4 text-sm">
        <div>
          <h3 className="mb-1 font-semibold text-stone-800">Pickup window</h3>
          <p className="text-stone-600">{formatTime(d.pickupStart)} to {formatTime(d.pickupEnd)}</p>
        </div>
        <div>
          <h3 className="mb-1 font-semibold text-stone-800">Donor contact</h3>
          <p className="text-stone-600">{d.donor.contactName}<br />{d.donor.contactPhone}</p>
        </div>
      </section>

      {a && (
        <section className="space-y-0.5 text-sm">
          <h3 className="mb-1 font-semibold text-stone-800">Assignment</h3>
          <p className="text-stone-600">Driver: {a.driver?.name ?? "–"}</p>
          <p className="text-stone-600">Vehicle: {a.vehicle?.name ?? "–"}</p>
          <p className="text-stone-600">Destination: {a.provider ? `${a.provider.name} (${a.provider.area})` : "Not chosen yet"}</p>
          {a.provider && <p className="text-stone-500">Contact: {a.provider.contactName}, {a.provider.contactRole} · {a.provider.contactPhone}</p>}
        </section>
      )}

      {d.status !== "delivered" && (
        <section className="space-y-4 border-t border-stone-100 pt-4">
          {d.status === "posted" && (
            <ClaimForm donationId={d.id} storage={d.storage} totalLbs={d.totalLbs} drivers={board.drivers} vehicles={board.vehicles} providers={board.providers} />
          )}
          {d.status !== "posted" && (
            <ProviderForm key={a?.provider?.id ?? "none"} donationId={d.id} storage={d.storage} providers={board.providers} currentId={a?.provider?.id ?? null} />
          )}
          {d.status === "claimed" && <AdvanceButton donationId={d.id} to="picked_up" label="Mark picked up" />}
          {d.status === "picked_up" && <AdvanceButton donationId={d.id} to="delivered" label="Mark delivered" />}
        </section>
      )}

      {(d.status === "claimed" || d.status === "picked_up") && a?.driver && (
        <MessageDrafts key={`${d.id}-${a.provider?.id ?? "none"}`} donationId={d.id} hasDestination={!!a.provider} />
      )}

      <section>
        <h3 className="mb-1.5 text-sm font-semibold text-stone-800">Timeline</h3>
        <ol className="space-y-1 text-sm">
          {timeline.map(([label, at]) => (
            <li key={label} className={at ? "text-stone-700" : "text-stone-400"}>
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
      <Stats board={board} now={now} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
        <div className="space-y-6">
          <Group title="Needs dispatch" hint="most urgent first" rows={posted} selectedId={selected?.id ?? null} now={now} />
          <Group title="Claimed, waiting for pickup" rows={claimed} selectedId={selected?.id ?? null} now={now} />
          <Group title="Picked up, on the way" rows={pickedUp} selectedId={selected?.id ?? null} now={now} />
          <Group title="Delivered" rows={delivered} selectedId={selected?.id ?? null} now={now} limit={5} />
        </div>
        {selected ? <Detail d={selected} board={board} now={now} /> : <p className="text-sm text-stone-500">No donations yet.</p>}
      </div>
    </div>
  );
}
