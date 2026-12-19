// Kept apart from draft.ts so client components can import the labels without pulling in the Anthropic SDK.
export const DRAFT_KINDS = ["donor_pickup", "destination_delivery", "driver_brief"] as const;
export type DraftKind = (typeof DRAFT_KINDS)[number];

export const DRAFT_LABEL: Record<DraftKind, string> = {
  donor_pickup: "Pickup confirmation to donor",
  destination_delivery: "Delivery notice to destination",
  driver_brief: "Driver brief",
};
