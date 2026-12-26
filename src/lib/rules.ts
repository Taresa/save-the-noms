import { milesBetween } from "@/lib/geo";

// Food safety timing used when a donation is posted. These are demo values, not health guidance.
export const SAFE_HOURS = { high: 10, medium: 36, low: 120 } as const;

type SafetyItem = { storageType: "ambient" | "refrigerated" | "frozen"; perishability: "high" | "medium" | "low" };

/** The time by which a donation should be delivered: the earliest limit across its items. Frozen food gets double. */
export function safeByFor(items: SafetyItem[], postedAtMs: number): number {
  const hours = Math.min(...items.map((i) => SAFE_HOURS[i.perishability] * (i.storageType === "frozen" ? 2 : 1)));
  return postedAtMs + hours * 3600_000;
}

export type Booking = { donationId: number; donorName: string; start: number; end: number };

/** Bookings whose pickup window overlaps the given one. Windows that only touch at an endpoint don't overlap. */
export function overlappingBookings(window: { start: number; end: number }, bookings: Booking[], ignoreDonationId?: number): Booking[] {
  return bookings.filter((b) => b.donationId !== ignoreDonationId && b.start < window.end && window.start < b.end);
}

const DRIVE_MPH = 30; // average city speed, demo value
const ROAD_FACTOR = 1.3; // roads are longer than the straight line
const LOADING_MIN = 15;

/**
 * Rough time the load reaches a destination, as a timestamp. Plain arithmetic, not a model: before pickup it assumes
 * the driver collects at the end of the pickup window (the latest case), then adds loading time and drive time.
 * It's an estimate for planning, and is shown that way.
 */
export function estimateArrival(
  load: { status: "claimed" | "picked_up"; pickupEnd: number },
  donor: { lat: number; lng: number },
  provider: { lat: number; lng: number },
  now: number,
): number {
  const leaves = load.status === "picked_up" ? now : Math.max(now, load.pickupEnd) + LOADING_MIN * 60_000;
  const driveMs = ((milesBetween(donor, provider) * ROAD_FACTOR) / DRIVE_MPH) * 3600_000;
  const fiveMin = 5 * 60_000;
  return Math.ceil((leaves + driveMs) / fiveMin) * fiveMin;
}

// How long a destination gets to answer before the dispatch board flags it.
const MAX_WAIT_MIN = 30;
const MIN_WAIT_MIN = 5;

/**
 * When a request counts as unanswered: 30 minutes after asking, or sooner when the food has little safe time left
 * (a quarter of what was left when asked), but never under 5 minutes.
 */
export function answerDueAt(askedAt: number, safeBy: number): number {
  const quarter = (safeBy - askedAt) / 4;
  return askedAt + Math.min(MAX_WAIT_MIN * 60_000, Math.max(MIN_WAIT_MIN * 60_000, quarter));
}
