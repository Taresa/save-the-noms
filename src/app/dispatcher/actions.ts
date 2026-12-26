"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { db, schema } from "@/db";
import { recordMatchDecision } from "@/lib/ai/match-log";
import { notifyProviderAsked } from "@/lib/notify";
import { canStore, loadBoard, strictestStorage } from "@/lib/queries";
import { pickNextDestination } from "@/lib/fall-through";
import { notifyHelpNeeded } from "@/lib/call-notify";
import { eligibleDrivers } from "@/lib/driver-calls";
import { estimateArrival, answerDueAt } from "@/lib/rules";

// Demo app: there is no authentication. A real deployment would verify the caller's role here.

export type ActionState = { error?: string; ok?: boolean };

const id = z.coerce.number().int().positive();
const optionalId = id.optional().or(z.literal("").transform(() => undefined));

async function loadDonation(donationId: number) {
  const [donation] = await db.select().from(schema.donations).where(eq(schema.donations.id, donationId));
  if (!donation) return null;
  const items = await db.select().from(schema.donationItems).where(eq(schema.donationItems.donationId, donationId));
  const [assignment] = await db.select().from(schema.assignments).where(eq(schema.assignments.donationId, donationId));
  return {
    donation,
    assignment,
    storage: strictestStorage(items),
    totalLbs: items.reduce((s, i) => s + i.estimatedLbs, 0),
  };
}

async function providerProblem(providerId: number, storage: "ambient" | "refrigerated" | "frozen") {
  const [provider] = await db.select().from(schema.foodProviders).where(eq(schema.foodProviders.id, providerId));
  if (!provider) return "That food provider no longer exists.";
  if (!canStore(provider, storage)) return `${provider.name} can't store ${storage} food.`;
  return null;
}

/** Claim a posted donation: assign a driver and vehicle, and optionally a destination. */
export async function claimDonation(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      donationId: id,
      driverId: id,
      vehicleId: id,
      providerId: optionalId,
      suggestionId: optionalId,
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Choose a driver and a vehicle." };
  const { donationId, driverId, vehicleId, providerId, suggestionId } = parsed.data;

  const loaded = await loadDonation(donationId);
  if (!loaded) return { error: "Donation not found." };
  if (loaded.donation.status !== "posted") return { error: "This donation has already been claimed." };

  const [driver] = await db.select().from(schema.drivers).where(eq(schema.drivers.id, driverId));
  const [vehicle] = await db.select().from(schema.vehicles).where(eq(schema.vehicles.id, vehicleId));
  if (!driver || !vehicle) return { error: "Driver or vehicle not found." };

  if (!driver.foodHandlerCard) return { error: `${driver.name} doesn't have a food handler card yet.` };
  if (vehicle.type === "box_truck" && !driver.boxTruckQualified) return { error: `${driver.name} isn't qualified to drive the ${vehicle.name}.` };
  if (!canStore(vehicle, loaded.storage)) return { error: `${vehicle.name} can't keep ${loaded.storage} food at temperature.` };
  if (loaded.totalLbs > vehicle.capacityLbs) {
    return { error: `${vehicle.name} holds ${vehicle.capacityLbs.toLocaleString("en-US")} lbs; this load is about ${Math.round(loaded.totalLbs).toLocaleString("en-US")} lbs.` };
  }
  if (providerId) {
    const problem = await providerProblem(providerId, loaded.storage);
    if (problem) return { error: problem };
  }

  await db.insert(schema.assignments).values({ donationId, driverId, vehicleId, foodProviderId: providerId ?? null });
  await db.update(schema.donations).set({ status: "claimed", claimedAt: new Date() }).where(eq(schema.donations.id, donationId));
  if (providerId) await recordMatchDecision(suggestionId, donationId, providerId);
  // Stay on the donation that was just claimed instead of falling back to the "most urgent" default.
  redirect(`/dispatcher?donation=${donationId}`);
}

