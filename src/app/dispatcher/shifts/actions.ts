"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { db, schema } from "@/db";
import { notifyVolunteerPicked } from "@/lib/shift-notify";
import { pacificToMs } from "@/lib/pacific";
import { formatMinuteOfDay } from "@/lib/availability";
import { shiftHasStarted } from "@/lib/shifts";
import { shiftIsOver, weekdayOf, withinOpenHours } from "@/lib/shifts";
import type { ActionState } from "../actions";

// Demo app: there is no authentication, so "only the dispatcher assigns people to shifts" is enforced by where these
// controls appear (the dispatcher's pages), not by a check here. A real deployment would verify the caller is a dispatcher.

const id = z.coerce.number().int().positive();

/** "08:30" to minutes after midnight, or null if it isn't a time. */
function minutes(value: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(value);
  if (!m || +m[1] > 23 || +m[2] > 59) return null;
  return +m[1] * 60 + +m[2];
}

/** Adds Feed Spokane's open hours on one or more weekdays. */
export async function addOpenHours(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const days = [...new Set(formData.getAll("weekday").map(Number))].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6);
  if (days.length === 0) return { error: "Choose at least one day." };
  const start = minutes(String(formData.get("from") ?? ""));
  const end = minutes(String(formData.get("to") ?? ""));
  if (start === null || end === null) return { error: "Enter an opening and closing time." };
  if (end <= start) return { error: "Closing time has to be after opening time." };
  const existing = await db.select().from(schema.openHours);
  const clash = days.find((d) => existing.some((h) => h.weekday === d && h.startMinute < end && start < h.endMinute));
  if (clash !== undefined) return { error: `${schema.WEEKDAYS[clash]} already has hours that overlap these. Remove them first.` };
  await db.insert(schema.openHours).values(days.map((weekday) => ({ weekday, startMinute: start, endMinute: end })));
  refresh();
  return { ok: true };
}

export async function removeOpenHours(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ hoursId: id }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request." };
  await db.delete(schema.openHours).where(eq(schema.openHours.id, parsed.data.hoursId));
  refresh();
  return { ok: true };
}

export type ShiftState = ActionState & { values?: Record<string, string> };

/** Makes a shift that needs staffing. It has to fall inside Feed Spokane's open hours that day. */
export async function createShift(_prev: ShiftState, formData: FormData): Promise<ShiftState> {
  const values = {
    date: String(formData.get("date") ?? ""),
    from: String(formData.get("from") ?? ""),
    to: String(formData.get("to") ?? ""),
    workType: String(formData.get("workType") ?? ""),
    slots: String(formData.get("slots") ?? "1"),
    instructions: String(formData.get("instructions") ?? ""),
  };
  const fail = (error: string): ShiftState => ({ error, values });

  const workType = z.enum(schema.VOLUNTEER_SKILLS).safeParse(values.workType);
  if (!workType.success) return fail("Choose the kind of work.");
  const slots = z.coerce.number().int().min(1, "At least one person is needed.").max(50, "That's more people than a shift can hold.").safeParse(values.slots);
  if (!slots.success) return fail(slots.error.issues[0].message);
  const instructions = values.instructions.trim();
  if (instructions.length > 500) return fail("Keep the instructions under 500 characters.");
  const start = minutes(values.from);
  const end = minutes(values.to);
  if (start === null || end === null) return fail("Enter a start and end time.");
  if (end <= start) return fail("The end time has to be after the start time.");
  if (pacificToMs(values.date, values.from) === null) return fail("Choose a date.");

  const shift = { date: values.date, startMinute: start, endMinute: end };
  if (shiftIsOver(shift, Date.now())) return fail("That shift is already over.");
  const hours = await db.select().from(schema.openHours);
  if (!withinOpenHours(shift, hours)) {
    return fail(`Shifts have to be inside Feed Spokane's open hours. ${schema.WEEKDAYS[weekdayOf(values.date)]} has ${hoursFor(hours, weekdayOf(values.date))}.`);
  }

  await db.insert(schema.shifts).values({ ...shift, workType: workType.data, slots: slots.data, instructions: instructions || null });
  refresh();
  return { ok: true };
}

