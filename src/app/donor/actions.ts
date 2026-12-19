"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { safeByFor } from "@/lib/rules";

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
  readyInMin: z.coerce.number().int().min(0).max(24 * 60),
  windowMin: z.coerce.number().int().min(30).max(24 * 60),
  items: z.string().transform((s, ctx) => {
    try {
      return JSON.parse(s);
    } catch {
      ctx.addIssue({ code: "custom", message: "Items could not be read." });
      return z.NEVER;
    }
  }).pipe(z.array(itemSchema).min(1, "Add at least one item.").max(20)),
});

export async function postDonation(_prev: PostState, formData: FormData): Promise<PostState> {
  const parsed = postSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Please check the form." };
  const { donorId, message, readyInMin, windowMin, items } = parsed.data;

  const now = Date.now();
  const pickupStart = now + readyInMin * 60_000;

  const [donation] = await db
    .insert(schema.donations)
    .values({
      donorId,
      rawMessage: message || null,
      status: "posted",
      postedAt: new Date(now),
      pickupStart: new Date(pickupStart),
      pickupEnd: new Date(pickupStart + windowMin * 60_000),
      safeBy: new Date(safeByFor(items, now)),
    })
    .returning();

  await db.insert(schema.donationItems).values(items.map((i) => ({ ...i, donationId: donation.id })));

  refresh();
  return { ok: true, donationId: donation.id };
}
