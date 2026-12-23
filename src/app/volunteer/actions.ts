"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { db, schema } from "@/db";
import { notifyNoAvailability } from "@/lib/shift-notify";
import { detailsSchema, parseSkills } from "@/lib/volunteers";
import type { ActionState } from "../dispatcher/actions";

// Demo app: there is no authentication. A real deployment would check the caller is this volunteer, or the dispatcher.
// The "by" field says who made a change so the volunteer can see when the dispatcher edited their record. Nothing
// stops a visitor from sending by=dispatcher, so it is a label, not a permission.

/** What the details forms send back on an error, so the person doesn't have to retype everything. */
export type DetailsState = ActionState & { values?: { name: string; phone: string; email: string; skills: string[]; foodSafety?: boolean } };

const id = z.coerce.number().int().positive();
const by = z.enum(schema.EDITORS).default("volunteer");
const stamp = (who: (typeof schema.EDITORS)[number]) => ({ lastEditedBy: who, lastEditedAt: new Date() });

/** "08:30" to minutes after midnight, or null if it isn't a time. */
function minutes(value: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(value);
  if (!m || +m[1] > 23 || +m[2] > 59) return null;
  return +m[1] * 60 + +m[2];
}

/** Adds the same hours on one or more weekdays. Rejects a day that already has overlapping hours. */
export async function addAvailability(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ volunteerId: id, from: z.string(), to: z.string(), by }).safeParse(Object.fromEntries(formData));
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
  await db.update(schema.volunteers).set(stamp(parsed.data.by)).where(eq(schema.volunteers.id, volunteerId));
  refresh();
  return { ok: true };
}

export async function removeAvailability(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ volunteerId: id, windowId: id, by }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request." };
  await db
    .delete(schema.volunteerAvailability)
    .where(and(eq(schema.volunteerAvailability.id, parsed.data.windowId), eq(schema.volunteerAvailability.volunteerId, parsed.data.volunteerId)));
  await db.update(schema.volunteers).set(stamp(parsed.data.by)).where(eq(schema.volunteers.id, parsed.data.volunteerId));
  // Removing the last time leaves nothing for the dispatcher to plan around, so remind them (the reminder re-checks).
  after(() => notifyNoAvailability(parsed.data.volunteerId));
  refresh();
  return { ok: true };
}

/** "Not available right now" on or off. The weekly times stay as they are. */
export async function setUnavailable(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ volunteerId: id, unavailable: z.enum(["true", "false"]), by }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request." };
  const result = await db
    .update(schema.volunteers)
    .set({ unavailable: parsed.data.unavailable === "true", ...stamp(parsed.data.by) })
    .where(eq(schema.volunteers.id, parsed.data.volunteerId));
  if (result.rowsAffected === 0) return { error: "Volunteer not found." };
  refresh();
  return { ok: true };
}

/** Picks one of the built-in profile pictures, or "none" to go back to initials. */
export async function setAvatar(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ volunteerId: id, avatar: z.enum([...schema.AVATARS, "none"]), by }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request." };
  const { avatar } = parsed.data;
  const result = await db
    .update(schema.volunteers)
    .set({ avatar: avatar === "none" ? null : avatar, ...stamp(parsed.data.by) })
    .where(eq(schema.volunteers.id, parsed.data.volunteerId));
  if (result.rowsAffected === 0) return { error: "Volunteer not found." };
  refresh();
  return { ok: true };
}

/** Deactivating hides a volunteer from the lists the dispatcher chooses from. Their history stays, and they can come back. */
export async function setActive(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ volunteerId: id, active: z.enum(["true", "false"]), by }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request." };
  const result = await db
    .update(schema.volunteers)
    .set({ active: parsed.data.active === "true", ...stamp(parsed.data.by) })
    .where(eq(schema.volunteers.id, parsed.data.volunteerId));
  if (result.rowsAffected === 0) return { error: "Volunteer not found." };
  refresh();
  return { ok: true };
}

/** Reads name, phone, email and skills from a form, or says what's wrong. */
function readDetails(formData: FormData) {
  const raw = Object.fromEntries(formData);
  const values = {
    name: String(raw.name ?? ""),
    phone: String(raw.phone ?? ""),
    email: String(raw.email ?? ""),
    skills: parseSkills(formData.getAll("skill")) as string[],
  };
  const parsed = detailsSchema.safeParse(values);
  if (!parsed.success) return { values, error: parsed.error.issues[0].message };
  if (values.skills.length === 0) return { values, error: "Choose at least one kind of work you can do." };
  return { values, details: parsed.data, skills: parseSkills(formData.getAll("skill")) };
}

/** Another volunteer already using this email, ignoring case. */
async function emailTaken(email: string, exceptId?: number) {
  const all = await db.select({ id: schema.volunteers.id, email: schema.volunteers.email }).from(schema.volunteers);
  return all.some((v) => v.id !== exceptId && v.email.toLowerCase() === email.toLowerCase());
}

export async function signUp(_prev: DetailsState, formData: FormData): Promise<DetailsState> {
  const read = readDetails(formData);
  const foodSafety = formData.get("foodSafety") === "on";
  if (read.error || !read.details) return { error: read.error, values: { ...read.values, foodSafety } };
  if (!foodSafety) return { error: "Please read the food safety rules and tick the box to say you will follow them.", values: { ...read.values, foodSafety } };
  if (await emailTaken(read.details.email)) return { error: "Someone already signed up with that email. Choose yourself from the list on the volunteer page.", values: { ...read.values, foodSafety } };

  const [created] = await db
    .insert(schema.volunteers)
    .values({ ...read.details, skills: read.skills, foodSafetyAcceptedAt: new Date(), ...stamp("volunteer") })
    .returning({ id: schema.volunteers.id });
  // A new volunteer has no times yet. This only reaches a device already labeled with their name.
  after(() => notifyNoAvailability(created.id));
  redirect(`/volunteer?volunteer=${created.id}`);
}

export async function updateDetails(_prev: DetailsState, formData: FormData): Promise<DetailsState> {
  const parsedId = z.object({ volunteerId: id, by }).safeParse(Object.fromEntries(formData));
  if (!parsedId.success) return { error: "Invalid request." };
  const { volunteerId } = parsedId.data;

  const read = readDetails(formData);
  if (read.error || !read.details) return { error: read.error, values: read.values };
  if (await emailTaken(read.details.email, volunteerId)) return { error: "Another volunteer already uses that email.", values: read.values };

  const [driver] = await db.select().from(schema.drivers).where(eq(schema.drivers.volunteerId, volunteerId));
  // A volunteer who is also a driver stays marked as able to drive; the dispatcher manages that.
  const skills = driver && !read.skills.includes("driving") ? [...read.skills, "driving" as const] : read.skills;

  const result = await db
    .update(schema.volunteers)
    .set({ ...read.details, skills, ...stamp(parsedId.data.by) })
    .where(eq(schema.volunteers.id, volunteerId));
  if (result.rowsAffected === 0) return { error: "Volunteer not found.", values: read.values };
  // The driver record holds a copy of the contact details that pickups and messages read, so keep it in step.
  if (driver) await db.update(schema.drivers).set(read.details).where(eq(schema.drivers.id, driver.id));
  refresh();
  return { ok: true, values: read.values };
}
