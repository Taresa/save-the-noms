import { WEEKDAYS, type VolunteerSkill } from "@/db/schema";
import { formatMinuteOfDay } from "@/lib/availability";
import { pacificParts, pacificToMs } from "@/lib/pacific";

export type Hours = { weekday: number; startMinute: number; endMinute: number };

/** Weekday (0 = Sunday) of a Pacific calendar date like "2026-12-22". */
export function weekdayOf(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** "08:30" for minutes after midnight, the format of <input type="time">. */
export const toTimeInput = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;

/** The start and end instants of a shift, read as Pacific wall-clock time. Null if the date is malformed. */
export function shiftWindow(shift: { date: string; startMinute: number; endMinute: number }): { start: number; end: number } | null {
  const start = pacificToMs(shift.date, toTimeInput(shift.startMinute));
  const end = pacificToMs(shift.date, toTimeInput(shift.endMinute));
  return start === null || end === null ? null : { start, end };
}

/** True when the shift sits fully inside one of that weekday's open-hours windows. */
export function withinOpenHours(shift: { date: string; startMinute: number; endMinute: number }, hours: Hours[]): boolean {
  const day = weekdayOf(shift.date);
  return hours.some((h) => h.weekday === day && h.startMinute <= shift.startMinute && shift.endMinute <= h.endMinute);
}

/** "Tuesday, Dec 22" for a Pacific date. */
export function formatShiftDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" });
}

export const formatShiftTime = (s: { startMinute: number; endMinute: number }) => `${formatMinuteOfDay(s.startMinute)} to ${formatMinuteOfDay(s.endMinute)}`;

/** Today's Pacific date, "2026-12-22". */
export const todayPacific = (nowMs: number) => pacificParts(nowMs).date;

/** True once a shift has finished. */
export function shiftIsOver(shift: { date: string; endMinute: number }, nowMs: number): boolean {
  const end = pacificToMs(shift.date, toTimeInput(shift.endMinute));
  return end !== null && end <= nowMs;
}

/** True once a shift's start time has passed. */
export function shiftHasStarted(shift: { date: string; startMinute: number }, nowMs: number): boolean {
  const start = pacificToMs(shift.date, toTimeInput(shift.startMinute));
  return start !== null && start <= nowMs;
}

export const openHoursSummary = (hours: Hours[]) => hours.map((h) => `${WEEKDAYS[h.weekday]} ${formatShiftTime(h)}`);

/** The kind of work for a shift, as it should read to a volunteer. */
export type { VolunteerSkill };
