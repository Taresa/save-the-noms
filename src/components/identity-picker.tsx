"use client";

import { useRouter } from "next/navigation";

/** Lets a demo visitor choose which donor or driver they are. No sign-in; the choice lives in the URL. */
export function IdentityPicker(props: { label: string; basePath: string; param: string; current: number; options: { id: number; name: string }[] }) {
  const router = useRouter();
  return (
    <label className="flex items-center gap-2 text-sm text-stone-600">
      <span>{props.label}</span>
      <select
        value={props.current}
        onChange={(e) => router.push(`${props.basePath}?${props.param}=${e.target.value}`, { scroll: false })}
        className="rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-sm font-medium text-stone-900"
      >
        {props.options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </label>
  );
}
