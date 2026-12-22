import Link from "next/link";
import { FOOD_SAFETY_NOTE, FOOD_SAFETY_RULES } from "@/lib/food-safety";

export const metadata = { title: "Food safety · Save the Noms" };

export default function FoodSafetyPage() {
  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="hero space-y-2 [--hero:var(--color-leaf)]">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Food safety rules</h1>
        <p className="text-sm text-muted">What to do when you handle donated food.</p>
        <Link href="/volunteer" className="block text-sm font-medium text-brand-strong underline">
          Back to your volunteer page
        </Link>
      </div>
      <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{FOOD_SAFETY_NOTE}</p>
      <ol className="space-y-3">
        {FOOD_SAFETY_RULES.map((rule, i) => (
          <li key={rule.title} className="card p-4">
            <h2 className="font-semibold text-ink">
              {i + 1}. {rule.title}
            </h2>
            <p className="mt-1 text-sm text-ink-soft">{rule.detail}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
