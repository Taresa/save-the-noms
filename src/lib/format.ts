export function formatDuration(ms: number): string {
  const totalMin = Math.round(Math.abs(ms) / 60_000);
  if (totalMin < 1) return "<1m";
  if (totalMin < 60) return `${totalMin}m`;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h < 24) return m ? `${h}h ${m}m` : `${h}h`;
  const d = Math.floor(h / 24);
  return `${d}d ${h % 24}h`;
}

export function formatLbs(lbs: number): string {
  return `${Math.round(lbs).toLocaleString("en-US")} lbs`;
}

export function formatTime(d: Date): string {
  return d.toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles" });
}

export type Urgency = "overdue" | "critical" | "soon" | "ok";

/** How close a donation is to its safe-by time. */
export function urgency(safeBy: Date, now: number): Urgency {
  const left = safeBy.getTime() - now;
  if (left <= 0) return "overdue";
  if (left < 3 * 3600_000) return "critical";
  if (left < 8 * 3600_000) return "soon";
  return "ok";
}

export const STATUS_LABEL = {
  posted: "Posted",
  claimed: "Claimed",
  picked_up: "Picked up",
  delivered: "Delivered",
} as const;

export const STORAGE_LABEL = { ambient: "Ambient", refrigerated: "Refrigerated", frozen: "Frozen" } as const;
