import { db, schema } from "@/db";
import type { AvatarKey } from "@/db/schema";
import type { Availability } from "@/lib/availability";
import type { Booking } from "@/lib/rules";

type Donor = typeof schema.donors.$inferSelect;
// The picture lives on the driver's volunteer record.
type Driver = typeof schema.drivers.$inferSelect & { avatar: AvatarKey | null };
type Vehicle = typeof schema.vehicles.$inferSelect;
type Provider = typeof schema.foodProviders.$inferSelect;
type Item = typeof schema.donationItems.$inferSelect;
type DonationRow = typeof schema.donations.$inferSelect;
export type Storage = (typeof schema.STORAGE_TYPES)[number];

type RequestRow = typeof schema.destinationRequests.$inferSelect;

export type DonationView = DonationRow & {
  donor: Donor;
  items: Item[];
  totalLbs: number;
  storage: Storage; // strictest requirement across all items
  /** Newest request to the load's current destination, or null if the destination was never asked. */
  request: RequestRow | null;
  /** Other destinations that already declined this load, oldest first. */
  declinedBefore: { providerName: string; reason: string | null }[];
  unansweredBefore: string[];
  calls: (typeof schema.driverCalls.$inferSelect)[];
  assignment: { driver: Driver | null; vehicle: Vehicle | null; provider: Provider | null } | null;
};

export type Board = {
  donations: DonationView[];
  donors: Donor[];
  drivers: (Driver & { activePickups: number; bookings: Booking[]; schedule: Availability | null })[];
  vehicles: (Vehicle & { activePickups: number; bookings: Booking[] })[];
  providers: Provider[];
  requests: (typeof schema.destinationRequests.$inferSelect)[];
};

const STORAGE_RANK: Record<Storage, number> = { ambient: 0, refrigerated: 1, frozen: 2 };

export function strictestStorage(items: Pick<Item, "storageType">[]): Storage {
  return items.reduce<Storage>((acc, i) => (STORAGE_RANK[i.storageType] > STORAGE_RANK[acc] ? i.storageType : acc), "ambient");
}

/** Whether a vehicle or provider can handle a storage requirement. */
export function canStore(cap: { refrigerated?: boolean; freezer?: boolean; hasRefrigeration?: boolean; hasFreezer?: boolean }, need: Storage) {
  const fridge = cap.refrigerated ?? cap.hasRefrigeration ?? false;
  const freezer = cap.freezer ?? cap.hasFreezer ?? false;
  if (need === "frozen") return freezer;
  if (need === "refrigerated") return fridge || freezer;
  return true;
}

export async function loadBoard(): Promise<Board> {
  const [donations, items, donors, assignments, drivers, vehicles, providers, requests, volunteers, availabilityRows, calls] = await Promise.all([
    db.select().from(schema.donations),
    db.select().from(schema.donationItems),
    db.select().from(schema.donors),
    db.select().from(schema.assignments),
    db.select().from(schema.drivers),
    db.select().from(schema.vehicles),
    db.select().from(schema.foodProviders),
    db.select().from(schema.destinationRequests),
    db.select().from(schema.volunteers),
    db.select().from(schema.volunteerAvailability),
    db.select().from(schema.driverCalls),
  ]);
  const volunteerById = new Map(volunteers.map((v) => [v.id, v]));

  const donorById = new Map(donors.map((d) => [d.id, d]));
  const pictured = drivers.map((d) => ({ ...d, avatar: (d.volunteerId ? volunteerById.get(d.volunteerId)?.avatar : null) ?? null }));
  const driverById = new Map(pictured.map((d) => [d.id, d]));
  const vehicleById = new Map(vehicles.map((v) => [v.id, v]));
  const providerById = new Map(providers.map((p) => [p.id, p]));

  const views: DonationView[] = donations.map((d) => {
    const dItems = items.filter((i) => i.donationId === d.id);
    const a = assignments.find((x) => x.donationId === d.id);
    const request =
      requests
        .filter((r) => r.donationId === d.id && r.foodProviderId === a?.foodProviderId)
        .sort((x, y) => y.id - x.id)[0] ?? null;
    const declinedBefore = requests
      .filter((r) => r.donationId === d.id && r.status === "declined" && r.foodProviderId !== a?.foodProviderId)
      .sort((x, y) => x.id - y.id)
      .flatMap((r) => {
        const p = providerById.get(r.foodProviderId);
        return p ? [{ providerName: p.name, reason: r.declineReason }] : [];
      });
    const unansweredBefore = requests
      .filter((r) => r.donationId === d.id && r.status === "no_answer" && r.foodProviderId !== a?.foodProviderId)
      .sort((x, y) => x.id - y.id)
      .flatMap((r) => providerById.get(r.foodProviderId)?.name ?? []);
    return {
      ...d,
      request,
      declinedBefore,
      unansweredBefore,
      calls: calls.filter((c) => c.donationId === d.id),
      donor: donorById.get(d.donorId)!,
      items: dItems,
      totalLbs: dItems.reduce((sum, i) => sum + i.estimatedLbs, 0),
      storage: strictestStorage(dItems),
      assignment: a
        ? {
            driver: a.driverId ? driverById.get(a.driverId) ?? null : null,
            vehicle: a.vehicleId ? vehicleById.get(a.vehicleId) ?? null : null,
            provider: a.foodProviderId ? providerById.get(a.foodProviderId) ?? null : null,
          }
        : null,
    };
  });

  // Count of in-flight pickups per driver and vehicle, shown to help the dispatcher balance work.
  const activeIds = new Set(views.filter((v) => v.status === "claimed" || v.status === "picked_up").map((v) => v.id));
  const active = assignments.filter((a) => activeIds.has(a.donationId));

  // Pickups still ahead (claimed, not yet collected), used to warn when a new assignment would overlap one.
  const upcoming = views.filter((v) => v.status === "claimed");
  const bookingsFor = (match: (a: (typeof assignments)[number]) => boolean): Booking[] =>
    assignments
      .filter(match)
      .flatMap((a) => {
        const v = upcoming.find((u) => u.id === a.donationId);
        return v ? [{ donationId: v.id, donorName: v.donor.name, start: v.pickupStart.getTime(), end: v.pickupEnd.getTime() }] : [];
      });

  // A driver with no volunteer record has nothing to check, so no warning is shown for them.
  const availabilityFor = (volunteerId: number | null): Availability | null => {
    const v = volunteerId ? volunteerById.get(volunteerId) : undefined;
    if (!v) return null;
    return { active: v.active, unavailable: v.unavailable, windows: availabilityRows.filter((w) => w.volunteerId === v.id) };
  };

  return {
    donations: views,
    donors,
    requests,
    drivers: pictured.map((d) => ({ ...d, schedule: availabilityFor(d.volunteerId), activePickups: active.filter((a) => a.driverId === d.id).length, bookings: bookingsFor((a) => a.driverId === d.id) })),
    vehicles: vehicles.map((v) => ({ ...v, activePickups: active.filter((a) => a.vehicleId === v.id).length, bookings: bookingsFor((a) => a.vehicleId === v.id) })),
    // The warehouse is listed first because it is the usual fallback destination.
    providers: [...providers].sort((a, b) => Number(b.type === "warehouse") - Number(a.type === "warehouse")),
  };
}
