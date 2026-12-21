"use client";

import { useEffect, useState } from "react";
import OneSignal from "react-onesignal";
import { startOneSignal } from "@/components/onesignal-init";

/**
 * Labels this device's subscription with the provider the visitor is acting as, so "can you take this?"
 * alerts reach it. Demo only: with no sign-in, anyone can pick any provider.
 */
export function ProviderAlerts({ externalId, name }: { externalId: string; name: string }) {
  const [status, setStatus] = useState<"unavailable" | "off" | "on">("unavailable");

  useEffect(() => {
    let cancelled = false;
    let stopListening = () => {};

    void startOneSignal().then((ready) => {
      if (!ready || cancelled) return;
      // Only label devices that subscribed, so ordinary visitors don't become OneSignal users.
      const sync = () => {
        const on = Boolean(OneSignal.User.PushSubscription.optedIn);
        setStatus(on ? "on" : "off");
        if (on) OneSignal.login(externalId).catch((error) => console.warn("OneSignal login failed", error));
      };
      sync();
      OneSignal.User.PushSubscription.addEventListener("change", sync);
      stopListening = () => OneSignal.User.PushSubscription.removeEventListener("change", sync);
    });

    return () => {
      cancelled = true;
      stopListening();
    };
  }, [externalId]);

  if (status === "unavailable") return null;
  return (
    <p className="text-sm text-muted">
      {status === "on" ? `This device gets alerts when ${name} is asked to take a load.` : `To get an alert when ${name} is asked to take a load, tap the bell.`}
    </p>
  );
}
