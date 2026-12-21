"use client";

import { useEffect } from "react";
import OneSignal from "react-onesignal";

// The App ID is public: it ships to every browser. The REST API key is secret and does not belong in client code.
const APP_ID = "12dfd0ef-0456-4ec4-9dbf-17352b0ca9ca";
// A OneSignal web app works on one origin only, so local dev and Vercel preview URLs skip it.
const SITE_ORIGIN = "https://save-the-noms.vercel.app";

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

let started = false;

/** Starts the OneSignal Web SDK once per page load and shows its subscribe bell. */
export function OneSignalInit() {
  useEffect(() => {
    if (started || window.location.origin !== SITE_ORIGIN) return;
    started = true;
    // The dashboard app is set to "Custom Code", so the subscribe button is configured here.
    // Notification permission is only requested after the visitor taps it, which iOS requires.
    OneSignal.init({ appId: APP_ID, notifyButton: BELL }).catch((error) => {
      console.warn("OneSignal did not start", error);
    });
  }, []);

  return null;
}