/** Set or change the destination for a claimed or picked-up donation. */
export async function setProvider(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ donationId: id, providerId: id, suggestionId: optionalId }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Choose a food provider." };
  const { donationId, providerId, suggestionId } = parsed.data;

  const loaded = await loadDonation(donationId);
  if (!loaded?.assignment) return { error: "Claim this donation first." };
  if (loaded.donation.status === "delivered") return { error: "This donation was already delivered." };

  const problem = await providerProblem(providerId, loaded.storage);
  if (problem) return { error: problem };

  await db.update(schema.assignments).set({ foodProviderId: providerId }).where(eq(schema.assignments.id, loaded.assignment.id));
  await recordMatchDecision(suggestionId, donationId, providerId);
  refresh();
  return { ok: true };
}

/** Ask the load's destination whether it can take this food. Waits for the provider's answer on their page. */
export async function askDestination(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ donationId: id, autoFallThrough: z.literal("on").optional() }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request." };
  const loaded = await loadDonation(parsed.data.donationId);
  if (!loaded?.assignment?.foodProviderId) return { error: "Choose a destination first." };
  if (loaded.donation.status === "delivered") return { error: "This donation was already delivered." };

  const providerId = loaded.assignment.foodProviderId;
  const [latest] = (
    await db.select().from(schema.destinationRequests).where(and(eq(schema.destinationRequests.donationId, parsed.data.donationId), eq(schema.destinationRequests.foodProviderId, providerId)))
  ).sort((a, b) => b.id - a.id);
  if (latest && (latest.status === "waiting" || latest.status === "accepted")) return { error: latest.status === "waiting" ? "Already asked. Waiting for their answer." : "They already accepted." };

  const [donor] = await db.select().from(schema.donors).where(eq(schema.donors.id, loaded.donation.donorId));
  const [provider] = await db.select().from(schema.foodProviders).where(eq(schema.foodProviders.id, providerId));
  const expectedArrivalAt =
    donor && provider && (loaded.donation.status === "claimed" || loaded.donation.status === "picked_up")
      ? new Date(estimateArrival({ status: loaded.donation.status, pickupEnd: loaded.donation.pickupEnd.getTime() }, donor, provider, Date.now()))
      : null;
  await db.insert(schema.destinationRequests).values({ donationId: parsed.data.donationId, foodProviderId: providerId, expectedArrivalAt, autoFallThrough: parsed.data.autoFallThrough === "on" });
  after(() => notifyProviderAsked(parsed.data.donationId, providerId));
  refresh();
  return { ok: true };
}

/**
 * The destination hasn't answered in time, so the dispatcher passes the load to the next best one and asks it.
 * The old request is kept as "no_answer", which counts in that destination's response history.
 */
export async function askNextDestination(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ donationId: id }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request." };
  const { donationId } = parsed.data;
  const loaded = await loadDonation(donationId);
  if (!loaded?.assignment?.foodProviderId) return { error: "This load has no destination." };
  const { donation, assignment } = loaded;
  if (donation.status !== "claimed" && donation.status !== "picked_up") return { error: "This load isn't on its way." };

  const requests = await db.select().from(schema.destinationRequests).where(eq(schema.destinationRequests.donationId, donationId));
  const latest = requests.filter((r) => r.foodProviderId === assignment.foodProviderId).sort((a, b) => b.id - a.id)[0];
  const now = Date.now();
  if (latest?.status !== "waiting") return { error: "They've answered since you opened this page." };
  if (now < answerDueAt(latest.createdAt.getTime(), donation.safeBy.getTime())) return { error: "They still have time to answer." };

  const nextId = pickNextDestination(await loadBoard(), donationId, requests.map((r) => r.foodProviderId), now);
  if (!nextId) return { error: "No other destination can take this load. Choose one by hand, or call them." };
  const [donor] = await db.select().from(schema.donors).where(eq(schema.donors.id, donation.donorId));
  const [next] = await db.select().from(schema.foodProviders).where(eq(schema.foodProviders.id, nextId));
  if (!donor || !next) return { error: "Something went wrong finding the next destination." };

  // Only move on if the request is still unanswered at this moment.
  const closed = await db
    .update(schema.destinationRequests)
    .set({ status: "no_answer", respondedAt: new Date(now) })
    .where(and(eq(schema.destinationRequests.id, latest.id), eq(schema.destinationRequests.status, "waiting")))
    .returning({ id: schema.destinationRequests.id });
  if (!closed.length) return { error: "They've answered since you opened this page." };

  await db.update(schema.assignments).set({ foodProviderId: nextId }).where(eq(schema.assignments.id, assignment.id));
  await db.insert(schema.destinationRequests).values({
    donationId,
    foodProviderId: nextId,
    expectedArrivalAt: new Date(estimateArrival({ status: donation.status, pickupEnd: donation.pickupEnd.getTime() }, donor, next, now)),
    autoFallThrough: latest.autoFallThrough,
  });
  after(() => notifyProviderAsked(donationId, nextId));
  refresh();
  return { ok: true };
}

