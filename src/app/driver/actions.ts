"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import type { ActionState } from "../dispatcher/actions";

// Demo app: no authentication. A real deployment would check the caller is the driver on this load.

/** The driver records the miles they drove for a delivered load. An empty box goes back to the estimate. */
export async function setMiles(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      donationId: z.coerce.number().int().positive(),
      miles: z.literal("").transform(() => null).or(z.coerce.number().positive().max(500)),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Enter miles between 0.1 and 500, or leave it empty." };

  const [donation] = await db.select().from(schema.donations).where(eq(schema.donations.id, parsed.data.donationId));
  if (donation?.status !== "delivered") return { error: "Miles can be entered once the load is delivered." };

  const miles = parsed.data.miles === null ? null : Math.round(parsed.data.miles * 10) / 10;
  await db.update(schema.donations).set({ miles }).where(eq(schema.donations.id, donation.id));
  refresh();
  return { ok: true };
}
