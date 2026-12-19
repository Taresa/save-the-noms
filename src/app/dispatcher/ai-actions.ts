"use server";

import { and, eq, gte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { suggestMatches, type MatchSuggestion } from "@/lib/ai/match";
import { buildMatchRequest } from "@/lib/ai/match-context";
import { loadBoard } from "@/lib/queries";

// Demo app: no authentication. The daily cap is what stops a public demo from running up the API bill.
const DAILY_LIMIT = Number(process.env.AI_DAILY_LIMIT ?? 100);

export type MatchActionResult =
  | { ok: true; suggestionId: number; suggestions: MatchSuggestion[]; caution: string }
  | { ok: false; error: string };

const FIT_SCORE = { strong: 1, reasonable: 0.6, weak: 0.3 } as const;

export async function suggestDestinations(donationId: number): Promise<MatchActionResult> {
  if (!Number.isInteger(donationId) || donationId <= 0) return { ok: false, error: "Donation not found." };

  const since = new Date(Date.now() - 24 * 3600_000);
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)` })
    .from(schema.aiSuggestions)
    .where(and(eq(schema.aiSuggestions.kind, "match"), gte(schema.aiSuggestions.createdAt, since)));
  if (n >= DAILY_LIMIT) {
    return { ok: false, error: "Destination suggestions have reached their limit for today. You can still choose a destination by hand." };
  }

  const board = await loadBoard();
  const request = buildMatchRequest(board, donationId, Date.now());
  if (!request) return { ok: false, error: "Donation not found." };

  const result = await suggestMatches(request);
  if (!result.ok) {
    const error =
      result.reason === "no_candidates"
        ? "No destination can hold this food at the right temperature. Check the food provider list."
        : result.reason === "all_excluded"
          ? "The suggestions were all removed because this load looks like prepared food and those destinations don't accept it. Choose a destination by hand."
          : "Suggestions aren't available right now. You can still choose a destination by hand.";
    return { ok: false, error };
  }

  const [row] = await db
    .insert(schema.aiSuggestions)
    .values({
      kind: "match",
      donationId,
      input: { model: result.model, candidateIds: request.candidates.map((c) => c.id) },
      output: { suggestions: result.suggestions, caution: result.caution },
      confidence: FIT_SCORE[result.suggestions[0].fit],
      decision: "pending",
    })
    .returning({ id: schema.aiSuggestions.id });

  return { ok: true, suggestionId: row.id, suggestions: result.suggestions, caution: result.caution };
}
