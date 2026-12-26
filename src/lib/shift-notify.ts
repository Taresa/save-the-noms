import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { DISPATCHER_EXTERNAL_ID, ONESIGNAL_APP_ID, SITE_ORIGIN, volunteerExternalId } from "@/lib/onesignal";
import { formatShiftDate, formatShiftTime } from "@/lib/shifts";
import { skillName } from "@/lib/volunteers";

/** Sends one web push to a device label. Never throws, and does nothing without ONESIGNAL_API_KEY. */
export async function push(externalId: string, heading: string, message: string, path: string): Promise<void> {
  const key = process.env.ONESIGNAL_API_KEY;
  if (!key) return;
  try {
    const response = await fetch("https://api.onesignal.com/notifications", {
      method: "POST",
      headers: { Authorization: `Key ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        app_id: ONESIGNAL_APP_ID,
        target_channel: "push",
        include_aliases: { external_id: [externalId] },
        headings: { en: heading },
        contents: { en: message },
        web_url: `${SITE_ORIGIN}${path}`,
      }),
      signal: AbortSignal.timeout(5000),
    });
    const result = (await response.json().catch(() => null)) as { errors?: unknown } | null;
    if (!response.ok || result?.errors) console.warn("Shift alert not delivered", response.status, result?.errors);
  } catch (error) {
    console.warn("Shift alert failed", error);
  }
}

async function load(assignmentId: number) {
  const [assignment] = await db.select().from(schema.shiftAssignments).where(eq(schema.shiftAssignments.id, assignmentId));
  if (!assignment) return null;
  const [shift] = await db.select().from(schema.shifts).where(eq(schema.shifts.id, assignment.shiftId));
  const [volunteer] = await db.select().from(schema.volunteers).where(eq(schema.volunteers.id, assignment.volunteerId));
  return shift && volunteer ? { shift, volunteer } : null;
}

/** Tells a volunteer the dispatcher picked them for a shift. Text comes only from stored fields, never typed instructions. */
export async function notifyVolunteerPicked(assignmentId: number): Promise<void> {
  const found = await load(assignmentId).catch(() => null);
  if (!found) return;
  const { shift, volunteer } = found;
  await push(
    volunteerExternalId(volunteer.name),
    "You've been picked for a shift",
    `${skillName(shift.workType)}, ${formatShiftDate(shift.date)}, ${formatShiftTime(shift)}. Tap to accept or decline.`,
    `/volunteer?volunteer=${volunteer.id}`,
  );
}

/** Tells the dispatcher a volunteer declined, so they can pick someone else. */
export async function notifyDispatcherDeclined(assignmentId: number): Promise<void> {
  const found = await load(assignmentId).catch(() => null);
  if (!found) return;
  const { shift, volunteer } = found;
  await push(
    DISPATCHER_EXTERNAL_ID,
    "A volunteer declined a shift",
    `${volunteer.name} can't do ${skillName(shift.workType).toLowerCase()} on ${formatShiftDate(shift.date)}, ${formatShiftTime(shift)}. Pick someone else.`,
    "/dispatcher/shifts",
  );
}

/**
 * Reminds an active volunteer who has listed no weekly times to add some. Re-checks first, so a reminder triggered by
 * an old event never reaches someone who has since added times. The text is fixed, so nothing typed ends up in it.
 */
export async function notifyNoAvailability(volunteerId: number): Promise<void> {
  try {
    const [volunteer] = await db.select().from(schema.volunteers).where(eq(schema.volunteers.id, volunteerId));
    if (!volunteer || !volunteer.active) return;
    const times = await db.select({ id: schema.volunteerAvailability.id }).from(schema.volunteerAvailability).where(eq(schema.volunteerAvailability.volunteerId, volunteerId)).limit(1);
    if (times.length > 0) return;
    await push(
      volunteerExternalId(volunteer.name),
      "Add when you're available",
      "The dispatcher can't plan shifts around you until you add the days and hours you can help. Tap to add them.",
      `/volunteer?volunteer=${volunteer.id}`,
    );
  } catch (error) {
    console.warn("Availability reminder failed", error);
  }
}
