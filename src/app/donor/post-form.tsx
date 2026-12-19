"use client";

import { startTransition, useActionState, useState } from "react";
import { postDonation, type PostState } from "./actions";

type Row = { description: string; quantity: string; unit: string; estimatedLbs: string; storageType: string; perishability: string };
const blank = (): Row => ({ description: "", quantity: "", unit: "", estimatedLbs: "", storageType: "refrigerated", perishability: "high" });

const input = "w-full rounded-md border border-stone-300 bg-white px-2.5 py-2 text-sm text-stone-900";
const label = "mb-1 block text-xs font-medium text-stone-600";
const initial: PostState = {};

function Items() {
  const [rows, setRows] = useState<Row[]>([blank()]);
  const set = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-medium text-stone-800">What&apos;s available</legend>
      {rows.map((r, i) => (
        <div key={i} className="space-y-2 rounded-lg border border-stone-200 bg-stone-50 p-3">
          <div>
            <label className={label} htmlFor={`desc-${i}`}>Item</label>
            <input id={`desc-${i}`} className={input} value={r.description} onChange={(e) => set(i, { description: e.target.value })} placeholder="e.g. Lasagna trays" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className={label} htmlFor={`qty-${i}`}>Quantity</label>
              <input id={`qty-${i}`} className={input} inputMode="decimal" value={r.quantity} onChange={(e) => set(i, { quantity: e.target.value })} placeholder="6" />
            </div>
            <div>
              <label className={label} htmlFor={`unit-${i}`}>Unit</label>
              <input id={`unit-${i}`} className={input} value={r.unit} onChange={(e) => set(i, { unit: e.target.value })} placeholder="trays" />
            </div>
            <div>
              <label className={label} htmlFor={`lbs-${i}`}>About (lbs)</label>
              <input id={`lbs-${i}`} className={input} inputMode="decimal" value={r.estimatedLbs} onChange={(e) => set(i, { estimatedLbs: e.target.value })} placeholder="90" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={label} htmlFor={`store-${i}`}>Keep it</label>
              <select id={`store-${i}`} className={input} value={r.storageType} onChange={(e) => set(i, { storageType: e.target.value })}>
                <option value="ambient">Room temperature</option>
                <option value="refrigerated">Refrigerated</option>
                <option value="frozen">Frozen</option>
              </select>
            </div>
            <div>
              <label className={label} htmlFor={`perish-${i}`}>How soon does it spoil?</label>
              <select id={`perish-${i}`} className={input} value={r.perishability} onChange={(e) => set(i, { perishability: e.target.value })}>
                <option value="high">Within a day (cooked, dairy, fresh meat)</option>
                <option value="medium">A few days (produce, bakery)</option>
                <option value="low">Weeks or more (canned, frozen, whole produce)</option>
              </select>
            </div>
          </div>
          {rows.length > 1 && (
            <button type="button" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))} className="text-sm text-stone-600 underline">
              Remove this item
            </button>
          )}
        </div>
      ))}
      <button type="button" onClick={() => setRows((rs) => [...rs, blank()])} className="text-sm font-medium text-emerald-800 underline">
        Add another item
      </button>
      <input type="hidden" name="items" value={JSON.stringify(rows)} />
    </fieldset>
  );
}

export function PostForm({ donorId }: { donorId: number }) {
  const [state, action, pending] = useActionState(postDonation, initial);

  return (
    // Submit through a transition instead of the `action` prop. React resets form controls after an
    // `action` completes, which would make the selects show a value that differs from the item state.
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="space-y-5"
    >
      <input type="hidden" name="donorId" value={donorId} />
      {state.ok && (
        <p role="status" className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          Thank you. Your donation is posted and the dispatcher can see it now.
        </p>
      )}
      {/* Remount the fields after a successful post so the next donation starts blank. */}
      <div key={state.ok ? state.donationId : "draft"} className="space-y-5">
        <div>
          <label htmlFor="message" className="mb-1 block text-sm font-medium text-stone-800">
            Tell us about it <span className="font-normal text-stone-500">(optional)</span>
          </label>
          <textarea
            id="message"
            name="message"
            rows={3}
            className={input}
            placeholder="Canceled party of 40. About 6 trays of chicken alfredo and some salad, ready now."
          />
        </div>
        <Items />
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={label} htmlFor="readyInMin">Ready for pickup</label>
            <select id="readyInMin" name="readyInMin" defaultValue="0" className={input}>
              <option value="0">Now</option>
              <option value="60">In 1 hour</option>
              <option value="120">In 2 hours</option>
              <option value="240">In 4 hours</option>
            </select>
          </div>
          <div>
            <label className={label} htmlFor="windowMin">Someone can come within</label>
            <select id="windowMin" name="windowMin" defaultValue="180" className={input}>
              <option value="120">2 hours</option>
              <option value="180">3 hours</option>
              <option value="360">6 hours</option>
              <option value="720">12 hours</option>
            </select>
          </div>
        </div>
      </div>
      {state.error && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="rounded-md bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50">
        {pending ? "Posting…" : "Post donation"}
      </button>
    </form>
  );
}
