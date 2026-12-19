import { formatLbs, formatTime } from "@/lib/format";
import type { Board } from "@/lib/queries";
import type { DraftFacts, DraftKind } from "@/lib/ai/draft";

export type DraftContext = { ok: true; facts: DraftFacts } | { ok: false; error: string };

/**
 * Gathers the facts for one message from the board. Everything the draft states comes from here, already
 * formatted (Pacific time, pounds), so the model copies instead of computing. Also decides when a draft makes
 * sense: nothing is drafted until the donation has been claimed and the needed person is known.
 */
export function buildDraftFacts(board: Board, donationId: number, kind: DraftKind): DraftContext {
  const d = board.donations.find((x) => x.id === donationId);
  if (!d) return { ok: false, error: "Donation not found." };
  if (d.status === "posted" || d.status === "delivered") {
    return { ok: false, error: "Messages can be drafted once a donation is claimed and before it is delivered." };
  }

  const a = d.assignment;
  const driver = a?.driver ?? null;
  const provider = a?.provider ?? null;

  if (!driver) return { ok: false, error: "Assign a driver first." };
  if (kind === "destination_delivery" && !provider) return { ok: false, error: "Choose a destination first." };

  const pickupWindow = { start: formatTime(d.pickupStart), end: formatTime(d.pickupEnd) };
  const deliverBy = formatTime(d.safeBy);
  const totalWeight = formatLbs(d.totalLbs);

  const donorContact = { name: d.donor.contactName, role: null, organization: d.donor.name, phone: d.donor.contactPhone, email: d.donor.contactEmail };
  const to =
    kind === "donor_pickup"
      ? donorContact
      : kind === "destination_delivery"
        ? { name: provider!.contactName, role: provider!.contactRole, organization: provider!.name, phone: provider!.contactPhone, email: provider!.contactEmail }
        : { name: driver.name, role: null, organization: null, phone: driver.phone, email: driver.email };

  const mustMention =
    kind === "donor_pickup"
      ? [pickupWindow.start, pickupWindow.end, driver.name]
      : kind === "destination_delivery"
        ? [deliverBy, driver.name, totalWeight]
        : [pickupWindow.start, deliverBy, d.donor.name, d.donor.contactPhone];

  return {
    ok: true,
    facts: {
      kind,
      to,
      donor: { name: d.donor.name, area: d.donor.area, contactName: d.donor.contactName, contactPhone: d.donor.contactPhone, notes: d.donor.notes },
      destination: provider
        ? { name: provider.name, area: provider.area, contactName: provider.contactName, contactRole: provider.contactRole, contactPhone: provider.contactPhone }
        : null,
      driver: { name: driver.name, phone: driver.phone },
      vehicle: a?.vehicle?.name ?? null,
      items: d.items.map((i) => ({ description: i.description, quantity: i.quantity, unit: i.unit, storage: i.storageType })),
      totalWeight,
      strictestStorage: d.storage,
      pickupWindow,
      deliverBy,
      status: d.status,
      mustMention,
    },
  };
}
