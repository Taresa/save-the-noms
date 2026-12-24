import Link from "next/link";
import { Suspense } from "react";
import { DispatcherBoard } from "./board";

export const metadata = { title: "Dispatcher · Save the Noms" };

export default function DispatcherPage({ searchParams }: PageProps<"/dispatcher">) {
  return (
    <>
      <div className="hero mb-6 flex flex-wrap items-end justify-between gap-3 [--hero:var(--color-sun)]">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Dispatch</h1>
          <p className="text-sm text-muted">Every donation in one place, ordered by how long the food stays safe.</p>
        </div>
        <div className="flex flex-wrap gap-4">
          <Link href="/dispatcher/shifts" className="text-sm font-medium text-brand-strong underline">
            Shifts
          </Link>
          <Link href="/dispatcher/volunteers" className="text-sm font-medium text-brand-strong underline">
            Volunteers
          </Link>
          <Link href="/dispatcher/reports" className="text-sm font-medium text-brand-strong underline">
            Delivery reports
          </Link>
          <Link href="/metrics" className="text-sm font-medium text-brand-strong underline">
            Export metrics
          </Link>
        </div>
      </div>
      <Suspense fallback={<p className="text-sm text-muted">Loading donations…</p>}>
        <DispatcherBoard searchParams={searchParams} />
      </Suspense>
    </>
  );
}
