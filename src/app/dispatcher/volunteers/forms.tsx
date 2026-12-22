"use client";

import { useActionState } from "react";
import { enableDriving, remindAvailability, setDriverQualification, setLead } from "./actions";

function ErrorNote({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
      {message}
    </p>
  );
}

export function LeadToggle({ volunteerId, isLead }: { volunteerId: number; isLead: boolean }) {
  const [state, action, pending] = useActionState(setLead, {});
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="volunteerId" value={volunteerId} />
      <input type="hidden" name="isLead" value={String(!isLead)} />
      <ErrorNote message={state.error} />
      <button type="submit" disabled={pending} className={isLead ? "btn btn-outline" : "btn btn-ai"}>
        {pending ? "Saving…" : isLead ? "Remove lead status" : "Make a lead"}
      </button>
    </form>
  );
}

export function EnableDriving({ volunteerId }: { volunteerId: number }) {
  const [state, action, pending] = useActionState(enableDriving, {});
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="volunteerId" value={volunteerId} />
      <ErrorNote message={state.error} />
      <button type="submit" disabled={pending} className="btn btn-outline">
        {pending ? "Saving…" : "Add as a driver"}
      </button>
    </form>
  );
}

export function QualificationToggle({ volunteerId, field, value, label }: { volunteerId: number; field: "foodHandlerCard" | "boxTruckQualified"; value: boolean; label: string }) {
  const [state, action, pending] = useActionState(setDriverQualification, {});
  return (
    <form action={action} className="flex flex-wrap items-center gap-2 text-sm">
      <input type="hidden" name="volunteerId" value={volunteerId} />
      <input type="hidden" name="field" value={field} />
      <input type="hidden" name="value" value={String(!value)} />
      <span className="text-ink-soft">
        {label}: <strong className="text-ink">{value ? "yes" : "no"}</strong>
      </span>
      <button type="submit" disabled={pending} className="font-medium text-brand-strong underline">
        {pending ? "Saving…" : value ? "Mark no" : "Mark yes"}
      </button>
      {state.error && <span className="text-red-800">{state.error}</span>}
    </form>
  );
}

export function RemindButton({ volunteerId }: { volunteerId: number }) {
  const [state, action, pending] = useActionState(remindAvailability, {});
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="volunteerId" value={volunteerId} />
      <ErrorNote message={state.error} />
      {state.ok && (
        <p role="status" className="text-sm font-medium text-brand-strong">
          Reminder sent. It reaches them only if they turned on alerts on their volunteer page.
        </p>
      )}
      <button type="submit" disabled={pending} className="btn btn-outline">
        {pending ? "Sending…" : "Send a reminder"}
      </button>
    </form>
  );
}
