"use client";

import { useActionState } from "react";
import { setMiles } from "./actions";

export function MilesForm({ donationId, miles, estimated, label }: { donationId: number; miles: number; estimated: boolean; label: string }) {
  const [state, action, pending] = useActionState(setMiles, {});
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="donationId" value={donationId} />
      <label className="flex items-center gap-2">
        <span className="sr-only">Miles for {label}</span>
        <input key={miles} type="number" name="miles" step="0.1" min="0.1" max="500" defaultValue={miles} className="field w-24" />
        <span>{estimated ? "miles (estimate)" : "miles"}</span>
      </label>
      <button type="submit" disabled={pending} className="btn btn-outline">
        {pending ? "Saving…" : "Save"}
      </button>
      {state.error && (
        <span role="alert" className="w-full text-red-700">
          {state.error}
        </span>
      )}
    </form>
  );
}
