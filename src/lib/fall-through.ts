import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { buildMatchRequest } from "@/lib/ai/match-context";
import { sampleMatches } from "@/lib/ai/match-sample";
import { boardResponseFlags } from "@/lib/board-history";
import { loadBoard, type Board } from "@/lib/queries";
import { estimateArrival } from "@/lib/rules";

type RequestRow = typeof schema.destinationRequests.$inferSelect;

/**
 * The next-best destination for a load by the rules-based ranking (the same code as the sample matcher: storage,
 * prepared-food rule, need words, room, distance, response history), skipping destinations already asked. Plain code on purpose:
 * it runs inside a provider's click, so it must be instant, free and predictable. Returns null when none is left.
 */
export function pickNextDestination(board: Board, donationId: number, askedProviderIds: number[], nowMs: number): number | null {
  const request = buildMatchRequest(board, donationId, nowMs);
  if (!request) return null;
  const result = sampleMatches(
    { ...request, candidates: request.candidates.filter((c) => !askedProviderIds.includes(c.id)) },
    boardResponseFlags(board, nowMs),
  );
  return result.ok ? result.suggestions[0].providerId : null;
}

/**
 * Called after a destination declines a request the dispatcher marked for automatic fall-through. Moves the load
 * to the next destination and asks it, carrying the setting forward so the chain continues if that one declines.
 * Returns the new provider's id, or null if nothing changed (stale request, delivered load, or nobody left).
 */
export async function fallThrough(declined: RequestRow): Promise<number | null> {
  const [assignment] = await db.select().from(schema.assignments).where(eq(schema.assignments.donationId, declined.donationId));
  // If the dispatcher already changed the destination by hand, this decline is old news.
  if (!assignment || assignment.foodProviderId !== declined.foodProviderId) return null;
  const [donation] = await db.select().from(schema.donations).where(eq(schema.donations.id, declined.donationId));
  if (!donation || (donation.status !== "claimed" && donation.status !== "picked_up")) return null;

  const asked = (await db.select().from(schema.destinationRequests).where(eq(schema.destinationRequests.donationId, declined.donationId))).map((r) => r.foodProviderId);
  const now = Date.now();
  const nextId = pickNextDestination(await loadBoard(), declined.donationId, asked, now);
  if (!nextId) return null;

  const [donor] = await db.select().from(schema.donors).where(eq(schema.donors.id, donation.donorId));
  const [next] = await db.select().from(schema.foodProviders).where(eq(schema.foodProviders.id, nextId));
  if (!donor || !next) return null;

  await db.update(schema.assignments).set({ foodProviderId: nextId }).where(eq(schema.assignments.id, assignment.id));
  await db.insert(schema.destinationRequests).values({
    donationId: declined.donationId,
    foodProviderId: nextId,
    expectedArrivalAt: new Date(estimateArrival({ status: donation.status, pickupEnd: donation.pickupEnd.getTime() }, donor, next, now)),
    autoFallThrough: true,
    autoAsked: true,
  });
  return nextId;
}
