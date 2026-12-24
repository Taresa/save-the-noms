import type { Board } from "@/lib/queries";
import { deliveryMiles } from "@/lib/reports";

/**
 * Figures Feed Spokane publishes (feedspokane.org/impact and its 2025 Annual Report, "Our Impact at a Glance"),
 * computed from delivered loads in this app, so staff could update the website or a report from the app instead of
 * tallying by hand. Definitions are deliberately plain and are included in every export, because Feed Spokane
 * doesn't say how it counts its own numbers.
 */

const DAY = 24 * 3600_000;
const WEEK = 7 * DAY;

export type Period = { key: string; label: string; start: number; end: number };

export type Metric = {
  metric: string;
  value: number;
  unit: string;
  siteLabel: string; // how feedspokane.org words it
  definition: string;
  shownOnSite: boolean;
};

export type MetricsReport = { generatedAt: number; period: Period; metrics: Metric[] };

export const FIXED_PERIODS = [
  { key: "last-7-days", label: "Last 7 days" },
  { key: "last-30-days", label: "Last 30 days" },
  { key: "last-12-months", label: "Last 12 months" },
  { key: "all", label: "All time" },
] as const;

// January 1, 00:00 in Spokane (Pacific, standard time) as a UTC timestamp. Close enough for yearly totals.
const yearStart = (year: number) => Date.UTC(year, 0, 1, 8);

export function isValidPeriodKey(key: string): boolean {
  if (FIXED_PERIODS.some((p) => p.key === key)) return true;
  return /^\d{4}$/.test(key) && Number(key) >= 2000 && Number(key) <= 2100;
}

export function resolvePeriod(key: string, now: number, firstDeliveryAt: number | null): Period {
  const fixed = FIXED_PERIODS.find((p) => p.key === key);
  if (key === "last-7-days") return { key, label: fixed!.label, start: now - 7 * DAY, end: now };
  if (key === "last-30-days") return { key, label: fixed!.label, start: now - 30 * DAY, end: now };
  if (key === "last-12-months") return { key, label: fixed!.label, start: now - 365 * DAY, end: now };
  if (/^\d{4}$/.test(key)) {
    const year = Number(key);
    // A year still in progress ends now, so the weekly average isn't spread over weeks that haven't happened.
    return { key, label: key, start: yearStart(year), end: Math.min(now, yearStart(year + 1) - 1) };
  }
  return { key: "all", label: "All time", start: firstDeliveryAt ?? now, end: now };
}

/** Calendar years that have at least one delivery, newest first. */
export function yearsWithDeliveries(board: Board): number[] {
  const years = new Set(board.donations.filter((d) => d.status === "delivered" && d.deliveredAt).map((d) => d.deliveredAt!.getUTCFullYear()));
  return [...years].sort((a, b) => b - a);
}

