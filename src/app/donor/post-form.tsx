"use client";

import { SAMPLE_INTAKE } from "@/lib/ai/intake-sample";
import { pacificParts, pickupDefaults } from "@/lib/pacific";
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

const input = "w-full rounded-md border border-line-strong bg-surface px-2.5 py-2 text-sm text-ink";
const label = "mb-1 block text-xs font-medium text-muted";
const initial: PostState = {};

function Items({ rows, setRows }: { rows: Row[]; setRows: (fn: (rs: Row[]) => Row[]) => void }) {
  const set = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch, flag: undefined } : r)));

  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-medium text-ink">What&apos;s available</legend>
      {rows.map((r, i) => (
        <div
          key={i}
          className={`space-y-2 rounded-card border p-3 ${r.flag ? (r.flag.confidence === "low" ? "border-red-300 bg-red-50/40" : "border-amber-300 bg-amber-50/40") : "border-line bg-canvas"}`}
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
            <button type="button" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))} className="text-sm text-muted underline">
              Remove this item
            </button>
          )}
        </div>
      ))}
      <button type="button" onClick={() => setRows((rs) => [...rs, blank()])} className="text-sm font-medium text-brand-strong underline">
        Add another item
      </button>
      <input type="hidden" name="items" value={JSON.stringify(rows)} />
    </fieldset>
  );
}

type Reading = { kind: "idle" } | { kind: "filled"; questions: string[]; sample: boolean } | { kind: "error"; message: string };

function DonationFields(props: { donorId: number; nowMs: number; pending: boolean; error?: string; submit: (data: FormData) => void }) {
  const [message, setMessage] = useState("");
  const [rows, setRows] = useState<Row[]>([blank()]);
  // The pickers start at the next quarter hour with a three-hour window. `defaults` is kept so "Clear form" knows
  // whether anything was changed.
  const [defaults, setDefaults] = useState(() => pickupDefaults(props.nowMs));
  const [pickupDate, setPickupDate] = useState(defaults.date);
  const [pickupFrom, setPickupFrom] = useState(defaults.from);
  const [pickupTo, setPickupTo] = useState(defaults.to);
  // The date picker allows today and the next two days (Pacific time), matching the server's check.
  const minDate = pacificParts(props.nowMs).date;
  const maxDate = pacificParts(props.nowMs + 48 * 3600_000).date;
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
      const p = pickupDefaults(Date.now(), r.windowMin, r.readyInMin);
      setPickupDate(p.date);
      setPickupFrom(p.from);
      setPickupTo(p.to);
      setSuggestionId(r.sample ? "" : String(r.suggestionId));
      setReading({ kind: "filled", questions: r.questions, sample: !!r.sample });
    });
  }

  const pristine =
    message === "" &&
    pickupDate === defaults.date &&
    pickupFrom === defaults.from &&
    pickupTo === defaults.to &&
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
    const fresh = pickupDefaults(Date.now());
    setDefaults(fresh);
    setPickupDate(fresh.date);
    setPickupFrom(fresh.from);
    setPickupTo(fresh.to);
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
        <label htmlFor="message" className="mb-1 block text-sm font-medium text-ink">
          Tell us about it <span className="font-normal text-muted">(optional)</span>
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
            className="rounded-md border border-brand bg-surface px-3 py-1.5 text-sm font-medium text-brand-strong hover:bg-brand-soft disabled:opacity-50"
          >
            {isReading ? "Reading your message…" : "Fill in the items from my message"}
          </button>
          <span className="text-xs text-muted">Automatic, so please check the result.</span>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
          <span>Try an example:</span>
          {SAMPLE_INTAKE.map((ex) => (
            <button
              key={ex.label}
              type="button"
              onClick={() => {
                setMessage(ex.message);
                setReading({ kind: "idle" });
              }}
              className="rounded-full border border-line-strong bg-surface px-2.5 py-1 font-medium text-ink-soft hover:bg-canvas"
            >
              {ex.label}
            </button>
          ))}
        </div>
        {reading.kind === "error" && (
          <p role="alert" className="mt-2 rounded-md border border-line bg-canvas px-3 py-2 text-sm text-ink-soft">
            {reading.message}
          </p>
        )}
        {reading.kind === "filled" && (
          <div role="status" className="mt-2 space-y-1 rounded-md border border-brand-line bg-brand-soft px-3 py-2 text-sm text-brand-strong">
            <p>
              {reading.sample
                ? "Sample result for this example message (stored answer, not the AI). Please check each item before posting."
                : "I filled in the items below from your message. Please check each one before posting."}
            </p>
            {reading.questions.length > 0 && (
              <ul className="list-disc pl-5 text-brand-strong">
                {reading.questions.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <Items rows={rows} setRows={setRows} />

      <div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={label} htmlFor="pickupDate">Ready for pickup</label>
            <input id="pickupDate" name="pickupDate" type="date" required min={minDate} max={maxDate} value={pickupDate} onChange={(e) => setPickupDate(e.target.value)} className={input} />
          </div>
          <div>
            <label className={label} htmlFor="pickupFrom">Someone can come between</label>
            <div className="flex items-center gap-2">
              <input id="pickupFrom" name="pickupFrom" type="time" step={900} required value={pickupFrom} onChange={(e) => setPickupFrom(e.target.value)} className={input} aria-label="Earliest pickup time" />
              <span className="text-sm text-muted">and</span>
              <input id="pickupTo" name="pickupTo" type="time" step={900} required value={pickupTo} onChange={(e) => setPickupTo(e.target.value)} className={input} aria-label="Latest pickup time" />
            </div>
          </div>
        </div>
        <p className="mt-1 text-xs text-muted">Pacific time. The window has to be on the pickup date.</p>
      </div>

      {props.error && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {props.error}
        </p>
      )}
      <div className="flex items-center gap-3">
        <button type="submit" disabled={props.pending} className="rounded-md bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-strong disabled:opacity-50">
          {props.pending ? "Posting…" : "Post donation"}
        </button>
        <button
          type="button"
          onClick={clearForm}
          disabled={props.pending || pristine}
          className="rounded-md border border-line-strong bg-surface px-3.5 py-2.5 text-sm font-medium text-ink hover:bg-canvas disabled:opacity-50"
        >
          Clear form
        </button>
      </div>
    </form>
  );
}

export function PostForm({ donorId, nowMs }: { donorId: number; nowMs: number }) {
  const [state, action, pending] = useActionState(postDonation, initial);
  // The form keeps what was typed when the donor picker changes, so the result of the last post is shown only
  // for the donor who made it.
  const [postedFor, setPostedFor] = useState<number | null>(null);
  const mine = postedFor === donorId;
  // The fields remount (and start blank) only when a post succeeds. A later error must not wipe what the donor typed,
  // so the key changes on a new success and not whenever the latest result isn't one.
  const [formKey, setFormKey] = useState<number | "draft">("draft");
  if (state.ok && state.donationId !== undefined && state.donationId !== formKey) setFormKey(state.donationId);

  return (
    <div className="space-y-5">
      {state.ok && mine && (
        <p role="status" className="rounded-md border border-brand-line bg-brand-soft px-3 py-2 text-sm text-brand-strong">
          Thank you. Your donation is posted and the dispatcher can see it now.
        </p>
      )}
      {/* Remount the fields after a successful post so the next donation starts blank. */}
      <DonationFields
        key={formKey}
        donorId={donorId}
        nowMs={nowMs}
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
