import { cell, type Period } from "@/lib/hours";
import { milesBetween } from "@/lib/geo";
import { pacificParts } from "@/lib/pacific";
import type { Board, DonationView } from "@/lib/queries";

/** Miles for one delivery: what the driver entered, or else the straight line from donor to destination. */
export function deliveryMiles(d: DonationView): { miles: number; estimated: boolean } | null {
  if (d.miles !== null) return { miles: d.miles, estimated: false };
  const provider = d.assignment?.provider;
  return provider ? { miles: Math.round(milesBetween(d.donor, provider) * 10) / 10, estimated: true } : null;
}

/** Which organizations a report covers: all donors, all food providers, or one of either. */
export type Scope = { kind: "donor" | "provider"; id: number | null };

/** Reads "donor", "provider", "donor:3" or "provider:5" from the URL. Anything else means all food providers. */
export function parseScope(raw: string | undefined): Scope {
  const match = /^(donor|provider)(?::(\d+))?$/.exec(raw ?? "");
  if (!match) return { kind: "provider", id: null };
  return { kind: match[1] as Scope["kind"], id: match[2] ? Number(match[2]) : null };
}

export type DeliveryLine = {
  id: number;
  date: string; // Pacific calendar day delivered
  donor: string;
  provider: string;
  items: string;
  lbs: number;
  miles: number | null;
  milesEstimated: boolean;
  confirmed: boolean;
};

export type OrganizationTotal = { id: number; name: string; deliveries: number; lbs: number; miles: number };

export type DeliveryReport = {
  scope: Scope;
  /** The organization's name, when the report is about one. */
  name: string | null;
  period: Period;
  lines: DeliveryLine[];
  organizations: OrganizationTotal[];
  totals: { deliveries: number; lbs: number; miles: number };
};

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Delivered loads in a period, newest first, with a total for each donor or food provider. */
export function computeDeliveryReport(board: Board, scope: Scope, period: Period): DeliveryReport {
  const orgOf = (d: DonationView) => (scope.kind === "donor" ? d.donor : (d.assignment?.provider ?? null));
  const list = scope.kind === "donor" ? board.donors : board.providers;

  const matching = board.donations
    .filter((d) => d.status === "delivered" && d.deliveredAt && orgOf(d) && (scope.id === null || orgOf(d)!.id === scope.id))
    .map((d) => ({ d, date: pacificParts(d.deliveredAt!.getTime()).date }))
    .filter(({ date }) => date >= period.from && date <= period.to)
    .sort((a, b) => b.d.deliveredAt!.getTime() - a.d.deliveredAt!.getTime());

  const totals = new Map<number, OrganizationTotal>();
  const lines = matching.map(({ d, date }): DeliveryLine => {
    const distance = deliveryMiles(d);
    const org = orgOf(d)!;
    const total = totals.get(org.id) ?? { id: org.id, name: org.name, deliveries: 0, lbs: 0, miles: 0 };
    totals.set(org.id, { ...total, deliveries: total.deliveries + 1, lbs: total.lbs + d.totalLbs, miles: total.miles + (distance?.miles ?? 0) });
    return {
      id: d.id,
      date,
      donor: d.donor.name,
      provider: d.assignment?.provider?.name ?? "",
      items: d.items.map((i) => `${i.quantity} ${i.unit} ${i.description}`).join("; "),
      lbs: Math.round(d.totalLbs),
      miles: distance?.miles ?? null,
      milesEstimated: distance?.estimated ?? false,
      confirmed: !!d.receivedConfirmedAt,
    };
  });

  const organizations = [...totals.values()].map((o) => ({ ...o, lbs: Math.round(o.lbs), miles: round1(o.miles) })).sort((a, b) => b.lbs - a.lbs || a.name.localeCompare(b.name));
  return {
    scope,
    name: scope.id === null ? null : (list.find((o) => o.id === scope.id)?.name ?? "Unknown organization"),
    period,
    lines,
    organizations,
    totals: {
      deliveries: lines.length,
      lbs: Math.round(matching.reduce((s, { d }) => s + d.totalLbs, 0)),
      miles: round1(lines.reduce((s, l) => s + (l.miles ?? 0), 0)),
    },
  };
}

/** One organization gets its list of deliveries; a report on all of them gets one row each. */
export function deliveryCsv(report: DeliveryReport): string {
  const { from, to } = report.period;
  const rows: (string | number)[][] =
    report.scope.id === null
      ? [
          [report.scope.kind === "donor" ? "Donor" : "Food provider", "Deliveries", "Estimated lbs", "Miles", "Period start", "Period end"],
          ...report.organizations.map((o) => [o.name, o.deliveries, o.lbs, o.miles, from, to]),
          ["Total", report.totals.deliveries, report.totals.lbs, report.totals.miles, from, to],
        ]
      : [
          ["Delivered", "Donor", "Food provider", "Items", "Estimated lbs", "Miles", "Miles source", "Provider confirmed"],
          ...report.lines.map((l) => [l.date, l.donor, l.provider, l.items, l.lbs, l.miles ?? "", l.miles === null ? "" : l.milesEstimated ? "estimate" : "driver", l.confirmed ? "yes" : "no"]),
          ["Total", "", "", "", report.totals.lbs, report.totals.miles, "", ""],
        ];
  return rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
