"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { notifyNoAvailability } from "@/lib/shift-notify";
import { db, schema } from "@/db";
import type { ActionState } from "../actions";

// Demo app: there is no authentication, so "dispatcher only" is enforced by where these buttons appear, not by a check
// here. A real deployment would verify the caller is a dispatcher before running any of these.

const id = z.coerce.number().int().positive();
const bool = z.enum(["true", "false"]).transform((v) => v === "true");
const stamp = () => ({ lastEditedBy: "dispatcher" as const, lastEditedAt: new Date() });

/** A lead can train new volunteers on how to process food. Only the dispatcher sets this. */
export async function setLead(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ volunteerId: id, isLead: bool }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request." };
  const result = await db.update(schema.volunteers).set({ isLead: parsed.data.isLead, ...stamp() }).where(eq(schema.volunteers.id, parsed.data.volunteerId));
  if (result.rowsAffected === 0) return { error: "Volunteer not found." };
  refresh();
  return { ok: true };
}

/**
 * Makes a volunteer a driver the dispatcher can assign pickups to. They start with neither a food handler card nor box
 * truck qualification, so they can't be assigned until the dispatcher records them.
 */
export async function enableDriving(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ volunteerId: id }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request." };
  const { volunteerId } = parsed.data;
  const [volunteer] = await db.select().from(schema.volunteers).where(eq(schema.volunteers.id, volunteerId));
  if (!volunteer) return { error: "Volunteer not found." };
  const [existing] = await db.select().from(schema.drivers).where(eq(schema.drivers.volunteerId, volunteerId));
  if (existing) return { error: "Already a driver." };

  await db.insert(schema.drivers).values({
    name: volunteer.name,
    phone: volunteer.phone,
    email: volunteer.email,
    foodHandlerCard: false,
    boxTruckQualified: false,
    volunteerId,
  });
  const skills = volunteer.skills.includes("driving") ? volunteer.skills : [...volunteer.skills, "driving" as const];
  await db.update(schema.volunteers).set({ skills, ...stamp() }).where(eq(schema.volunteers.id, volunteerId));
  refresh();
  return { ok: true };
}

/** Records a food handler card or box truck qualification for a driver. */
export async function setDriverQualification(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z
    .object({ volunteerId: id, field: z.enum(["foodHandlerCard", "boxTruckQualified"]), value: bool })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request." };
  const { volunteerId, field, value } = parsed.data;
  const result = await db.update(schema.drivers).set({ [field]: value }).where(eq(schema.drivers.volunteerId, volunteerId));
  if (result.rowsAffected === 0) return { error: "This volunteer isn't a driver yet." };
  await db.update(schema.volunteers).set(stamp()).where(eq(schema.volunteers.id, volunteerId));
  refresh();
  return { ok: true };
}

/** Sends a volunteer with no times listed a reminder to add them. It reaches them only if they turned on alerts on their page. */
export async function remindAvailability(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ volunteerId: id }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request." };
  const [volunteer] = await db.select().from(schema.volunteers).where(eq(schema.volunteers.id, parsed.data.volunteerId));
  if (!volunteer) return { error: "Volunteer not found." };
  if (!volunteer.active) return { error: "They are deactivated, so no reminder was sent." };
  const times = await db.select({ id: schema.volunteerAvailability.id }).from(schema.volunteerAvailability).where(eq(schema.volunteerAvailability.volunteerId, volunteer.id)).limit(1);
  if (times.length > 0) return { error: "They have already listed times." };
  await notifyNoAvailability(volunteer.id);
  return { ok: true };
}
