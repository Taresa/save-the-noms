import Link from "next/link";

const ROLES = [
  { href: "/donor", title: "Donor", body: "A restaurant or grocer posts surplus food in a sentence or two. No forms to hunt for.", status: "Ready to try", icon: "🥖", tile: "[--tile:var(--color-tangerine)]" },
  { href: "/dispatcher", title: "Dispatcher", body: "See every donation by urgency, assign a driver and vehicle, and choose where the food goes.", status: "Ready to try", icon: "🗺️", tile: "[--tile:var(--color-sun)]" },
  { href: "/driver", title: "Driver", body: "A phone-friendly list of pickups with the details you need and one-tap status updates.", status: "Ready to try", icon: "🚚", tile: "[--tile:var(--color-sky)]" },
  { href: "/volunteer", title: "Volunteer", body: "Set the days and hours you can help, and pause or resume at any time. Dispatchers see it when choosing who to send.", status: "Ready to try", icon: "🙌", tile: "[--tile:var(--color-leaf)]" },
  { href: "/provider", title: "Food provider", body: "A pantry or meal site sees loads headed its way, accepts or declines each one, and tracks what it has received.", status: "Ready to try", icon: "🧺", tile: "[--tile:var(--color-berry)]" },
] as const;

export default function Home() {
  return (
    <div className="mx-auto max-w-3xl space-y-8 py-6">
      <div className="hero space-y-3 [--hero:var(--color-tangerine)] sm:p-8">
        <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Rescued food should reach people while it&apos;s still good.</h1>
        <p className="text-lg text-ink-soft">
          Food rescue runs on phone calls and texts. This demo shows what a shared workspace could look like for donors, dispatchers, and volunteer drivers,
          with AI helping on the repetitive parts and people making the decisions.
        </p>
        <p className="text-sm text-ink-soft">
          Choose a role to explore. There&apos;s no sign-in; switch roles any time from the top right.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {ROLES.map((r) => (
          <Link key={r.href} href={r.href} className={`tile p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md ${r.tile}`}>
            <span aria-hidden className="mb-2 block text-3xl">{r.icon}</span>
            <h2 className="text-xl font-semibold text-ink">{r.title}</h2>
            <p className="mt-1 text-sm text-muted">{r.body}</p>
            <p className="mt-3 inline-block rounded-full bg-surface px-2 py-0.5 text-xs font-medium text-brand-strong">{r.status}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
