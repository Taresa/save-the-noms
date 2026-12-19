import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { MatchSuggestion } from "@/lib/ai/match";

/**
 * Records what the dispatcher did with a suggestion: accepted when they picked the top-ranked destination,
 * edited when they picked anything else. Server-only on purpose: it is called from the claim and
 * set-destination actions, never exposed as an action of its own.
 */
export async function recordMatchDecision(suggestionId: number | undefined, donationId: number, chosenProviderId: number) {
  if (!suggestionId) return;
  const [row] = await db.select().from(schema.aiSuggestions).where(eq(schema.aiSuggestions.id, suggestionId));
  if (!row || row.kind !== "match" || row.donationId !== donationId) return;
  const top = (row.output as { suggestions?: MatchSuggestion[] }).suggestions?.[0]?.providerId;
  await db
    .update(schema.aiSuggestions)
    .set({
      decision: top === chosenProviderId ? "accepted" : "edited",
      finalOutput: { providerId: chosenProviderId },
      decidedAt: new Date(),
    })
    .where(eq(schema.aiSuggestions.id, suggestionId));
}
