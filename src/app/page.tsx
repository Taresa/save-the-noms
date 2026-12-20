import Link from "next/link";

const ROLES = [
  { href: "/donor", title: "Donor", body: "A restaurant or grocer posts surplus food in a sentence or two. No forms to hunt for.", status: "Ready to try" },
  { href: "/dispatcher", title: "Dispatcher", body: "See every donation by urgency, assign a driver and vehicle, and choose where the food goes.", status: "Ready to try" },
  { href: "/driver", title: "Driver", body: "A phone-friendly list of pickups with the details you need and one-tap status updates.", status: "Ready to try" },
  { href: "/provider", title: "Food provider", body: "A pantry or meal site sees loads headed its way, accepts or declines each one, and tracks what it has received.", status: "Ready to try" },
] as const;

export default function Home() {
  return (
    <div className="mx-auto max-w-3xl space-y-8 py-6">
      <div className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Rescued food should reach people while it&apos;s still good.</h1>
        <p className="text-lg text-muted">
          Food rescue runs on phone calls and texts. This demo shows what a shared workspace could look like for donors, dispatchers, and volunteer drivers,
          with AI helping on the repetitive parts and people making the decisions.
        </p>
        <p className="text-sm text-muted">
          Choose a role to explore. There&apos;s no sign-in; switch roles any time from the top right.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {ROLES.map((r) => (
          <Link key={r.href} href={r.href} className="rounded-card border border-line bg-surface p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-brand hover:shadow-md">
            <h2 className="text-xl font-semibold text-ink">{r.title}</h2>
            <p className="mt-1 text-sm text-muted">{r.body}</p>
            <p className="mt-3 text-xs font-medium text-brand-strong">{r.status}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
