"use client";

import { useActionState } from "react";
import { VOLUNTEER_SKILLS, WEEKDAYS } from "@/db/schema";
import { skillName } from "@/lib/volunteers";
import type { ActionState } from "../actions";
import { addOpenHours, assignVolunteer, createShift, deleteShift, markAttendance, removeOpenHours, unassignVolunteer } from "./actions";

// Monday first, to match the volunteer's form.
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

function ErrorNote({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
      {message}
    </p>
  );
}

/** A single hidden-field button form: used for assign, remove and cancel. */
function ActionButton({
  action,
  fields,
  label,
  busy,
  className,
  ariaLabel,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  fields: Record<string, number>;
  label: string;
  busy: string;
  className: string;
  ariaLabel?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="inline-flex flex-col items-start gap-1">
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <button type="submit" disabled={pending} aria-label={ariaLabel} className={className}>
        {pending ? busy : label}
      </button>
      {state.error && <span role="alert" className="text-sm text-red-800">{state.error}</span>}
    </form>
  );
}

export const AssignButton = ({ shiftId, volunteerId, name }: { shiftId: number; volunteerId: number; name: string }) => (
  <ActionButton action={assignVolunteer} fields={{ shiftId, volunteerId }} label="Pick" busy="Picking…" className="btn btn-outline" ariaLabel={`Pick ${name} for this shift`} />
);

export const UnassignButton = ({ assignmentId, name }: { assignmentId: number; name: string }) => (
  <ActionButton action={unassignVolunteer} fields={{ assignmentId }} label="Remove" busy="Removing…" className="text-sm font-medium text-muted underline hover:text-ink" ariaLabel={`Remove ${name} from this shift`} />
);

export const DeleteShiftButton = ({ shiftId }: { shiftId: number }) => (
  <ActionButton action={deleteShift} fields={{ shiftId }} label="Cancel this shift" busy="Cancelling…" className="text-sm font-medium text-red-800 underline" />
);

export const RemoveHoursButton = ({ hoursId, label }: { hoursId: number; label: string }) => (
  <ActionButton action={removeOpenHours} fields={{ hoursId }} label="Remove" busy="Removing…" className="text-sm font-medium text-muted underline hover:text-ink" ariaLabel={`Remove ${label}`} />
);

export function AddHoursForm() {
  const [state, action, pending] = useActionState(addOpenHours, {});
  return (
    <form action={action} className="space-y-3">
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
          <span className="mb-1 block font-medium text-ink-soft">Opens</span>
          <input type="time" name="from" required defaultValue="09:00" className="field w-auto" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink-soft">Closes</span>
          <input type="time" name="to" required defaultValue="17:00" className="field w-auto" />
        </label>
      </div>
      <ErrorNote message={state.error} />
      <button type="submit" disabled={pending} className="btn btn-outline">
        {pending ? "Adding…" : "Add open hours"}
      </button>
    </form>
  );
}

export function CreateShiftForm({ today }: { today: string }) {
  const [state, action, pending] = useActionState(createShift, {});
  const v = state.values;
  return (
    // Remounts with what was typed when there's an error, because React clears the form after every submit.
    <form key={JSON.stringify(v ?? {})} action={action} className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink-soft">Date</span>
          <input type="date" name="date" required defaultValue={v?.date ?? today} className="field w-auto" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink-soft">From</span>
          <input type="time" name="from" required defaultValue={v?.from ?? "09:00"} className="field w-auto" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink-soft">Until</span>
          <input type="time" name="to" required defaultValue={v?.to ?? "12:00"} className="field w-auto" />
        </label>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink-soft">Kind of work</span>
          <select name="workType" defaultValue={v?.workType ?? "sorting"} className="field w-auto">
            {VOLUNTEER_SKILLS.map((s) => (
              <option key={s} value={s}>
                {skillName(s)}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink-soft">People needed</span>
          <input type="number" name="slots" min={1} max={50} required defaultValue={v?.slots ?? "2"} className="field w-24" />
        </label>
      </div>
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-ink-soft">What they&apos;ll be doing (the volunteer sees this)</span>
        <textarea name="instructions" rows={3} maxLength={500} defaultValue={v?.instructions ?? ""} placeholder="e.g. Sort Tuesday's produce donations and pack boxes for the pantry." className="field" />
      </label>
      <ErrorNote message={state.error} />
      <button type="submit" disabled={pending} className="btn btn-primary">
        {pending ? "Adding…" : "Add shift"}
      </button>
    </form>
  );
}

/** Showed up / No-show for one accepted volunteer on a shift that has started. The chosen one is highlighted; tap it again to undo. */
export function AttendanceButtons({ assignmentId, attendance, name }: { assignmentId: number; attendance: "showed" | "no_show" | null; name: string }) {
  const [state, action, pending] = useActionState(markAttendance, {});
  const button = (value: "showed" | "no_show", label: string) => (
    <button
      type="submit"
      name="attendance"
      value={attendance === value ? "clear" : value}
      disabled={pending}
      aria-pressed={attendance === value}
      aria-label={`${label}: ${name}`}
      className={`btn ${attendance === value ? "btn-primary" : "btn-outline"}`}
    >
      {label}
    </button>
  );
  return (
    <form action={action} className="space-y-1">
      <input type="hidden" name="assignmentId" value={assignmentId} />
      <div className="flex flex-wrap gap-2">
        {button("showed", "Showed up")}
        {button("no_show", "No-show")}
      </div>
      {state.error && <p role="alert" className="text-sm text-red-800">{state.error}</p>}
    </form>
  );
}
