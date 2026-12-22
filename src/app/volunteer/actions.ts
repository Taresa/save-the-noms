"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import type { ActionState } from "../dispatcher/actions";

// Demo app: there is no authentication. A real deployment would check the caller is this volunteer (or the dispatcher).

const id = z.coerce.number().int().positive();

/** "08:30" to minutes after midnight, or null if it isn't a time. */
function minutes(value: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(value);
  if (!m || +m[1] > 23 || +m[2] > 59) return null;
  return +m[1] * 60 + +m[2];
}

/** Adds the same hours on one or more weekdays. Rejects a day that already has overlapping hours. */
export async function addAvailability(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ volunteerId: id, from: z.string(), to: z.string() }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request." };
  const days = [...new Set(formData.getAll("weekday").map((d) => Number(d)))].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6);
  if (days.length === 0) return { error: "Choose at least one day." };
  const start = minutes(parsed.data.from);
  const end = minutes(parsed.data.to);
  if (start === null || end === null) return { error: "Enter a start and end time." };
  if (end <= start) return { error: "The end time has to be after the start time." };

  const { volunteerId } = parsed.data;
  const [volunteer] = await db.select().from(schema.volunteers).where(eq(schema.volunteers.id, volunteerId));
  if (!volunteer) return { error: "Volunteer not found." };
  const existing = await db.select().from(schema.volunteerAvailability).where(eq(schema.volunteerAvailability.volunteerId, volunteerId));
  const clash = days.find((d) => existing.some((w) => w.weekday === d && w.startMinute < end && start < w.endMinute));
  if (clash !== undefined) return { error: `${schema.WEEKDAYS[clash]} already has times that overlap these. Remove them first or pick different hours.` };

  await db.insert(schema.volunteerAvailability).values(days.map((weekday) => ({ volunteerId, weekday, startMinute: start, endMinute: end })));
  refresh();
  return { ok: true };
}

export async function removeAvailability(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ volunteerId: id, windowId: id }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request." };
  await db
    .delete(schema.volunteerAvailability)
    .where(and(eq(schema.volunteerAvailability.id, parsed.data.windowId), eq(schema.volunteerAvailability.volunteerId, parsed.data.volunteerId)));
  refresh();
  return { ok: true };
}

/** "Not available right now" on or off. The weekly times stay as they are. */
export async function setUnavailable(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ volunteerId: id, unavailable: z.enum(["true", "false"]) }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request." };
  const result = await db
    .update(schema.volunteers)
    .set({ unavailable: parsed.data.unavailable === "true" })
    .where(eq(schema.volunteers.id, parsed.data.volunteerId));
  if (result.rowsAffected === 0) return { error: "Volunteer not found." };
  refresh();
  return { ok: true };
}
