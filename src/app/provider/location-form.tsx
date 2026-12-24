"use client";

import { useActionState } from "react";
import { COUNTIES } from "@/db/schema";
import { setLocation } from "./actions";

export function LocationForm({ providerId, county, rural }: { providerId: number; county: string; rural: boolean }) {
  const [state, action, pending] = useActionState(setLocation, {});
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="providerId" value={providerId} />
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-ink-soft">County</span>
        <select key={county} name="county" defaultValue={county} className="field w-auto">
          {COUNTIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-2 py-2 text-sm text-ink-soft">
        <input key={String(rural)} type="checkbox" name="rural" defaultChecked={rural} />
        We serve a rural area
      </label>
      <button type="submit" disabled={pending} className="btn btn-outline">
        {pending ? "Saving…" : "Save"}
      </button>
      {state.ok && !pending && (
        <span role="status" className="py-2 text-sm text-muted">
          Saved
        </span>
      )}
      {state.error && (
        <span role="alert" className="w-full text-sm text-red-700">
          {state.error}
        </span>
      )}
    </form>
  );
}