export function computeMetrics(board: Board, periodKey: string, now: number): MetricsReport {
  const delivered = board.donations.filter((d) => d.status === "delivered" && d.deliveredAt);
  const first = delivered.length ? Math.min(...delivered.map((d) => d.deliveredAt!.getTime())) : null;
  const period = resolvePeriod(isValidPeriodKey(periodKey) ? periodKey : "last-30-days", now, first);

  const inPeriod = delivered.filter((d) => d.deliveredAt!.getTime() >= period.start && d.deliveredAt!.getTime() <= period.end);
  const pounds = Math.round(inPeriod.reduce((s, d) => s + d.totalLbs, 0));
  const weeks = Math.max(1, (period.end - period.start) / WEEK);

  const donors = new Set(inPeriod.map((d) => d.donor.id));
  const foodBanks = new Set(inPeriod.flatMap((d) => (d.assignment?.provider && d.assignment.provider.type !== "warehouse" ? [d.assignment.provider.id] : [])));
  const vehicles = new Set(inPeriod.flatMap((d) => (d.assignment?.vehicle ? [d.assignment.vehicle.id] : [])));

  const agencies = inPeriod.flatMap((d) => (d.assignment?.provider && d.assignment.provider.type !== "warehouse" ? [d.assignment.provider] : []));
  const counties = new Set(agencies.map((p) => p.county));
  const ruralPounds = Math.round(inPeriod.reduce((s, d) => s + (d.assignment?.provider?.rural ? d.totalLbs : 0), 0));
  const miles = Math.round(inPeriod.reduce((s, d) => s + (deliveryMiles(d)?.miles ?? 0), 0));

  const metrics: Metric[] = [
    {
      metric: "pounds_rescued",
      value: pounds,
      unit: "lbs",
      siteLabel: "Pounds of food rescued",
      definition: "Estimated weight of every load marked delivered in the period, including loads delivered to the warehouse. Weights are the donors' or dispatchers' estimates, not scale weights.",
      shownOnSite: true,
    },
    {
      metric: "average_pounds_per_week",
      value: Math.round(pounds / weeks),
      unit: "lbs per week",
      siteLabel: "Average pounds of food rescued each week",
      definition: `Pounds rescued divided by the weeks in the period (${weeks.toFixed(1)}, never fewer than 1).`,
      shownOnSite: true,
    },
    {
      metric: "food_donor_locations",
      value: donors.size,
      unit: "donors",
      siteLabel: "Food donor locations",
      definition: "Donors with at least one load marked delivered in the period. Donors are counted once, however many loads they gave.",
      shownOnSite: true,
    },
    {
      metric: "community_agencies_served",
      value: foodBanks.size,
      unit: "agencies",
      siteLabel: "Community agencies served",
      definition:
        "Food providers (food banks, meal sites and other nonprofits) that received at least one delivered load in the period. The warehouse is not counted: it is Feed Spokane's own site. The annual report splits agencies into 'served weekly' and 'supplemental support' without saying how; this app can't reproduce that split.",
      shownOnSite: true,
    },
    {
      metric: "vehicles_used",
      value: vehicles.size,
      unit: "vehicles",
      siteLabel: "Rescue fleet (vans)",
      definition: "Vehicles that carried at least one delivered load in the period. The annual report gives the size of the fleet (3 vans), not a per-period count, and the app's vehicle list can include a box truck.",
      shownOnSite: true,
    },
    {
      metric: "miles_driven",
      value: miles,
      unit: "miles",
      siteLabel: "Miles driven",
      definition:
        "Miles for loads delivered in the period: what the driver entered, or else the straight line from donor to destination. It leaves out road distance in estimates, the drive to the pickup and the drive back.",
      shownOnSite: true,
    },
    {
      metric: "counties_served",
      value: counties.size,
      unit: "counties",
      siteLabel: "Counties served",
      definition: "Counties of the food providers (not the warehouse) that received a delivered load in the period. Each provider sets its own county, which starts as Spokane.",
      shownOnSite: true,
    },
    {
      metric: "rural_pounds",
      value: ruralPounds,
      unit: "lbs",
      siteLabel: "Pounds delivered to rural areas",
      definition: "Estimated pounds delivered to food providers that say they serve a rural area.",
      shownOnSite: true,
    },
    {
      metric: "deliveries_completed",
      value: inPeriod.length,
      unit: "deliveries",
      siteLabel: "",
      definition: "Loads marked delivered in the period. Not shown on the website; included for context.",
      shownOnSite: false,
    },
  ];

  return { generatedAt: now, period, metrics };
}

const COLUMNS = ["metric", "value", "unit", "period", "periodStart", "periodEnd", "siteLabel", "definition", "shownOnSite"] as const;

function cell(v: string | number | boolean): string {
  const s = String(v);
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

export function toCsv(report: MetricsReport): string {
  const day = (t: number) => new Date(t).toISOString().slice(0, 10);
  const rows = report.metrics.map((m) =>
    [m.metric, m.value, m.unit, report.period.label, day(report.period.start), day(report.period.end), m.siteLabel, m.definition, m.shownOnSite].map(cell).join(","),
  );
  return [COLUMNS.join(","), ...rows].join("\r\n") + "\r\n";
}

/** Figures Feed Spokane publishes that this app can't produce, so nobody expects them from the export. */
export const NOT_AVAILABLE = [
  "Individuals served (the app records which food provider received a load, not how many people it served)",
  "The website's volunteer count (volunteer hours are in the dispatcher's volunteer hours report instead, which counts shifts attended plus self-reported hours)",
  "Hunger and food-waste statistics for the region, and financial figures (outside sources, not delivery data)",
] as const;
