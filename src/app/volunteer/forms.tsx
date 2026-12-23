"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Avatar, AVATAR_LABEL } from "@/components/avatar";
import { AVATARS, VOLUNTEER_SKILLS, WEEKDAYS, type AvatarKey } from "@/db/schema";
import { SKILL_LABEL } from "@/lib/volunteers";
import { addAvailability, removeAvailability, setActive, setAvatar, setUnavailable, signUp, updateDetails, type DetailsState } from "./actions";

/** Who is making the change. Recorded so a volunteer can see when the dispatcher edited their record. */
export type By = "volunteer" | "dispatcher";

// Monday first, since that's how most people read a week.
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

function ErrorNote({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
      {message}
    </p>
  );
}

export function AvailabilityToggle({ volunteerId, unavailable, by }: { volunteerId: number; unavailable: boolean; by: By }) {
  const [state, action, pending] = useActionState(setUnavailable, {});
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="volunteerId" value={volunteerId} />
      <input type="hidden" name="by" value={by} />
      <input type="hidden" name="unavailable" value={String(!unavailable)} />
      <ErrorNote message={state.error} />
      <button type="submit" disabled={pending} className={unavailable ? "btn btn-primary" : "btn btn-outline"}>
        {pending ? "Saving…" : unavailable ? (by === "dispatcher" ? "Mark available again" : "I'm available again") : by === "dispatcher" ? "Mark not available" : "Mark me not available"}
      </button>
    </form>
  );
}

/** The profile picture choices. Each one is its own submit button, so a tap saves straight away. */
export function AvatarPicker({ volunteerId, name, current, by }: { volunteerId: number; name: string; current: AvatarKey | null; by: By }) {
  const [state, action, pending] = useActionState(setAvatar, {});
  const choice = (selected: boolean) =>
    `flex items-center justify-center rounded-full border-2 p-0.5 ${selected ? "border-brand bg-brand-soft" : "border-transparent hover:border-line-strong"}`;
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="volunteerId" value={volunteerId} />
      <input type="hidden" name="by" value={by} />
      <div className="flex flex-wrap gap-1.5">
        {AVATARS.map((a) => (
          <button key={a} type="submit" name="avatar" value={a} disabled={pending} aria-pressed={current === a} aria-label={AVATAR_LABEL[a]} title={AVATAR_LABEL[a]} className={choice(current === a)}>
            <Avatar avatar={a} name={name} size="lg" />
          </button>
        ))}
        <button type="submit" name="avatar" value="none" disabled={pending} aria-pressed={current === null} aria-label="Initials" title="Initials" className={choice(current === null)}>
          <Avatar avatar={null} name={name} size="lg" />
        </button>
      </div>
      <ErrorNote message={state.error} />
    </form>
  );
}

export function ActiveToggle({ volunteerId, active, by }: { volunteerId: number; active: boolean; by: By }) {
  const [state, action, pending] = useActionState(setActive, {});
  const self = by === "volunteer";
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="volunteerId" value={volunteerId} />
      <input type="hidden" name="by" value={by} />
      <input type="hidden" name="active" value={String(!active)} />
      <ErrorNote message={state.error} />
      <button type="submit" disabled={pending} className={active ? "btn btn-outline" : "btn btn-primary"}>
        {pending ? "Saving…" : active ? (self ? "Deactivate my volunteer status" : "Deactivate this volunteer") : self ? "Reactivate my volunteer status" : "Reactivate this volunteer"}
      </button>
    </form>
  );
}

export function RemoveTime({ volunteerId, windowId, label, by }: { volunteerId: number; windowId: number; label: string; by: By }) {
  const [state, action, pending] = useActionState(removeAvailability, {});
  return (
    <form action={action} className="inline">
      <input type="hidden" name="volunteerId" value={volunteerId} />
      <input type="hidden" name="windowId" value={windowId} />
      <input type="hidden" name="by" value={by} />
      <button type="submit" disabled={pending} aria-label={`Remove ${label}`} className="text-sm font-medium text-muted underline hover:text-ink">
        {pending ? "Removing…" : "Remove"}
      </button>
      {state.error && <span className="ml-2 text-sm text-red-800">{state.error}</span>}
    </form>
  );
}

export function AddTimes({ volunteerId, by }: { volunteerId: number; by: By }) {
  const [state, action, pending] = useActionState(addAvailability, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="volunteerId" value={volunteerId} />
      <input type="hidden" name="by" value={by} />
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
      <ErrorNote message={state.error} />
      <button type="submit" disabled={pending} className="btn btn-primary">
        {pending ? "Adding…" : "Add these times"}
      </button>
    </form>
  );
}

type Initial = { name: string; phone: string; email: string; skills: string[]; foodSafety?: boolean };

/** Sign-up (no volunteerId) and edit (with one) share the same fields. After an error the typed values come back. */
export function DetailsForm({ volunteerId, by, initial, submitLabel }: { volunteerId?: number; by: By; initial: Initial; submitLabel: string }) {
  const [state, action, pending] = useActionState<DetailsState, FormData>(volunteerId ? updateDetails : signUp, {});
  const values = state.values ?? initial;
  return (
    // Remounting on the returned values makes React's form reset land on what the person typed, not the blank form.
    <form key={JSON.stringify(values)} action={action} className="space-y-3">
      {volunteerId && <input type="hidden" name="volunteerId" value={volunteerId} />}
      <input type="hidden" name="by" value={by} />
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-ink-soft">Name</span>
        <input name="name" required maxLength={80} defaultValue={values.name} autoComplete="off" className="field" />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink-soft">Phone</span>
          <input name="phone" type="tel" required maxLength={30} defaultValue={values.phone} autoComplete="off" className="field" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink-soft">Email</span>
          <input name="email" type="email" required maxLength={120} defaultValue={values.email} autoComplete="off" className="field" />
        </label>
      </div>
      <fieldset>
        <legend className="mb-1 text-sm font-medium text-ink-soft">What kind of work can you do?</legend>
        <div className="space-y-1">
          {VOLUNTEER_SKILLS.map((s) => (
            <label key={s} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="skill" value={s} defaultChecked={values.skills.includes(s)} />
              {SKILL_LABEL[s]}
            </label>
          ))}
        </div>
      </fieldset>
      {!volunteerId && (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="foodSafety" required defaultChecked={values.foodSafety} className="mt-0.5" />
          <span>
            I have read the{" "}
            <Link href="/volunteer/food-safety" target="_blank" className="font-medium text-brand-strong underline">
              food safety rules
            </Link>{" "}
            and will follow them.
          </span>
        </label>
      )}
      <ErrorNote message={state.error} />
      {state.ok && <p role="status" className="text-sm font-medium text-brand-strong">Saved.</p>}
      <button type="submit" disabled={pending} className="btn btn-primary">
        {pending ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}
