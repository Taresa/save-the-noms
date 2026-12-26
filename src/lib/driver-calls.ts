import { checkAvailability } from "@/lib/availability";
import type { Board, DonationView } from "@/lib/queries";
import { overlappingBookings } from "@/lib/rules";

/** How soon a driver can say they'll start, in minutes from now. */
export const START_DELAYS_MIN = [0, 30, 60, 120] as const;

/** The time a driver would start: that many minutes from now, but not before the pickup window opens. */
export const startTime = (delayMin: number, pickupStart: number, now: number) => Math.max(pickupStart, now + delayMin * 60_000);

/**
 * Drivers worth asking for help with a load: they have a food handler card, their times cover at least part of the
 * pickup window, nothing they're booked for overlaps it, and there is a vehicle for the load that they may drive.
 */
export function eligibleDrivers(board: Board, donation: DonationView, now = Date.now()): Board["drivers"] {
  const window = { start: donation.pickupStart.getTime(), end: donation.pickupEnd.getTime() };
  // Nobody could answer once the window has closed.
  if (window.end < now) return [];
  const cold = (v: Board["vehicles"][number]) =>
    donation.storage === "frozen" ? v.freezer : donation.storage === "refrigerated" ? v.refrigerated || v.freezer : true;
  const fitting = board.vehicles.filter((v) => cold(v) && donation.totalLbs <= v.capacityLbs);
  const needsBoxTruck = fitting.length > 0 && fitting.every((v) => v.type === "box_truck");

  return board.drivers.filter((d) => {
    if (!d.foodHandlerCard || !d.schedule || (needsBoxTruck && !d.boxTruckQualified)) return false;
    const check = checkAvailability(window, d.schedule).kind;
    return (check === "ok" || check === "partial") && overlappingBookings(window, d.bookings, donation.id).length === 0;
  });
}
