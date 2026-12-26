"use client";

import { useActionState } from "react";
import { answerCall } from "./actions";

export function HelpForm({ callId, options }: { callId: number; options: { delay: number; label: string }[] }) {
  const [state, action, pending] = useActionState(answerCall, {});
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="callId" value={callId} />
      <p className="text-sm font-medium text-ink-soft">I can start:</p>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button key={o.delay} type="submit" name="answer" value={o.delay} disabled={pending} className="btn btn-primary">
            {o.label}
          </button>
        ))}
        <button type="submit" name="answer" value="cant" disabled={pending} className="btn btn-outline">
          I can&apos;t
        </button>
      </div>
      {state.error && (
        <p role="alert" className="text-sm text-red-700">
          {state.error}
        </p>
      )}
    </form>
  );
}
