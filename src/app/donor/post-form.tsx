"use client";

import { SAMPLE_INTAKE } from "@/lib/ai/intake-sample";
import { startTransition, useActionState, useState, useTransition } from "react";
import { postDonation, type PostState } from "./actions";
import { suggestFromMessage } from "./ai-actions";

type Row = {
  description: string;
  quantity: string;
  unit: string;
  estimatedLbs: string;
  storageType: string;
  perishability: string;
  // Set when the AI filled the row in and wasn't fully sure. Cleared as soon as the donor edits the row.
  flag?: { confidence: "medium" | "low"; note: string };
};
const blank = (): Row => ({ description: "", quantity: "", unit: "", estimatedLbs: "", storageType: "refrigerated", perishability: "high" });

const input = "w-full rounded-md border border-stone-300 bg-white px-2.5 py-2 text-sm text-stone-900";
const label = "mb-1 block text-xs font-medium text-stone-600";
const initial: PostState = {};

function Items({ rows, setRows }: { rows: Row[]; setRows: (fn: (rs: Row[]) => Row[]) => void }) {
  const set = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch, flag: undefined } : r)));

  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-medium text-stone-800">What&apos;s available</legend>
      {rows.map((r, i) => (
        <div
          key={i}
          className={`space-y-2 rounded-lg border p-3 ${r.flag ? (r.flag.confidence === "low" ? "border-red-300 bg-red-50/40" : "border-amber-300 bg-amber-50/40") : "border-stone-200 bg-stone-50"}`}
        >
          {r.flag && (
            <p className={`text-sm ${r.flag.confidence === "low" ? "text-red-800" : "text-amber-900"}`}>
              <span className="font-medium">{r.flag.confidence === "low" ? "Please check this one. " : "Worth a quick look. "}</span>
              {r.flag.note}
            </p>
          )}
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

type Reading = { kind: "idle" } | { kind: "filled"; questions: string[]; sample: boolean } | { kind: "error"; message: string };

function DonationFields(props: { donorId: number; pending: boolean; error?: string; submit: (data: FormData) => void }) {
  const [message, setMessage] = useState("");
  const [rows, setRows] = useState<Row[]>([blank()]);
  const [readyInMin, setReadyInMin] = useState("0");
  const [windowMin, setWindowMin] = useState("180");
  const [suggestionId, setSuggestionId] = useState("");
  const [reading, setReading] = useState<Reading>({ kind: "idle" });
  const [isReading, startReading] = useTransition();

  function fillFromMessage() {
    startReading(async () => {
      const r = await suggestFromMessage(message);
      if (!r.ok) {
        setReading({ kind: "error", message: r.error });
        return;
      }
      setRows(
        r.items.map((i) => ({
          description: i.description,
          quantity: String(i.quantity),
          unit: i.unit,
          estimatedLbs: String(Math.round(i.estimatedLbs)),
          storageType: i.storageType,
          perishability: i.perishability,
          flag: i.confidence === "high" ? undefined : { confidence: i.confidence, note: i.note || "I wasn't sure about this one." },
        })),
      );
      setReadyInMin(String(r.readyInMin));
      setWindowMin(String(r.windowMin));
      setSuggestionId(r.sample ? "" : String(r.suggestionId));
      setReading({ kind: "filled", questions: r.questions, sample: !!r.sample });
    });
  }

  const pristine =
    message === "" &&
    readyInMin === "0" &&
    windowMin === "180" &&
    rows.length === 1 &&
    !rows[0].description &&
    !rows[0].quantity &&
    !rows[0].unit &&
    !rows[0].estimatedLbs &&
    rows[0].storageType === "refrigerated" &&
    rows[0].perishability === "high";

  function clearForm() {
    setMessage("");
    setRows([blank()]);
    setReadyInMin("0");
    setWindowMin("180");
    setSuggestionId("");
    setReading({ kind: "idle" });
  }

  return (
    // Submit through a transition instead of the `action` prop. React resets form controls after an
    // `action` completes, which would make the selects show a value that differs from the item state.
    <form
      onSubmit={(e) => {
        e.preventDefault();
        props.submit(new FormData(e.currentTarget));
      }}
      className="space-y-5"
    >
      <input type="hidden" name="donorId" value={props.donorId} />
      <input type="hidden" name="suggestionId" value={suggestionId} />
      <div>
        <label htmlFor="message" className="mb-1 block text-sm font-medium text-stone-800">
          Tell us about it <span className="font-normal text-stone-500">(optional)</span>
        </label>
        <textarea
          id="message"
          name="message"
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className={input}
          placeholder="Canceled party of 40. About 6 trays of chicken alfredo and some salad, ready now."
        />
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={fillFromMessage}
            disabled={isReading || message.trim().length < 3}
            className="rounded-md border border-emerald-700 bg-white px-3 py-1.5 text-sm font-medium text-emerald-800 hover:bg-emerald-50 disabled:opacity-50"
          >
            {isReading ? "Reading your message…" : "Fill in the items from my message"}
          </button>
          <span className="text-xs text-stone-500">Automatic, so please check the result.</span>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-stone-600">
          <span>Try an example:</span>
          {SAMPLE_INTAKE.map((ex) => (
            <button
              key={ex.label}
              type="button"
              onClick={() => {
                setMessage(ex.message);
                setReading({ kind: "idle" });
              }}
              className="rounded-full border border-stone-300 bg-white px-2.5 py-1 font-medium text-stone-700 hover:bg-stone-50"
            >
              {ex.label}
            </button>
          ))}
        </div>
        {reading.kind === "error" && (
          <p role="alert" className="mt-2 rounded-md border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-700">
            {reading.message}
          </p>
        )}
        {reading.kind === "filled" && (
          <div role="status" className="mt-2 space-y-1 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
            <p>
              {reading.sample
                ? "Sample result for this example message (stored answer, not the AI). Please check each item before posting."
                : "I filled in the items below from your message. Please check each one before posting."}
            </p>
            {reading.questions.length > 0 && (
              <ul className="list-disc pl-5 text-emerald-900">
                {reading.questions.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <Items rows={rows} setRows={setRows} />

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={label} htmlFor="readyInMin">Ready for pickup</label>
          <select id="readyInMin" name="readyInMin" value={readyInMin} onChange={(e) => setReadyInMin(e.target.value)} className={input}>
            <option value="0">Now</option>
            <option value="60">In 1 hour</option>
            <option value="120">In 2 hours</option>
            <option value="240">In 4 hours</option>
          </select>
        </div>
        <div>
          <label className={label} htmlFor="windowMin">Someone can come within</label>
          <select id="windowMin" name="windowMin" value={windowMin} onChange={(e) => setWindowMin(e.target.value)} className={input}>
            <option value="120">2 hours</option>
            <option value="180">3 hours</option>
            <option value="360">6 hours</option>
            <option value="720">12 hours</option>
          </select>
        </div>
      </div>

      {props.error && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {props.error}
        </p>
      )}
      <div className="flex items-center gap-3">
        <button type="submit" disabled={props.pending} className="rounded-md bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50">
          {props.pending ? "Posting…" : "Post donation"}
        </button>
        <button
          type="button"
          onClick={clearForm}
          disabled={props.pending || pristine}
          className="rounded-md border border-stone-300 bg-white px-3.5 py-2.5 text-sm font-medium text-stone-800 hover:bg-stone-50 disabled:opacity-50"
        >
          Clear form
        </button>
      </div>
    </form>
  );
}

export function PostForm({ donorId }: { donorId: number }) {
  const [state, action, pending] = useActionState(postDonation, initial);
  // The form keeps what was typed when the donor picker changes, so the result of the last post is shown only
  // for the donor who made it.
  const [postedFor, setPostedFor] = useState<number | null>(null);
  const mine = postedFor === donorId;

  return (
    <div className="space-y-5">
      {state.ok && mine && (
        <p role="status" className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          Thank you. Your donation is posted and the dispatcher can see it now.
        </p>
      )}
      {/* Remount the fields after a successful post so the next donation starts blank. */}
      <DonationFields
        key={state.ok ? state.donationId : "draft"}
        donorId={donorId}
        pending={pending}
        error={mine ? state.error : undefined}
        submit={(data) => {
          setPostedFor(donorId);
          startTransition(() => action(data));
        }}
      />
    </div>
  );
}