/** Alerts every driver who could take this load and hasn't been asked yet. */
export async function callDrivers(donationId: number): Promise<ActionState> {
  if (!Number.isInteger(donationId) || donationId <= 0) return { error: "Invalid request." };
  const board = await loadBoard();
  const donation = board.donations.find((d) => d.id === donationId);
  if (donation?.status !== "posted") return { error: "This load already has a driver." };

  const asked = new Set(donation.calls.map((c) => c.driverId));
  const drivers = eligibleDrivers(board, donation).filter((d) => !asked.has(d.id));
  if (!drivers.length) return { error: "There's nobody else to ask for this pickup window." };

  const rows = await db.insert(schema.driverCalls).values(drivers.map((d) => ({ donationId, driverId: d.id }))).returning({ id: schema.driverCalls.id });
  after(() => Promise.all(rows.map((r) => notifyHelpNeeded(r.id))));
  refresh();
  return { ok: true };
}

/** The dispatcher agrees to the later arrival time the destination offered. */
export async function acceptCounter(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ donationId: id }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request." };
  const loaded = await loadDonation(parsed.data.donationId);
  if (!loaded?.assignment?.foodProviderId) return { error: "This load has no destination." };

  const [latest] = (
    await db
      .select()
      .from(schema.destinationRequests)
      .where(and(eq(schema.destinationRequests.donationId, parsed.data.donationId), eq(schema.destinationRequests.foodProviderId, loaded.assignment.foodProviderId)))
  ).sort((a, b) => b.id - a.id);
  if (latest?.status !== "countered" || !latest.counterArrivalAt) return { error: "There's no offer to accept." };

  await db.update(schema.destinationRequests).set({ status: "accepted", expectedArrivalAt: latest.counterArrivalAt }).where(eq(schema.destinationRequests.id, latest.id));
  refresh();
  return { ok: true };
}

/** Move a donation forward one step: claimed to picked up, or picked up to delivered. */
export async function advanceDonation(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ donationId: id, to: z.enum(["picked_up", "delivered"]) }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request." };
  const { donationId, to } = parsed.data;

  const loaded = await loadDonation(donationId);
  if (!loaded) return { error: "Donation not found." };

  const expected = to === "picked_up" ? "claimed" : "picked_up";
  if (loaded.donation.status !== expected) return { error: "This donation isn't at the right step for that." };
  if (to === "delivered" && !loaded.assignment?.foodProviderId) return { error: "This load has no destination yet. Ask the dispatcher to choose where the food is going." };

  if (to === "delivered") {
    const providerId = loaded.assignment!.foodProviderId!;
    const [latest] = (
      await db.select().from(schema.destinationRequests).where(and(eq(schema.destinationRequests.donationId, donationId), eq(schema.destinationRequests.foodProviderId, providerId)))
    ).sort((a, b) => b.id - a.id);
    if (latest?.status === "declined") return { error: "The destination declined this load. A different destination needs to be chosen before it can be delivered." };
    if (latest?.status === "countered") return { error: "The destination asked for a later arrival time. Accept the new time or choose a different destination before it can be delivered." };
  }

  const now = new Date();
  await db
    .update(schema.donations)
    .set(to === "picked_up" ? { status: "picked_up", pickedUpAt: now } : { status: "delivered", deliveredAt: now })
    .where(eq(schema.donations.id, donationId));
  refresh();
  return { ok: true };
}
