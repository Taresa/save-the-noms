"use client";

import { useEffect, useState } from "react";
import OneSignal from "react-onesignal";
import { startOneSignal } from "@/components/onesignal-init";

/**
 * Labels this device's push subscription with an External ID so alerts addressed to that label reach it.
 * Demo only: with no sign-in, anyone can pick any volunteer, or open the dispatcher page.
 * Renders nothing where OneSignal can't run (local dev, previews).
 */
export function DeviceAlerts({ externalId, on, off }: { externalId: string; on: string; off: string }) {
  const [status, setStatus] = useState<"unavailable" | "off" | "on">("unavailable");

  useEffect(() => {
    let cancelled = false;
    let stopListening = () => {};

    void startOneSignal().then((ready) => {
      if (!ready || cancelled) return;
      // Only label devices that subscribed, so ordinary visitors don't become OneSignal users.
      const sync = () => {
        const subscribed = Boolean(OneSignal.User.PushSubscription.optedIn);
        setStatus(subscribed ? "on" : "off");
        if (subscribed) OneSignal.login(externalId).catch((error) => console.warn("OneSignal login failed", error));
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
  return <p className="text-sm text-muted">{status === "on" ? on : off}</p>;
}
