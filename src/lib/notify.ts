import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { STORAGE_LABEL, formatLbs, formatTime } from "@/lib/format";
import { ONESIGNAL_APP_ID, SITE_ORIGIN, providerExternalId } from "@/lib/onesignal";
import { strictestStorage } from "@/lib/queries";

/**
 * Sends a web push to whoever turned on alerts for the provider that was just asked to take a load.
 * Does nothing unless ONESIGNAL_API_KEY is set, and never throws: a failed alert must not undo the request.
 * The text is built only from stored fields, so nothing a visitor typed ends up on someone's lock screen.
 */
export async function notifyProviderAsked(donationId: number, providerId: number): Promise<void> {
  const key = process.env.ONESIGNAL_API_KEY;
  if (!key) return;
  try {
    const [donation] = await db.select().from(schema.donations).where(eq(schema.donations.id, donationId));
    const [provider] = await db.select().from(schema.foodProviders).where(eq(schema.foodProviders.id, providerId));
    if (!donation || !provider) return;
    const [donor] = await db.select().from(schema.donors).where(eq(schema.donors.id, donation.donorId));
    const items = await db.select().from(schema.donationItems).where(eq(schema.donationItems.donationId, donationId));
    const requests = await db.select().from(schema.destinationRequests).where(eq(schema.destinationRequests.donationId, donationId));
    const eta = requests.filter((r) => r.foodProviderId === providerId).sort((a, b) => b.id - a.id)[0]?.expectedArrivalAt;

    const lbs = formatLbs(items.reduce((s, i) => s + i.estimatedLbs, 0));
    const storage = STORAGE_LABEL[strictestStorage(items)].toLowerCase();
    const message = `${provider.name}: ${lbs} of ${storage} food${donor ? ` from ${donor.name}` : ""}.${eta ? ` Expected around ${formatTime(eta)}.` : ""} Tap to answer.`;

    const response = await fetch("https://api.onesignal.com/notifications", {
      method: "POST",
      headers: { Authorization: `Key ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        app_id: ONESIGNAL_APP_ID,
        target_channel: "push",
        include_aliases: { external_id: [providerExternalId(provider.name)] },
        headings: { en: "Can you take this food?" },
        contents: { en: message },
        web_url: `${SITE_ORIGIN}/provider?provider=${provider.id}`,
      }),
      signal: AbortSignal.timeout(5000),
    });
    // OneSignal answers 200 with `errors` when nobody is subscribed under that label.
    const result = (await response.json().catch(() => null)) as { errors?: unknown } | null;
    if (!response.ok || result?.errors) console.warn("Provider alert not delivered", response.status, result?.errors);
  } catch (error) {
    console.warn("Provider alert failed", error);
  }
}
