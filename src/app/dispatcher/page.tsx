import { Suspense } from "react";
import { DispatcherBoard } from "./board";

export const metadata = { title: "Dispatcher · Save the Noms" };

export default function DispatcherPage({ searchParams }: PageProps<"/dispatcher">) {
  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-stone-900">Dispatch</h1>
        <p className="text-sm text-stone-600">Every donation in one place, ordered by how long the food stays safe.</p>
      </div>
      <Suspense fallback={<p className="text-sm text-stone-500">Loading donations…</p>}>
        <DispatcherBoard searchParams={searchParams} />
      </Suspense>
    </>
  );
}