function hoursFor(hours: { weekday: number; startMinute: number; endMinute: number }[], day: number): string {
  const today = hours.filter((h) => h.weekday === day).sort((a, b) => a.startMinute - b.startMinute);
  if (today.length === 0) return "no open hours";
  return `open hours ${today.map((h) => `${formatMinuteOfDay(h.startMinute)} to ${formatMinuteOfDay(h.endMinute)}`).join(" and ")}`;
}

/** Cancels a shift and the invitations on it. */
export async function deleteShift(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ shiftId: id }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request." };
  await db.delete(schema.shiftAssignments).where(eq(schema.shiftAssignments.shiftId, parsed.data.shiftId));
  await db.delete(schema.shifts).where(eq(schema.shifts.id, parsed.data.shiftId));
  refresh();
  return { ok: true };
}

/** Picks a volunteer for a shift and alerts them. They have to accept or decline. */
export async function assignVolunteer(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ shiftId: id, volunteerId: id }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Choose a volunteer." };
  const { shiftId, volunteerId } = parsed.data;

  const [shift] = await db.select().from(schema.shifts).where(eq(schema.shifts.id, shiftId));
  if (!shift) return { error: "That shift no longer exists." };
  if (shiftIsOver(shift, Date.now())) return { error: "That shift is already over." };
  const [volunteer] = await db.select().from(schema.volunteers).where(eq(schema.volunteers.id, volunteerId));
  if (!volunteer) return { error: "Volunteer not found." };
  if (!volunteer.active) return { error: `${volunteer.name} is no longer an active volunteer.` };

  const rows = await db.select().from(schema.shiftAssignments).where(eq(schema.shiftAssignments.shiftId, shiftId));
  const existing = rows.find((r) => r.volunteerId === volunteerId);
  if (existing && existing.status !== "declined") return { error: `${volunteer.name} is already on this shift.` };
  const taken = rows.filter((r) => r.status !== "declined").length;
  if (taken >= shift.slots) return { error: `This shift already has ${shift.slots === 1 ? "its person" : `all ${shift.slots} people`}. Cancel someone first, or make the shift bigger.` };

  let assignmentId: number;
  if (existing) {
    // They declined before; asking again starts over.
    await db.update(schema.shiftAssignments).set({ status: "invited", invitedAt: new Date(), respondedAt: null }).where(eq(schema.shiftAssignments.id, existing.id));
    assignmentId = existing.id;
  } else {
    const [row] = await db.insert(schema.shiftAssignments).values({ shiftId, volunteerId }).returning({ id: schema.shiftAssignments.id });
    assignmentId = row.id;
  }
  after(() => notifyVolunteerPicked(assignmentId));
  refresh();
  return { ok: true };
}

/** Takes a volunteer off a shift (the dispatcher changed their mind, or the volunteer called to cancel). */
export async function unassignVolunteer(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ assignmentId: id }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request." };
  await db.delete(schema.shiftAssignments).where(and(eq(schema.shiftAssignments.id, parsed.data.assignmentId)));
  refresh();
  return { ok: true };
}


/** Records whether an accepted volunteer showed up. "clear" undoes a mark. Only possible once the shift has started. */
export async function markAttendance(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ assignmentId: id, attendance: z.enum([...schema.ATTENDANCE, "clear"]) }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request." };
  const [row] = await db.select().from(schema.shiftAssignments).where(eq(schema.shiftAssignments.id, parsed.data.assignmentId));
  if (!row) return { error: "That assignment no longer exists." };
  if (row.status !== "accepted") return { error: "Only a volunteer who accepted the shift can be marked." };
  const [shift] = await db.select().from(schema.shifts).where(eq(schema.shifts.id, row.shiftId));
  if (!shift || !shiftHasStarted(shift, Date.now())) return { error: "The shift hasn't started yet." };
  await db
    .update(schema.shiftAssignments)
    .set({ attendance: parsed.data.attendance === "clear" ? null : parsed.data.attendance })
    .where(eq(schema.shiftAssignments.id, row.id));
  refresh();
  return { ok: true };
}
