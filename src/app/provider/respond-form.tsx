"use client";

import { useActionState } from "react";
import { COUNTER_DELAYS_MIN, DECLINE_REASONS } from "@/db/schema";
import { confirmReceived, respondToRequest } from "./actions";

export function RespondForm({ requestId }: { requestId: number }) {
  const [state, action, pending] = useActionState(respondToRequest, {});
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="requestId" value={requestId} />
      {state.error && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="submit"
          name="decision"
          value="accepted"
          disabled={pending}
          className="rounded-md bg-brand px-3.5 py-2 text-sm font-medium text-white hover:bg-brand-strong disabled:opacity-50"
        >
          Accept
        </button>
        <select name="reason" defaultValue="" aria-label="Reason for declining" className="rounded-md border border-line-strong bg-surface px-2.5 py-2 text-sm text-ink">
          <option value="">If declining, why?</option>
          {DECLINE_REASONS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
        <button
          type="submit"
          name="decision"
          value="declined"
          disabled={pending}
          className="rounded-md border border-line-strong bg-surface px-3.5 py-2 text-sm font-medium text-ink hover:bg-canvas disabled:opacity-50"
        >
          Decline
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select name="delay" defaultValue="" aria-label="How much later" className="rounded-md border border-line-strong bg-surface px-2.5 py-2 text-sm text-ink">
          <option value="">Can&apos;t make that time? Offer later…</option>
          {COUNTER_DELAYS_MIN.map((m) => (
            <option key={m} value={m}>
              {m < 60 ? `${m} minutes later` : `${m / 60} ${m === 60 ? "hour" : "hours"} later`}
            </option>
          ))}
        </select>
        <button
          type="submit"
          name="decision"
          value="countered"
          disabled={pending}
          className="rounded-md border border-line-strong bg-surface px-3.5 py-2 text-sm font-medium text-ink hover:bg-canvas disabled:opacity-50"
        >
          Offer later time
        </button>
      </div>
    </form>
  );
}

export function ConfirmReceivedForm({ donationId, providerId }: { donationId: number; providerId: number }) {
  const [state, action, pending] = useActionState(confirmReceived, {});
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="donationId" value={donationId} />
      <input type="hidden" name="providerId" value={providerId} />
      {state.error && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="rounded-md bg-brand px-3.5 py-2 text-sm font-medium text-white hover:bg-brand-strong disabled:opacity-50">
        {pending ? "Saving…" : "Confirm received"}
      </button>
    </form>
  );
}
