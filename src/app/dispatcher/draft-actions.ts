"use server";

import { and, eq, gte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { draftMessage } from "@/lib/ai/draft";
import { DRAFT_KINDS, type DraftKind } from "@/lib/ai/draft-kinds";
import { buildDraftFacts } from "@/lib/ai/draft-context";
import { sampleDraft } from "@/lib/ai/draft-sample";
import { sampleModeForced } from "@/lib/ai/sample-mode";
import { loadBoard } from "@/lib/queries";

// Demo app: no authentication. The daily cap is what stops a public demo from running up the API bill.
const DAILY_LIMIT = Number(process.env.AI_DAILY_LIMIT ?? 100);

export type DraftActionResult =
  | { ok: true; suggestionId: number; subject: string; body: string; warnings: string[]; toLabel: string; sample?: true }
  | { ok: false; error: string };

export async function draftMessageAction(donationId: number, kind: DraftKind): Promise<DraftActionResult> {
  if (!Number.isInteger(donationId) || donationId <= 0) return { ok: false, error: "Donation not found." };
  if (!DRAFT_KINDS.includes(kind)) return { ok: false, error: "Unknown message type." };

  const since = new Date(Date.now() - 24 * 3600_000);
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)` })
    .from(schema.aiSuggestions)
    .where(and(eq(schema.aiSuggestions.kind, "message"), gte(schema.aiSuggestions.createdAt, since)));
  const sample = sampleModeForced() || n >= DAILY_LIMIT;

  const board = await loadBoard();
  const context = buildDraftFacts(board, donationId, kind);
  if (!context.ok) return { ok: false, error: context.error };

  const toLabel = [context.facts.to.name, context.facts.to.organization].filter(Boolean).join(", ") + ` · ${context.facts.to.phone}`;
  if (sample) {
    const d = sampleDraft(context.facts);
    return { ok: true, sample: true, suggestionId: 0, subject: d.subject, body: d.body, warnings: [], toLabel };
  }

  const result = await draftMessage(context.facts);
  if (!result.ok) return { ok: false, error: "Drafts aren't available right now. You can still write the message by hand." };

  const [row] = await db
    .insert(schema.aiSuggestions)
    .values({
      kind: "message",
      donationId,
      input: { model: result.model, messageKind: kind },
      output: { subject: result.subject, body: result.body, warnings: result.warnings },
      confidence: null,
      decision: "pending",
    })
    .returning({ id: schema.aiSuggestions.id });

  return {
    ok: true,
    suggestionId: row.id,
    subject: result.subject,
    body: result.body,
    warnings: result.warnings,
    toLabel,
  };
}

/**
 * Called when the dispatcher copies a draft out. Unchanged text counts as accepted, anything else as edited.
 * Nothing is sent from here; this only feeds the acceptance-rate record.
 */
export async function recordDraftCopied(suggestionId: number, subject: string, body: string): Promise<void> {
  if (!Number.isInteger(suggestionId) || suggestionId <= 0) return;
  if (typeof subject !== "string" || typeof body !== "string" || body.length > 5000 || subject.length > 500) return;
  const [row] = await db.select().from(schema.aiSuggestions).where(eq(schema.aiSuggestions.id, suggestionId));
  if (!row || row.kind !== "message") return;
  const original = row.output as { subject: string; body: string };
  const unchanged = original.subject === subject && original.body === body;
  await db
    .update(schema.aiSuggestions)
    .set({ decision: unchanged ? "accepted" : "edited", finalOutput: { subject, body }, decidedAt: new Date() })
    .where(eq(schema.aiSuggestions.id, suggestionId));
}
