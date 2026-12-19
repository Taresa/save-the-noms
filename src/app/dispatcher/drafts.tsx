"use client";

import { useState, useTransition } from "react";
import { DRAFT_KINDS, DRAFT_LABEL, type DraftKind } from "@/lib/ai/draft-kinds";
import { draftMessageAction, recordDraftCopied, type DraftActionResult } from "./draft-actions";

/**
 * Drafts messages for a claimed donation. The dispatcher reads and edits the text, then copies it out.
 * Nothing is sent from the app.
 */
export function MessageDrafts({ donationId, hasDestination }: { donationId: number; hasDestination: boolean }) {
  const [active, setActive] = useState<DraftKind | null>(null);
  const [result, setResult] = useState<DraftActionResult | null>(null);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  function draft(kind: DraftKind) {
    setActive(kind);
    setCopied(false);
    setCopyFailed(false);
    startTransition(async () => {
      const r = await draftMessageAction(donationId, kind);
      setResult(r);
      if (r.ok) {
        setSubject(r.subject);
        setBody(r.body);
      }
    });
  }

  async function copy() {
    if (!result?.ok) return;
    try {
      await navigator.clipboard.writeText(`${subject}\n\n${body}`);
    } catch {
      // Clipboard access can be refused (permissions, insecure page). Say so instead of failing quietly.
      setCopyFailed(true);
      return;
    }
    setCopyFailed(false);
    setCopied(true);
    if (!result.sample) await recordDraftCopied(result.suggestionId, subject, body);
  }

  return (
    <section className="space-y-2 border-t border-stone-100 pt-4">
      <h3 className="text-sm font-semibold text-stone-800">Draft a message</h3>
      <div className="flex flex-wrap gap-2">
        {DRAFT_KINDS.map((k) => {
          const blocked = k === "destination_delivery" && !hasDestination;
          return (
            <button
              key={k}
              type="button"
              onClick={() => draft(k)}
              disabled={pending || blocked}
              title={blocked ? "Choose a destination first" : undefined}
              className={`rounded-md border px-3 py-1.5 text-sm font-medium disabled:opacity-50 ${
                active === k ? "border-emerald-700 bg-emerald-50 text-emerald-900" : "border-stone-300 bg-white text-stone-800 hover:bg-stone-50"
              }`}
            >
              {DRAFT_LABEL[k]}
            </button>
          );
        })}
      </div>

      {pending && <p className="text-sm text-stone-600">Drafting…</p>}
      {!pending && result && !result.ok && <p className="text-sm text-stone-600">{result.error}</p>}
      {!pending && result?.ok && (
        <div className="space-y-2">
          <p className="text-xs text-stone-500">To: {result.toLabel}</p>
          <label className="block text-sm">
            <span className="sr-only">Subject</span>
            <input
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                setCopied(false);
              }}
              className="w-full rounded-md border border-stone-300 bg-white px-2.5 py-2 text-sm font-medium text-stone-900"
            />
          </label>
          <label className="block text-sm">
            <span className="sr-only">Message</span>
            <textarea
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                setCopied(false);
              }}
              rows={10}
              className="w-full rounded-md border border-stone-300 bg-white px-2.5 py-2 text-sm text-stone-900"
            />
          </label>
          {result.warnings.length > 0 && (
            <ul role="alert" className="space-y-1 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              {result.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}
          <div className="flex items-center gap-3">
            <button type="button" onClick={copy} className="shrink-0 whitespace-nowrap rounded-md bg-emerald-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-800">
              {copied ? "Copied" : "Copy message"}
            </button>
            <p className="text-xs text-stone-500">
              {copyFailed
                ? "Couldn't copy automatically. Select the text above and copy it by hand."
                : result.sample
                  ? "Sample draft from a fixed template, not written by the AI. Nothing is sent from here."
                  : "A draft to review. Nothing is sent from here."}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
