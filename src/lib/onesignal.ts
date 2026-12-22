// Shared by the browser and the server. Nothing secret belongs here: the App ID ships to every visitor.
export const ONESIGNAL_APP_ID = "12dfd0ef-0456-4ec4-9dbf-17352b0ca9ca";
// A OneSignal web app works on one origin only.
export const SITE_ORIGIN = "https://save-the-noms.vercel.app";

/**
 * The OneSignal External ID for a food provider. It's a label for targeting, not an account.
 * Built from the name because database ids can change when the demo data is reseeded.
 */
export function providerExternalId(name: string): string {
  return `provider-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
}

/** External ID for a volunteer's device. Same idea as providerExternalId: a targeting label built from the name. */
export function volunteerExternalId(name: string): string {
  return `volunteer-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
}

/** External ID for the dispatcher's device, which gets told when a volunteer declines a shift. */
export const DISPATCHER_EXTERNAL_ID = "dispatcher";
