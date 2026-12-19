"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ROLES = [
  { href: "/donor", label: "Donor" },
  { href: "/dispatcher", label: "Dispatcher" },
  { href: "/driver", label: "Driver" },
] as const;

export function RoleNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Switch role" className="flex items-center gap-1 rounded-lg bg-stone-100 p-1">
      <span className="px-2 text-xs font-medium text-stone-500">Viewing as</span>
      {ROLES.map((r) => {
        const active = pathname.startsWith(r.href);
        return (
          <Link
            key={r.href}
            href={r.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${active ? "bg-white text-stone-900 shadow-sm" : "text-stone-600 hover:text-stone-900"}`}
          >
            {r.label}
          </Link>
        );
      })}
    </nav>
  );
}
