import Link from "next/link";
import { DetailsForm } from "../forms";

export const metadata = { title: "Volunteer sign-up · Save the Noms" };

export default function SignUpPage() {
  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="hero space-y-2 [--hero:var(--color-leaf)]">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Sign up to volunteer</h1>
        <p className="text-sm text-ink-soft">Tell us who you are and what you can do. You&apos;ll add the days and hours you can help on the next page.</p>
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          This is a demo, and anyone can see what&apos;s entered. Please use made-up contact details, not your real ones.
        </p>
      </div>
      <section className="card p-4">
        <DetailsForm by="volunteer" initial={{ name: "", phone: "", email: "", skills: [] }} submitLabel="Sign me up" />
      </section>
      <Link href="/volunteer" className="block text-sm font-medium text-brand-strong underline">
        Already signed up? Go to your page
      </Link>
    </div>
  );
}
