"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ROLES = [
  { href: "/donor", label: "Donor", on: "bg-tangerine" },
  { href: "/dispatcher", label: "Dispatcher", on: "bg-sun" },
  { href: "/driver", label: "Driver", on: "bg-sky" },
  { href: "/volunteer", label: "Volunteer", on: "bg-leaf/40" },
  { href: "/provider", label: "Food provider", on: "bg-berry/40" },
] as const;

export function RoleNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Switch role" className="flex flex-wrap items-center gap-1 rounded-card bg-sunken p-1">
      <span className="px-2 text-xs font-medium text-muted">Viewing as</span>
      {ROLES.map((r) => {
        const active = pathname.startsWith(r.href);
        return (
          <Link
            key={r.href}
            href={r.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${active ? `${r.on} text-ink shadow-sm` : "text-muted hover:text-ink"}`}
          >
            {r.label}
          </Link>
        );
      })}
    </nav>
  );
}
