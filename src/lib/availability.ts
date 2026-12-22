import { WEEKDAYS } from "@/db/schema";
import { pacificWallMinutes } from "@/lib/pacific";

/** One weekly recurring time a volunteer can help. weekday 0 is Sunday; minutes count from midnight, Pacific. */
export type AvailabilityWindow = { weekday: number; startMinute: number; endMinute: number };

export type Availability = {
  active: boolean;
  /** The volunteer marked themselves "not available right now". */
  unavailable: boolean;
  windows: AvailabilityWindow[];
};

export type AvailabilityCheck =
  | { kind: "ok" }
  | { kind: "inactive" }
  | { kind: "paused" }
  | { kind: "no-times" } // nothing entered, so the app can't tell
  | { kind: "outside" } // none of the window falls in their times
  | { kind: "partial"; covered: string }; // only part of it does, e.g. "3:00 PM to 4:30 PM"

const DAY = 1440;
// Day 0 of the epoch, 1970-01-01, was a Thursday (weekday 4).
const weekdayOfDay = (day: number) => (((day + 4) % 7) + 7) % 7;

/** "8:00 AM" for a count of minutes after midnight. */
export function formatMinuteOfDay(minute: number): string {
  const h = Math.floor(minute / 60) % 24;
  const m = minute % 60;
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/**
 * Whether a volunteer's times cover a pickup window. Plain arithmetic, no model. The window is read as Pacific
 * wall-clock time, so a window that crosses midnight is split by day and each part is matched to that weekday.
 * Advisory: the dispatcher can still assign, because plans change and a volunteer may say yes anyway.
 */
export function checkAvailability(window: { start: number; end: number }, a: Availability): AvailabilityCheck {
  if (!a.active) return { kind: "inactive" };
  if (a.unavailable) return { kind: "paused" };
  if (a.windows.length === 0) return { kind: "no-times" };

  const start = pacificWallMinutes(window.start);
  const end = pacificWallMinutes(window.end);
  if (end <= start) return { kind: "ok" };

  const covered: [number, number][] = [];
  for (let day = Math.floor(start / DAY); day <= Math.floor((end - 1) / DAY); day++) {
    for (const w of a.windows) {
      if (w.weekday !== weekdayOfDay(day)) continue;
      const lo = Math.max(start, day * DAY + w.startMinute);
      const hi = Math.min(end, day * DAY + w.endMinute);
      if (hi > lo) covered.push([lo, hi]);
    }
  }
  if (covered.length === 0) return { kind: "outside" };

  // Merge overlaps so the same minutes aren't counted twice.
  covered.sort((x, y) => x[0] - y[0]);
  const merged: [number, number][] = [];
  for (const [lo, hi] of covered) {
    const last = merged[merged.length - 1];
    if (last && lo <= last[1]) last[1] = Math.max(last[1], hi);
    else merged.push([lo, hi]);
  }
  if (merged.length === 1 && merged[0][0] === start && merged[0][1] === end) return { kind: "ok" };
  const spans = merged.map(([lo, hi]) => `${formatMinuteOfDay(lo % DAY)} to ${formatMinuteOfDay(hi % DAY)}`);
  return { kind: "partial", covered: spans.join(" and ") };
}

/** The sentence the dispatcher sees, or null when there is nothing to warn about. */
export function availabilityWarning(name: string, check: AvailabilityCheck, what = "pickup window"): string | null {
  switch (check.kind) {
    case "ok":
      return null;
    case "inactive":
      return `${name} is no longer an active volunteer.`;
    case "paused":
      return `${name} has marked themselves not available right now.`;
    case "no-times":
      return `${name} hasn't entered when they're available, so their availability can't be checked.`;
    case "outside":
      return `${name} isn't available during this ${what}.`;
    case "partial":
      return `${name} is only available for part of this ${what} (${check.covered}).`;
  }
}

/** "Mon–Fri 8:00 AM–12:00 PM; Sat 9:00 AM–1:00 PM", grouping weekdays that share the same hours. */
export function summarizeAvailability(windows: AvailabilityWindow[]): string {
  if (windows.length === 0) return "no times entered";
  const byHours = new Map<string, number[]>();
  for (const w of [...windows].sort((a, b) => monFirst(a.weekday) - monFirst(b.weekday) || a.startMinute - b.startMinute)) {
    const key = `${formatMinuteOfDay(w.startMinute)}–${formatMinuteOfDay(w.endMinute)}`;
    byHours.set(key, [...(byHours.get(key) ?? []), w.weekday]);
  }
  return [...byHours]
    .map(([hours, days]) => `${runs(days)} ${hours}`)
    .join("; ");
}

const short = (d: number) => WEEKDAYS[d].slice(0, 3);
/** Position in a week that starts on Monday, so Sunday sorts last. */
const monFirst = (d: number) => (d + 6) % 7;

/** [1,2,3,4,5] becomes "Mon–Fri"; [2,4] becomes "Tue, Thu". */
function runs(days: number[]): string {
  const unique = [...new Set(days)].sort((a, b) => monFirst(a) - monFirst(b));
  const out: string[] = [];
  for (let i = 0; i < unique.length; ) {
    let j = i;
    while (j + 1 < unique.length && monFirst(unique[j + 1]) === monFirst(unique[j]) + 1) j++;
    out.push(j - i >= 2 ? `${short(unique[i])}–${short(unique[j])}` : unique.slice(i, j + 1).map(short).join(", "));
    i = j + 1;
  }
  return out.join(", ");
}
