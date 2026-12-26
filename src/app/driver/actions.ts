"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { db, schema } from "@/db";
import { notifyDriverComing } from "@/lib/call-notify";
import { START_DELAYS_MIN, startTime } from "@/lib/driver-calls";
import type { ActionState } from "../dispatcher/actions";

// Demo app: no authentication. A real deployment would check the caller is the driver on this load.

/** The driver records the miles they drove for a delivered load. An empty box goes back to the estimate. */
export async function setMiles(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      donationId: z.coerce.number().int().positive(),
      miles: z.literal("").transform(() => null).or(z.coerce.number().positive().max(500)),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Enter miles between 0.1 and 500, or leave it empty." };

  const [donation] = await db.select().from(schema.donations).where(eq(schema.donations.id, parsed.data.donationId));
  if (donation?.status !== "delivered") return { error: "Miles can be entered once the load is delivered." };

  const miles = parsed.data.miles === null ? null : Math.round(parsed.data.miles * 10) / 10;
  await db.update(schema.donations).set({ miles }).where(eq(schema.donations.id, donation.id));
  refresh();
  return { ok: true };
}

/** A driver answers a "help needed" alert: how soon they can start, or that they can't. They can change their answer. */
export async function answerCall(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z
    .object({ callId: z.coerce.number().int().positive(), answer: z.literal("cant").or(z.coerce.number().pipe(z.literal(START_DELAYS_MIN))) })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request." };
  const { callId, answer } = parsed.data;

  const [call] = await db.select().from(schema.driverCalls).where(eq(schema.driverCalls.id, callId));
  if (!call) return { error: "This request no longer exists." };
  const [donation] = await db.select().from(schema.donations).where(eq(schema.donations.id, call.donationId));
  const now = Date.now();
  if (donation?.status !== "posted") return { error: "This pickup already has a driver. Thank you anyway." };
  if (now > donation.pickupEnd.getTime()) return { error: "The pickup window has passed." };

  const startAt = answer === "cant" ? null : startTime(answer, donation.pickupStart.getTime(), now);
  if (startAt !== null && startAt > donation.pickupEnd.getTime()) return { error: "That's after the pickup window closes. Choose a sooner time." };

  await db
    .update(schema.driverCalls)
    .set({ status: startAt === null ? "cant" : "coming", startAt: startAt === null ? null : new Date(startAt), respondedAt: new Date(now) })
    .where(eq(schema.driverCalls.id, callId));
  if (startAt !== null) after(() => notifyDriverComing(callId));
  refresh();
  return { ok: true };
}
