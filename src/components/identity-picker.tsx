"use client";

import { useRouter } from "next/navigation";

/** Lets a demo visitor choose which donor or driver they are. No sign-in; the choice lives in the URL. */
export function IdentityPicker(props: { label: string; basePath: string; param: string; current: number; options: { id: number; name: string }[] }) {
  const router = useRouter();
  return (
    <label className="flex items-center gap-2 text-sm text-muted">
      <span className="shrink-0">{props.label}</span>
      <select
        value={props.current}
        onChange={(e) => router.push(`${props.basePath}?${props.param}=${e.target.value}`, { scroll: false })}
        className="field w-auto min-w-0 font-medium"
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
