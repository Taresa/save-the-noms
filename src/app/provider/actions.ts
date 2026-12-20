"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import type { ActionState } from "../dispatcher/actions";

// Demo app: there is no authentication. A real deployment would check the caller works for the requested provider.

/** A food provider accepts or declines a load the dispatcher asked them about. */
export async function respondToRequest(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      requestId: z.coerce.number().int().positive(),
      decision: z.enum(["accepted", "declined"]),
      reason: z.enum(schema.DECLINE_REASONS).optional().or(z.literal("").transform(() => undefined)),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request." };
  const { requestId, decision, reason } = parsed.data;
  if (decision === "declined" && !reason) return { error: "Choose a reason so the dispatcher knows what to do next." };

  const [request] = await db.select().from(schema.destinationRequests).where(eq(schema.destinationRequests.id, requestId));
  if (!request) return { error: "This request no longer exists." };
  if (request.status !== "waiting") return { error: "This request was already answered." };

  await db
    .update(schema.destinationRequests)
    .set({ status: decision, declineReason: decision === "declined" ? reason : null, respondedAt: new Date() })
    .where(eq(schema.destinationRequests.id, requestId));
  refresh();
  return { ok: true };
}

/** The destination confirms the food arrived, after the driver or dispatcher marked the load delivered. */
export async function confirmReceived(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ donationId: z.coerce.number().int().positive(), providerId: z.coerce.number().int().positive() }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request." };
  const { donationId, providerId } = parsed.data;

  const [donation] = await db.select().from(schema.donations).where(eq(schema.donations.id, donationId));
  const [assignment] = await db.select().from(schema.assignments).where(and(eq(schema.assignments.donationId, donationId), eq(schema.assignments.foodProviderId, providerId)));
  if (!donation || !assignment) return { error: "This load isn't headed to your organization." };
  if (donation.status !== "delivered") return { error: "This load hasn't been marked delivered yet." };
  if (donation.receivedConfirmedAt) return { error: "You already confirmed this one." };

  await db.update(schema.donations).set({ receivedConfirmedAt: new Date() }).where(eq(schema.donations.id, donationId));
  refresh();
  return { ok: true };
}
