import type { Metadata } from "next";
import Link from "next/link";
import { Fraunces, Geist, Geist_Mono } from "next/font/google";
import { AiStatus } from "@/components/ai-status";
import { OneSignalInit } from "@/components/onesignal-init";
import { RoleNav } from "@/components/role-nav";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Save the Noms",
  description: "A demo food rescue coordination app: donors, dispatchers, and drivers in one workspace.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-canvas text-ink">
        <header className="border-b border-line bg-surface print:hidden">
          <div aria-hidden className="h-1.5 bg-[linear-gradient(90deg,var(--color-tomato),var(--color-tangerine),var(--color-sun),var(--color-leaf),var(--color-sky),var(--color-grape),var(--color-berry))]" />
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <Link href="/" className="font-display text-xl font-semibold tracking-tight text-brand-strong">
              <span aria-hidden className="mr-1.5">🥕</span>
              Save the Noms
            </Link>
            <RoleNav />
          </div>
          <AiStatus />
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">{children}</main>
        <footer className="border-t border-line bg-surface">
          {/* The extra bottom padding keeps this text clear of the notification bell, which only sits beside it on very wide screens. */}
          <p className="mx-auto max-w-7xl px-4 pt-3 pb-20 text-xs text-muted sm:px-6 2xl:pb-3">
            Portfolio demo. Not affiliated with or endorsed by Feed Spokane or any organization shown. Organization names are real; all contacts, quantities,
            and donations are invented.
          </p>
        </footer>
        <OneSignalInit />
      </body>
    </html>
  );
}
