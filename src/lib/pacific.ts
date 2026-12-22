// The whole app shows times in Pacific time (see formatTime in format.ts and the AI prompt), so the donor's
// date and time pickers mean Pacific wall-clock time too, whatever the donor's browser or the server uses.

const ZONE = "America/Los_Angeles";

const parts = new Intl.DateTimeFormat("en-US", {
  timeZone: ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function wallParts(ms: number) {
  const p = Object.fromEntries(parts.formatToParts(ms).map((x) => [x.type, x.value]));
  return { year: p.year, month: p.month, day: p.day, hour: p.hour, minute: p.minute, second: p.second };
}

/** The Pacific wall-clock reading of an instant, as if it were UTC. */
function wallAsUtc(ms: number): number {
  const w = wallParts(ms);
  return Date.UTC(+w.year, +w.month - 1, +w.day, +w.hour, +w.minute, +w.second);
}

/** "2026-12-20" and "08:30" for an instant, in Pacific time (the formats of <input type="date"> and "time">). */
export function pacificParts(ms: number): { date: string; time: string } {
  const w = wallParts(ms);
  return { date: `${w.year}-${w.month}-${w.day}`, time: `${w.hour}:${w.minute}` };
}

/** The instant for a Pacific date ("2026-12-20") and time ("08:30"), or null if either is malformed. */
export function pacificToMs(date: string, time: string): number | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const t = /^(\d{2}):(\d{2})$/.exec(time);
  if (!d || !t) return null;
  const [y, mo, day, h, mi] = [+d[1], +d[2], +d[3], +t[1], +t[2]];
  const guess = Date.UTC(y, mo - 1, day, h, mi);
  const check = new Date(guess);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== day || h > 23 || mi > 59) return null;
  // Subtract the zone's offset, then once more in case the first guess landed across a daylight-saving change.
  const first = guess - (wallAsUtc(guess) - guess);
  return guess - (wallAsUtc(first) - first);
}

export const roundUpTo15 = (ms: number) => Math.ceil(ms / 900_000) * 900_000;

/**
 * Starting values for the pickup pickers: the next quarter hour, with a three-hour window. The window stops at
 * 11:59 PM, because the pickers describe a single day.
 */
export function pickupDefaults(nowMs: number, windowMin = 180, readyInMin = 0): { date: string; from: string; to: string } {
  const start = roundUpTo15(nowMs + readyInMin * 60_000);
  const s = pacificParts(start);
  const e = pacificParts(start + windowMin * 60_000);
  return { date: s.date, from: s.time, to: e.date === s.date ? e.time : "23:59" };
}

/** Whole minutes since 1970-01-01 00:00 on the Pacific wall clock. Day number is this divided by 1440, and 0 was a Thursday. */
export function pacificWallMinutes(ms: number): number {
  return Math.floor(wallAsUtc(ms) / 60_000);
}
