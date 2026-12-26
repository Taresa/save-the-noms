"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Reloads the board's data every so often, so a request that goes unanswered gets flagged without a manual reload. */
export function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), seconds * 1000);
    return () => clearInterval(timer);
  }, [router, seconds]);
  return null;
}
