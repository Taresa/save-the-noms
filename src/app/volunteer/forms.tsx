"use client";

import { useActionState } from "react";
import { WEEKDAYS } from "@/db/schema";
import { addAvailability, removeAvailability, setUnavailable } from "./actions";

// Monday first, since that's how most people read a week.
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

function Error({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
      {message}
    </p>
  );
}

export function AvailabilityToggle({ volunteerId, unavailable }: { volunteerId: number; unavailable: boolean }) {
  const [state, action, pending] = useActionState(setUnavailable, {});
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="volunteerId" value={volunteerId} />
      <input type="hidden" name="unavailable" value={String(!unavailable)} />
      <Error message={state.error} />
      <button type="submit" disabled={pending} className={unavailable ? "btn btn-primary" : "btn btn-outline"}>
        {pending ? "Saving…" : unavailable ? "I'm available again" : "Mark me not available"}
      </button>
    </form>
  );
}

export function RemoveTime({ volunteerId, windowId, label }: { volunteerId: number; windowId: number; label: string }) {
  const [state, action, pending] = useActionState(removeAvailability, {});
  return (
    <form action={action} className="inline">
      <input type="hidden" name="volunteerId" value={volunteerId} />
      <input type="hidden" name="windowId" value={windowId} />
      <button type="submit" disabled={pending} aria-label={`Remove ${label}`} className="text-sm font-medium text-muted underline hover:text-ink">
        {pending ? "Removing…" : "Remove"}
      </button>
      {state.error && <span className="ml-2 text-sm text-red-800">{state.error}</span>}
    </form>
  );
}

export function AddTimes({ volunteerId }: { volunteerId: number }) {
  const [state, action, pending] = useActionState(addAvailability, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="volunteerId" value={volunteerId} />
      <fieldset>
        <legend className="mb-1 text-sm font-medium text-ink-soft">Days</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {DAY_ORDER.map((d) => (
            <label key={d} className="flex items-center gap-1.5 text-sm">
              <input type="checkbox" name="weekday" value={d} />
              {WEEKDAYS[d].slice(0, 3)}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-end gap-3">
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink-soft">From</span>
          <input type="time" name="from" required defaultValue="09:00" className="field w-auto" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink-soft">Until</span>
          <input type="time" name="to" required defaultValue="12:00" className="field w-auto" />
        </label>
      </div>
      <Error message={state.error} />
      <button type="submit" disabled={pending} className="btn btn-primary">
        {pending ? "Adding…" : "Add these times"}
      </button>
    </form>
  );
}
