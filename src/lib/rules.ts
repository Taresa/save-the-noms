// Food safety timing used when a donation is posted. These are demo values, not health guidance.
export const SAFE_HOURS = { high: 10, medium: 36, low: 120 } as const;

type SafetyItem = { storageType: "ambient" | "refrigerated" | "frozen"; perishability: "high" | "medium" | "low" };

/** The time by which a donation should be delivered: the earliest limit across its items. Frozen food gets double. */
export function safeByFor(items: SafetyItem[], postedAtMs: number): number {
  const hours = Math.min(...items.map((i) => SAFE_HOURS[i.perishability] * (i.storageType === "frozen" ? 2 : 1)));
  return postedAtMs + hours * 3600_000;
}
