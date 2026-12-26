/**
 * How each food provider has been answering requests, and what that does to the order of destination suggestions.
 * Plain code on purpose: the model never sees this, so the dispatcher can read exactly why a place moved.
 */

export const HISTORY_DAYS = 90;
export const MIN_REQUESTS = 3; // fewer than this is too little to judge anyone by
export const DECLINE_SHARE = 0.5;
export const SLOW_MINUTES = 60;
export const MISSED_SHARE = 0.5;

const DAY = 24 * 3600_000;

export type RequestRecord = { donationId: number; foodProviderId: number; status: string; createdAt: Date; respondedAt: Date | null };

export type ResponseFlags = {
  /** How many things count against them: 0, 1 or 2. */
  count: number;
  note: string;
};

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

const duration = (minutes: number) => (minutes < 90 ? `${Math.round(minutes)} minutes` : `${Math.round(minutes / 60)} hours`);

/**
 * Flags by provider id. `stillAsking` holds "donationId:providerId" for loads that are still headed there, so a
 * request left unanswered counts as slow only while the provider could still have answered it.
 */
export function responseFlags(requests: RequestRecord[], stillAsking: Set<string>, nowMs: number): Map<number, ResponseFlags> {
  const byProvider = new Map<number, { declined: boolean; missed: boolean; minutes: number }[]>();
  for (const r of requests) {
    if (nowMs - r.createdAt.getTime() > HISTORY_DAYS * DAY) continue;
    let minutes: number;
    if (r.status === "waiting") {
      minutes = (nowMs - r.createdAt.getTime()) / 60_000;
      // A request only just sent says nothing yet.
      if (minutes < SLOW_MINUTES || !stillAsking.has(`${r.donationId}:${r.foodProviderId}`)) continue;
    } else {
      if (!r.respondedAt) continue;
      minutes = Math.max(0, (r.respondedAt.getTime() - r.createdAt.getTime()) / 60_000);
    }
    const list = byProvider.get(r.foodProviderId) ?? [];
    list.push({ declined: r.status === "declined", missed: r.status === "no_answer", minutes });
    byProvider.set(r.foodProviderId, list);
  }

  const flags = new Map<number, ResponseFlags>();
  for (const [providerId, list] of byProvider) {
    if (list.length < MIN_REQUESTS) continue;
    const declined = list.filter((r) => r.declined).length;
    const missed = list.filter((r) => r.missed).length;
    // How long they take when they do answer. A request the dispatcher gave up on has no answer time.
    const answered = list.filter((r) => !r.missed);
    const typical = answered.length ? median(answered.map((r) => r.minutes)) : 0;
    const notes: string[] = [];
    if (declined / list.length >= DECLINE_SHARE) notes.push(`declined ${declined} of its last ${list.length} requests`);
    if (missed / list.length >= MISSED_SHARE) notes.push(`didn't answer ${missed} of its last ${list.length} requests in time`);
    else if (typical >= SLOW_MINUTES) notes.push(`usually takes ${duration(typical)} to answer`);
    if (notes.length) flags.set(providerId, { count: notes.length, note: notes.join(" and ") });
  }
  return flags;
}

/** Moves each flagged entry down about one place per flag. Nothing is removed. */
export function demote<T>(ranked: T[], flagsOf: (item: T) => number): T[] {
  return ranked
    .map((item, i) => ({ item, key: i + 1.5 * flagsOf(item) }))
    .sort((a, b) => a.key - b.key)
    .map((x) => x.item);
}
