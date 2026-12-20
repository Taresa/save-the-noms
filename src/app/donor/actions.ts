"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { pacificToMs } from "@/lib/pacific";
import { safeByFor } from "@/lib/rules";

const MIN_WINDOW_MS = 15 * 60_000;
const MAX_WINDOW_MS = 24 * 3600_000;
const MAX_AHEAD_MS = 48 * 3600_000;

// Demo app: there is no authentication. A real deployment would verify the donor's identity here.

export type PostState = { error?: string; ok?: boolean; donationId?: number };

const itemSchema = z.object({
  description: z.string().trim().min(1, "Every item needs a description."),
  quantity: z.coerce.number().positive("Quantities must be more than zero."),
  unit: z.string().trim().min(1, "Every item needs a unit, like trays or cases."),
  estimatedLbs: z.coerce.number().positive("Estimated pounds must be more than zero."),
  storageType: z.enum(schema.STORAGE_TYPES),
  perishability: z.enum(schema.PERISHABILITY),
});

const postSchema = z.object({
  donorId: z.coerce.number().int().positive(),
  message: z.string().trim().max(2000).optional(),
  suggestionId: z.coerce.number().int().positive().optional().or(z.literal("").transform(() => undefined)),
  // Pacific wall-clock date ("2026-12-20") and times ("08:30"), as the date and time pickers send them.
  pickupDate: z.string().min(1, "Choose the pickup date."),
  pickupFrom: z.string().min(1, "Choose when someone can start coming."),
  pickupTo: z.string().min(1, "Choose when the pickup window ends."),
  items: z.string().transform((s, ctx) => {
    try {
      return JSON.parse(s);
    } catch {
      ctx.addIssue({ code: "custom", message: "Items could not be read." });
      return z.NEVER;
    }
  }).pipe(z.array(itemSchema).min(1, "Add at least one item.").max(20)),
});

type Fields = { description: string; quantity: number; unit: string; estimatedLbs: number; storageType: string; perishability: string };
const normalize = (i: Fields) =>
  JSON.stringify([i.description.trim().toLowerCase(), Number(i.quantity), i.unit.trim().toLowerCase(), Number(i.estimatedLbs), i.storageType, i.perishability]);

/** Compare what the donor posted with what the AI proposed, so acceptance can be measured. */
async function recordDecision(suggestionId: number, donationId: number, finalItems: Fields[]) {
  const [suggestion] = await db.select().from(schema.aiSuggestions).where(eq(schema.aiSuggestions.id, suggestionId));
  if (!suggestion || suggestion.kind !== "extraction" || suggestion.decision !== "pending") return;

  const proposed = ((suggestion.output as { items?: Fields[] }).items ?? []).map(normalize).sort();
  const final = finalItems.map(normalize).sort();
  const unchanged = proposed.length === final.length && proposed.every((p, i) => p === final[i]);

  await db
    .update(schema.aiSuggestions)
    .set({ donationId, decision: unchanged ? "accepted" : "edited", finalOutput: { items: finalItems }, decidedAt: new Date() })
    .where(eq(schema.aiSuggestions.id, suggestionId));
}

export async function postDonation(_prev: PostState, formData: FormData): Promise<PostState> {
  const parsed = postSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Please check the form." };
  const { donorId, message, suggestionId, pickupDate, pickupFrom, pickupTo, items } = parsed.data;

  const now = Date.now();
  const from = pacificToMs(pickupDate, pickupFrom);
  const to = pacificToMs(pickupDate, pickupTo);
  if (from === null || to === null) return { error: "That pickup date or time couldn't be read. Please choose them again." };
  if (to <= from) return { error: "The pickup window has to end after it starts." };
  if (to - from > MAX_WINDOW_MS) return { error: "Keep the pickup window to 24 hours or less." };
  if (from > now + MAX_AHEAD_MS) return { error: "Choose a pickup date within the next two days." };
  // Nobody can collect food before it is posted, so a start time that has already passed means "now".
  const pickupStart = Math.max(from, now);
  if (to - pickupStart < MIN_WINDOW_MS) return { error: "The pickup window has to end at least 15 minutes from now. Please choose a later time." };
  const pickupEnd = to;

  const [donation] = await db
    .insert(schema.donations)
    .values({
      donorId,
      rawMessage: message || null,
      status: "posted",
      postedAt: new Date(now),
      pickupStart: new Date(pickupStart),
      pickupEnd: new Date(pickupEnd),
      safeBy: new Date(safeByFor(items, now)),
    })
    .returning();

  await db.insert(schema.donationItems).values(items.map((i) => ({ ...i, donationId: donation.id })));

  if (suggestionId) await recordDecision(suggestionId, donation.id, items);

  refresh();
  return { ok: true, donationId: donation.id };
}
