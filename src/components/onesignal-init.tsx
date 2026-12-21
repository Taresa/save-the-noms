"use client";

import { useEffect } from "react";
import OneSignal from "react-onesignal";
import { ONESIGNAL_APP_ID, SITE_ORIGIN } from "@/lib/onesignal";

// The package's types require every one of these fields once the bell is configured.
const BELL = {
  enable: true,
  prenotify: false,
  showCredit: true,
  // Brand green instead of OneSignal's default red. The SDK reads `colors`, although the package's types leave it out.
  colors: {
    "circle.background": "#047a4e",
    "circle.foreground": "white",
    "pulse.color": "#047a4e",
    "dialog.button.background": "#047a4e",
    "dialog.button.background.hovering": "#03603d",
    "dialog.button.background.active": "#03603d",
  },
  text: {
    "tip.state.unsubscribed": "Get notifications on this device",
    "tip.state.subscribed": "Notifications are on",
    "tip.state.blocked": "Notifications are blocked",
    "message.prenotify": "Get notifications on this device",
    "message.action.subscribing": "Turning on notifications…",
    "message.action.subscribed": "Notifications are on.",
    "message.action.resubscribed": "Notifications are on.",
    "message.action.unsubscribed": "Notifications are off.",
    "dialog.main.title": "Notifications",
    "dialog.main.button.subscribe": "Turn on",
    "dialog.main.button.unsubscribe": "Turn off",
    "dialog.blocked.title": "Unblock notifications",
    "dialog.blocked.message": "Allow notifications for this site in your browser settings.",
  },
};

let started: Promise<boolean> | null = null;

/**
 * Starts the SDK once per page load. Resolves to false where it can't run: on any origin but the live site
 * (local dev, Vercel previews) or if OneSignal fails to load.
 */
export function startOneSignal(): Promise<boolean> {
  if (window.location.origin !== SITE_ORIGIN) return Promise.resolve(false);
  // The dashboard app is set to "Custom Code", so the subscribe button is configured here.
  // Notification permission is only requested after the visitor taps it, which iOS requires.
  started ??= OneSignal.init({ appId: ONESIGNAL_APP_ID, notifyButton: BELL }).then(
    () => true,
    (error) => {
      console.warn("OneSignal did not start", error);
      return false;
    },
  );
  return started;
}

/** Shows the subscribe bell on every page. */
export function OneSignalInit() {
  useEffect(() => {
    void startOneSignal();
  }, []);

  return null;
}
