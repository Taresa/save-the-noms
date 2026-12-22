"use client";

import { useActionState } from "react";
import type { ActionState } from "../dispatcher/actions";
import { logHours, removeHours, type HoursState } from "./hours-actions";

export function LogHoursForm({ volunteerId, by, today, volunteers }: { volunteerId?: number; by: "volunteer" | "dispatcher"; today: string; volunteers?: { id: number; name: string }[] }) {
  const [state, action, pending] = useActionState<HoursState, FormData>(logHours, {});
  const v = state.values;
  return (
    <form key={JSON.stringify(v ?? {})} action={action} className="space-y-3">
      <input type="hidden" name="by" value={by} />
      {volunteerId ? (
        <input type="hidden" name="volunteerId" value={volunteerId} />
      ) : (
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink-soft">Volunteer</span>
          <select name="volunteerId" required defaultValue={v?.volunteerId ?? ""} className="field w-auto">
            <option value="" disabled>
              Choose…
            </option>
            {volunteers?.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="flex flex-wrap items-end gap-3">
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink-soft">Date</span>
          <input type="date" name="date" required max={today} defaultValue={v?.date ?? today} className="field w-auto" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink-soft">Hours</span>
          <input type="number" name="hours" required min={0.25} max={16} step={0.25} defaultValue={v?.hours ?? ""} placeholder="2.5" className="field w-24" />
        </label>
      </div>
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-ink-soft">What was it? (optional)</span>
        <input name="note" maxLength={200} defaultValue={v?.note ?? ""} placeholder="e.g. Helped at the Saturday pop-up" className="field" />
      </label>
      {state.error && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.error}
        </p>
      )}
      {state.ok && <p role="status" className="text-sm font-medium text-brand-strong">Saved.</p>}
      <button type="submit" disabled={pending} className="btn btn-primary">
        {pending ? "Saving…" : "Add hours"}
      </button>
    </form>
  );
}

export function RemoveHoursEntry({ hoursId, volunteerId }: { hoursId: number; volunteerId: number }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(removeHours, {});
  return (
    <form action={action} className="inline">
      <input type="hidden" name="hoursId" value={hoursId} />
      <input type="hidden" name="volunteerId" value={volunteerId} />
      <button type="submit" disabled={pending} className="text-sm font-medium text-muted underline hover:text-ink">
        {pending ? "Removing…" : "Remove"}
      </button>
      {state.error && <span className="ml-2 text-sm text-red-800">{state.error}</span>}
    </form>
  );
}
