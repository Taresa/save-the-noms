import type { AvatarKey } from "@/db/schema";
import { pacificToMs } from "@/lib/pacific";

export type Period = { from: string; to: string };

const isDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && pacificToMs(d, "00:00") !== null;

/** Moves a "2026-12-22" date by whole days. Calendar arithmetic only, so daylight saving can't shift it. */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** The period from the URL, or the last 30 days. `error` says what was wrong with what was typed. */
export function parsePeriod(from: string | undefined, to: string | undefined, today: string): Period & { error?: string } {
  const fallback = { from: addDays(today, -29), to: today };
  if (!from && !to) return fallback;
  if (!from || !to || !isDate(from) || !isDate(to)) return { ...fallback, error: "Choose a start date and an end date." };
  if (to < from) return { ...fallback, error: "The end date has to be on or after the start date." };
  if (addDays(from, 731) < to) return { ...fallback, error: "Choose a period of two years or less." };
  return { from, to };
}

type Volunteer = { id: number; name: string; email: string; phone: string; active: boolean; isLead: boolean; avatar?: AvatarKey | null };
type Shift = { id: number; date: string; startMinute: number; endMinute: number; workType: string };
type ShiftRow = { shiftId: number; volunteerId: number; status: string; attendance: string | null };
type Extra = { id: number; volunteerId: number; date: string; minutes: number; note: string | null; reportedBy: string };

export type HoursRow = {
  volunteer: Volunteer;
  shifts: number;
  shiftMinutes: number;
  extraMinutes: number;
  noShows: number;
  totalMinutes: number;
};

export type HoursReport = {
  period: Period;
  rows: HoursRow[];
  totals: { shiftMinutes: number; extraMinutes: number; totalMinutes: number; volunteers: number; shifts: number; noShows: number };
};

const inPeriod = (date: string, p: Period) => date >= p.from && date <= p.to;

/**
 * Hours for a period. A shift counts only when the volunteer accepted it and the dispatcher marked them as showing
 * up, and it counts at the shift's full length. Hours reported outside shifts are added and kept separate, because
 * nobody confirmed them. Everyone is listed, including people with no hours, except deactivated people with no activity.
 */
export function computeHours(volunteers: Volunteer[], shifts: Shift[], rows: ShiftRow[], extras: Extra[], period: Period): HoursReport {
  const shiftById = new Map(shifts.map((s) => [s.id, s]));
  const out: HoursRow[] = volunteers.map((volunteer) => {
    let count = 0;
    let shiftMinutes = 0;
    let noShows = 0;
    for (const r of rows) {
      if (r.volunteerId !== volunteer.id || r.status !== "accepted") continue;
      const shift = shiftById.get(r.shiftId);
      if (!shift || !inPeriod(shift.date, period)) continue;
      if (r.attendance === "showed") {
        count++;
        shiftMinutes += shift.endMinute - shift.startMinute;
      } else if (r.attendance === "no_show") noShows++;
    }
    const extraMinutes = extras.filter((e) => e.volunteerId === volunteer.id && inPeriod(e.date, period)).reduce((sum, e) => sum + e.minutes, 0);
    return { volunteer, shifts: count, shiftMinutes, extraMinutes, noShows, totalMinutes: shiftMinutes + extraMinutes };
  });
  const listed = out
    .filter((r) => r.volunteer.active || r.totalMinutes > 0 || r.noShows > 0)
    .sort((a, b) => b.totalMinutes - a.totalMinutes || a.volunteer.name.localeCompare(b.volunteer.name));
  const sum = (f: (r: HoursRow) => number) => listed.reduce((s, r) => s + f(r), 0);
  return {
    period,
    rows: listed,
    totals: {
      shiftMinutes: sum((r) => r.shiftMinutes),
      extraMinutes: sum((r) => r.extraMinutes),
      totalMinutes: sum((r) => r.totalMinutes),
      volunteers: listed.filter((r) => r.totalMinutes > 0).length,
      shifts: sum((r) => r.shifts),
      noShows: sum((r) => r.noShows),
    },
  };
}

/** 150 minutes as "2.5", for tables and CSV. */
export const hoursOf = (minutes: number) => String(Math.round((minutes / 60) * 100) / 100);

/**
 * One CSV field. Names are typed by visitors, so a value that starts with = + - or @ is prefixed with an apostrophe
 * to stop a spreadsheet running it as a formula.
 */
export function cell(v: string | number | boolean): string {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s) && typeof v === "string") s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

export function hoursCsv(report: HoursReport): string {
  const header = ["Volunteer", "Email", "Phone", "Lead", "Shifts worked", "Shift hours", "Self-reported hours", "Total hours", "No-shows", "Period start", "Period end"];
  const lines = report.rows.map((r) =>
    [r.volunteer.name, r.volunteer.email, r.volunteer.phone, r.volunteer.isLead ? "yes" : "no", r.shifts, hoursOf(r.shiftMinutes), hoursOf(r.extraMinutes), hoursOf(r.totalMinutes), r.noShows, report.period.from, report.period.to].map(cell).join(","),
  );
  const t = report.totals;
  lines.push(["Total", "", "", "", t.shifts, hoursOf(t.shiftMinutes), hoursOf(t.extraMinutes), hoursOf(t.totalMinutes), t.noShows, report.period.from, report.period.to].map(cell).join(","));
  return [header.join(","), ...lines].join("\r\n") + "\r\n";
}

export type VolunteerStats = {
  /** The most recent shift they were marked as showing up for. */
  last: { date: string; minutes: number } | null;
  monthMinutes: number;
  yearMinutes: number;
  allMinutes: number;
};

/**
 * What the dispatcher wants to know before picking someone: when they last worked a shift and how long it was, and
 * their hours this month, this year and ever. Counts attended shifts plus self-reported hours, like the report.
 * Month and year are the Pacific calendar month and year of `today`.
 */
export function volunteerStats(volunteerId: number, shifts: Shift[], rows: ShiftRow[], extras: Extra[], today: string): VolunteerStats {
  const shiftById = new Map(shifts.map((s) => [s.id, s]));
  const worked = rows
    .filter((r) => r.volunteerId === volunteerId && r.status === "accepted" && r.attendance === "showed")
    .flatMap((r) => {
      const s = shiftById.get(r.shiftId);
      return s ? [{ date: s.date, startMinute: s.startMinute, minutes: s.endMinute - s.startMinute }] : [];
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.startMinute - a.startMinute);
  const entries = [...worked, ...extras.filter((e) => e.volunteerId === volunteerId).map((e) => ({ date: e.date, minutes: e.minutes }))];
  const sumWhere = (prefix: string) => entries.filter((e) => e.date.startsWith(prefix)).reduce((n, e) => n + e.minutes, 0);
  return {
    last: worked[0] ? { date: worked[0].date, minutes: worked[0].minutes } : null,
    monthMinutes: sumWhere(today.slice(0, 7)),
    yearMinutes: sumWhere(today.slice(0, 4)),
    allMinutes: entries.reduce((n, e) => n + e.minutes, 0),
  };
}
