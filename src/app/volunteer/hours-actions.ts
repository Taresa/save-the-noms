"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { addDays } from "@/lib/hours";
import { pacificParts } from "@/lib/pacific";
import type { ActionState } from "../dispatcher/actions";

// Demo app: there is no authentication. The "by" field labels who reported the hours; it is not a permission.

const id = z.coerce.number().int().positive();

export type HoursState = ActionState & { values?: { date: string; hours: string; note: string; volunteerId?: string } };

/** Records hours worked outside a shift. They're marked self-reported in every report. */
export async function logHours(_prev: HoursState, formData: FormData): Promise<HoursState> {
  const values = {
    date: String(formData.get("date") ?? ""),
    hours: String(formData.get("hours") ?? ""),
    note: String(formData.get("note") ?? ""),
    volunteerId: String(formData.get("volunteerId") ?? ""),
  };
  const fail = (error: string): HoursState => ({ error, values });

  const parsed = z.object({ volunteerId: id, by: z.enum(schema.EDITORS).default("volunteer") }).safeParse({ volunteerId: values.volunteerId, by: formData.get("by") ?? "volunteer" });
  if (!parsed.success) return fail("Choose a volunteer.");
  const hours = Number(values.hours);
  if (!values.hours.trim() || !Number.isFinite(hours) || hours < 0.25 || hours > 16) return fail("Enter between 0.25 and 16 hours.");
  const note = values.note.trim();
  if (note.length > 200) return fail("Keep the note under 200 characters.");

  const today = pacificParts(Date.now()).date;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(values.date) || Number.isNaN(Date.parse(values.date))) return fail("Choose the date you volunteered.");
  if (values.date > today) return fail("That date is in the future.");
  if (values.date < addDays(today, -366)) return fail("That date is more than a year ago.");

  const [volunteer] = await db.select().from(schema.volunteers).where(eq(schema.volunteers.id, parsed.data.volunteerId));
  if (!volunteer) return fail("Volunteer not found.");

  await db.insert(schema.volunteerHours).values({
    volunteerId: volunteer.id,
    date: values.date,
    minutes: Math.round(hours * 60),
    note: note || null,
    reportedBy: parsed.data.by,
  });
  refresh();
  return { ok: true };
}

/** Removes an hours entry that belongs to this volunteer. */
export async function removeHours(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ hoursId: id, volunteerId: id }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request." };
  await db.delete(schema.volunteerHours).where(and(eq(schema.volunteerHours.id, parsed.data.hoursId), eq(schema.volunteerHours.volunteerId, parsed.data.volunteerId)));
  refresh();
  return { ok: true };
}
