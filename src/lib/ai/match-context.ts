import { milesBetween } from "@/lib/geo";
import { canStore, type Board } from "@/lib/queries";
import type { MatchRequest } from "@/lib/ai/match";

const WEEK_MS = 7 * 24 * 3600_000;

/**
 * Builds what the matcher sees for one donation: the donation, and only the destinations that can hold the
 * food at the right temperature. Distance and recent volume are computed here so the model never does arithmetic.
 */
export function buildMatchRequest(board: Board, donationId: number, nowMs: number): MatchRequest | null {
  const d = board.donations.find((x) => x.id === donationId);
  if (!d) return null;

  // Volume each destination has been given in the last week, counting loads already on their way.
  const received = new Map<number, number>();
  for (const other of board.donations) {
    const p = other.assignment?.provider;
    if (!p || other.status === "posted") continue;
    const at = (other.deliveredAt ?? other.claimedAt)?.getTime() ?? 0;
    if (nowMs - at > WEEK_MS) continue;
    received.set(p.id, (received.get(p.id) ?? 0) + other.totalLbs);
  }

  return {
    donorName: d.donor.name,
    donorArea: d.donor.area,
    totalLbs: d.totalLbs,
    storage: d.storage,
    hoursUntilUnsafe: Math.max(0, (d.safeBy.getTime() - nowMs) / 3600_000),
    items: d.items.map((i) => ({
      description: i.description,
      quantity: i.quantity,
      unit: i.unit,
      estimatedLbs: Math.round(i.estimatedLbs),
      storageType: i.storageType,
      perishability: i.perishability,
    })),
    candidates: board.providers
      .filter((p) => canStore(p, d.storage))
      .map((p) => ({
        id: p.id,
        name: p.name,
        type: p.type,
        area: p.area,
        miles: milesBetween(d.donor, p),
        weeklyCapacityLbs: p.weeklyCapacityLbs,
        lbsReceivedLast7Days: Math.round(received.get(p.id) ?? 0),
        acceptsPrepared: p.acceptsPrepared,
        hasRefrigeration: p.hasRefrigeration,
        hasFreezer: p.hasFreezer,
        needProfile: p.needProfile,
      })),
  };
}
