"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { db, schema } from "@/db";
import { notifyDispatcherDeclined } from "@/lib/shift-notify";
import { shiftIsOver } from "@/lib/shifts";
import type { ActionState } from "../dispatcher/actions";

// Demo app: there is no authentication, so nothing proves the caller is this volunteer. A real deployment would check.

const id = z.coerce.number().int().positive();

/** A volunteer accepts or declines a shift the dispatcher picked them for. A decline alerts the dispatcher. */
export async function respondToShift(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z
    .object({ assignmentId: id, volunteerId: id, answer: z.enum(["accepted", "declined"]) })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request." };
  const { assignmentId, volunteerId, answer } = parsed.data;

  const [assignment] = await db.select().from(schema.shiftAssignments).where(eq(schema.shiftAssignments.id, assignmentId));
  if (!assignment || assignment.volunteerId !== volunteerId) return { error: "That shift isn't on your list anymore." };
  const [shift] = await db.select().from(schema.shifts).where(eq(schema.shifts.id, assignment.shiftId));
  if (!shift) return { error: "That shift was cancelled." };
  if (shiftIsOver(shift, Date.now())) return { error: "That shift is already over." };
  if (assignment.status === answer) return { ok: true };
  if (assignment.status === "declined") return { error: "You already declined this shift. Ask the dispatcher if you'd like it back." };

  await db.update(schema.shiftAssignments).set({ status: answer, respondedAt: new Date() }).where(eq(schema.shiftAssignments.id, assignmentId));
  if (answer === "declined") after(() => notifyDispatcherDeclined(assignmentId));
  refresh();
  return { ok: true };
}
