"use server";

import { and, eq, gte, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { extractDonation, snapTo, READY_OPTIONS, WINDOW_OPTIONS, type ExtractedItem } from "@/lib/ai/intake";

// Demo app: no authentication. The daily cap below is what stops a public demo from running up the API bill.
const DAILY_LIMIT = Number(process.env.AI_DAILY_LIMIT ?? 100);

export type SuggestResult =
  | {
      ok: true;
      suggestionId: number;
      items: ExtractedItem[];
      readyInMin: number;
      windowMin: number;
      questions: string[];
    }
  | { ok: false; error: string };

const CONFIDENCE_SCORE = { high: 1, medium: 0.6, low: 0.3 } as const;

export async function suggestFromMessage(message: string): Promise<SuggestResult> {
  const text = z.string().trim().min(3).max(2000).safeParse(message);
  if (!text.success) return { ok: false, error: "Write a sentence or two about the food first (up to 2,000 characters)." };

  const since = new Date(Date.now() - 24 * 3600_000);
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)` })
    .from(schema.aiSuggestions)
    .where(and(eq(schema.aiSuggestions.kind, "extraction"), gte(schema.aiSuggestions.createdAt, since)));
  if (n >= DAILY_LIMIT) {
    return { ok: false, error: "The automatic reader has reached its limit for today. You can still fill in the items by hand." };
  }

  const result = await extractDonation(text.data);
  if (!result.ok) {
    const error =
      result.reason === "refused"
        ? "The reader couldn't process that message. You can fill in the items by hand."
        : "The automatic reader isn't available right now. You can fill in the items by hand.";
    return { ok: false, error };
  }

  const { extraction } = result;
  if (!extraction.looksLikeDonation || extraction.items.length === 0) {
    return { ok: false, error: "That doesn't read like a food donation, so I didn't fill anything in. Try describing what food you have and how much." };
  }

  const lowest = Math.min(...extraction.items.map((i) => CONFIDENCE_SCORE[i.confidence]));
  const [row] = await db
    .insert(schema.aiSuggestions)
    .values({ kind: "extraction", input: { message: text.data, model: result.model }, output: extraction, confidence: lowest, decision: "pending" })
    .returning({ id: schema.aiSuggestions.id });

  return {
    ok: true,
    suggestionId: row.id,
    items: extraction.items,
    readyInMin: snapTo(extraction.readyInMinutes, READY_OPTIONS),
    windowMin: snapTo(extraction.pickupWindowMinutes, WINDOW_OPTIONS),
    questions: extraction.questions.slice(0, 3),
  };
}
