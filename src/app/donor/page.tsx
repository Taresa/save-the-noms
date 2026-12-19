import { Suspense } from "react";
import { io } from "next/cache";
import { IdentityPicker } from "@/components/identity-picker";
import { formatDuration, formatLbs, formatTime } from "@/lib/format";
import { loadBoard, type DonationView } from "@/lib/queries";
import { PostForm } from "./post-form";

export const metadata = { title: "Donor · Save the Noms" };

function statusLine(d: DonationView, now: number): string {
  const a = d.assignment;
  switch (d.status) {
    case "posted":
      return `Waiting for a driver · posted ${formatDuration(now - d.postedAt.getTime())} ago`;
    case "claimed":
      return `${a?.driver?.name ?? "A driver"} is on the way to you${a?.vehicle ? ` in ${a.vehicle.name}` : ""}`;
    case "picked_up":
      return `Picked up${a?.provider ? ` and headed to ${a.provider.name}` : ""}`;
    case "delivered":
      return `Delivered${a?.provider ? ` to ${a.provider.name}` : ""}`;
  }
}

async function DonorView({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await io();
  const [params, board] = await Promise.all([searchParams, loadBoard()]);
  const raw = Array.isArray(params.donor) ? params.donor[0] : params.donor;
  const donor = board.donors.find((d) => d.id === Number(raw)) ?? board.donors[0];
  // eslint-disable-next-line react-hooks/purity -- request-time read after `await io()`
  const now = Date.now();
  const mine = board.donations.filter((d) => d.donorId === donor.id).sort((a, b) => b.postedAt.getTime() - a.postedAt.getTime());

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-stone-900">Share surplus food</h1>
          <p className="text-sm text-stone-600">Post what you have. A dispatcher will arrange the pickup.</p>
        </div>
        <IdentityPicker label="You are" basePath="/donor" param="donor" current={donor.id} options={board.donors.map((d) => ({ id: d.id, name: d.name }))} />
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        <section className="rounded-lg border border-stone-200 bg-white p-5">
          <PostForm key={donor.id} donorId={donor.id} />
        </section>

        <section>
          <h2 className="mb-2 text-sm font-semibold text-stone-800">Your recent donations</h2>
          {mine.length === 0 ? (
            <p className="text-sm text-stone-500">Nothing posted yet.</p>
          ) : (
            <ul className="space-y-2">
              {mine.slice(0, 8).map((d) => (
                <li key={d.id} className="rounded-lg border border-stone-200 bg-white px-4 py-3">
                  <p className="text-sm font-medium text-stone-900">{d.items.map((i) => i.description).join(", ")}</p>
                  <p className="text-xs text-stone-500">
                    {formatLbs(d.totalLbs)} · pickup {formatTime(d.pickupStart)} to {formatTime(d.pickupEnd)}
                  </p>
                  <p className="mt-1 text-sm text-stone-700">{statusLine(d, now)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

export default function DonorPage({ searchParams }: PageProps<"/donor">) {
  return (
    <Suspense fallback={<p className="text-sm text-stone-500">Loading…</p>}>
      <DonorView searchParams={searchParams} />
    </Suspense>
  );
}
