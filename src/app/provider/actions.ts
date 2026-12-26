"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { db, schema } from "@/db";
import { fallThrough } from "@/lib/fall-through";
import { notifyProviderAsked } from "@/lib/notify";
import type { ActionState } from "../dispatcher/actions";

// Demo app: there is no authentication. A real deployment would check the caller works for the requested provider.

/** A food provider accepts, declines, or offers a later arrival for a load the dispatcher asked them about. */
export async function respondToRequest(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      requestId: z.coerce.number().int().positive(),
      decision: z.enum(["accepted", "declined", "countered"]),
      delay: z.coerce.number().pipe(z.literal(schema.COUNTER_DELAYS_MIN)).optional().or(z.literal("").transform(() => undefined)),
      reason: z.enum(schema.DECLINE_REASONS).optional().or(z.literal("").transform(() => undefined)),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request." };
  const { requestId, decision, reason, delay } = parsed.data;
  if (decision === "declined" && !reason) return { error: "Choose a reason so the dispatcher knows what to do next." };

  const [request] = await db.select().from(schema.destinationRequests).where(eq(schema.destinationRequests.id, requestId));
  if (!request) return { error: "This request no longer exists." };
  if (request.status === "no_answer") return { error: "The dispatcher has passed this load to another destination." };
  if (request.status !== "waiting") return { error: "This request was already answered." };

  if (decision === "countered" && !delay) return { error: "Choose how much later you could take it." };
  const now = Date.now();
  // The offer is measured from the time the dispatcher told them to expect it (or now, for older requests).
  const counterArrivalAt = decision === "countered" && delay ? new Date(Math.max(request.expectedArrivalAt?.getTime() ?? now, now) + delay * 60_000) : null;

  await db
    .update(schema.destinationRequests)
    .set({ status: decision, declineReason: decision === "declined" ? reason : null, counterArrivalAt, respondedAt: new Date(now) })
    .where(eq(schema.destinationRequests.id, requestId));
  // The dispatcher opted in when asking: move on to the next best destination without waiting for them.
  if (decision === "declined" && request.autoFallThrough) {
    const nextId = await fallThrough(request);
    if (nextId) after(() => notifyProviderAsked(request.donationId, nextId));
  }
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

/** A food provider says which county they're in and whether they serve a rural area. Used in the yearly figures. */
export async function setLocation(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z
    .object({ providerId: z.coerce.number().int().positive(), county: z.enum(schema.COUNTIES), rural: z.literal("on").optional() })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Choose a county." };
  const { providerId, county, rural } = parsed.data;
  await db.update(schema.foodProviders).set({ county, rural: rural === "on" }).where(eq(schema.foodProviders.id, providerId));
  refresh();
  return { ok: true };
}
