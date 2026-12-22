"use client";

import { useActionState } from "react";
import { respondToShift } from "./shift-actions";

/** Accept and decline buttons for one shift. */
export function RespondButtons({ assignmentId, volunteerId, status }: { assignmentId: number; volunteerId: number; status: "invited" | "accepted" }) {
  const [state, action, pending] = useActionState(respondToShift, {});
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="assignmentId" value={assignmentId} />
      <input type="hidden" name="volunteerId" value={volunteerId} />
      <div className="flex flex-wrap gap-2">
        {status === "invited" && (
          <button type="submit" name="answer" value="accepted" disabled={pending} className="btn btn-primary">
            {pending ? "Saving…" : "Accept"}
          </button>
        )}
        <button type="submit" name="answer" value="declined" disabled={pending} className="btn btn-outline">
          {status === "accepted" ? "I can't make it" : "Decline"}
        </button>
      </div>
      {state.error && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.error}
        </p>
      )}
    </form>
  );
}
