import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { formatTime } from "@/lib/format";
import { DISPATCHER_EXTERNAL_ID, volunteerExternalId } from "@/lib/onesignal";
import { push } from "@/lib/shift-notify";

async function load(callId: number) {
  const [call] = await db.select().from(schema.driverCalls).where(eq(schema.driverCalls.id, callId));
  if (!call) return null;
  const [donation] = await db.select().from(schema.donations).where(eq(schema.donations.id, call.donationId));
  const [driver] = await db.select().from(schema.drivers).where(eq(schema.drivers.id, call.driverId));
  if (!donation || !driver) return null;
  const [donor] = await db.select().from(schema.donors).where(eq(schema.donors.id, donation.donorId));
  return donor ? { call, donation, driver, donor } : null;
}

/** Asks one driver for help. Built from stored fields only, never from the donor's message. */
export async function notifyHelpNeeded(callId: number): Promise<void> {
  const found = await load(callId).catch(() => null);
  if (!found) return;
  const { donation, driver, donor } = found;
  await push(
    volunteerExternalId(driver.name),
    "Help needed: a pickup needs a driver",
    `${donor.name} (${donor.area}), ${formatTime(donation.pickupStart)} to ${formatTime(donation.pickupEnd)}. Tap to say when you can start.`,
    `/driver?driver=${driver.id}`,
  );
}

/** Tells the dispatcher a driver can take a load. */
export async function notifyDriverComing(callId: number): Promise<void> {
  const found = await load(callId).catch(() => null);
  if (!found?.call.startAt) return;
  const { call, donation, driver, donor } = found;
  await push(DISPATCHER_EXTERNAL_ID, "A driver can help", `${driver.name} can start the ${donor.name} pickup around ${formatTime(call.startAt!)}.`, `/dispatcher?donation=${donation.id}`);
}
