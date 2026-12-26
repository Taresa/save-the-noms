"use client";

import { useActionState, useState, useTransition } from "react";
import { acceptCounter, advanceDonation, askDestination, askNextDestination, callDrivers, claimDonation, setProvider, type ActionState } from "./actions";
import { availabilityWarning, checkAvailability, summarizeAvailability, type Availability } from "@/lib/availability";
import { overlappingBookings, type Booking } from "@/lib/rules";
import { formatTime } from "@/lib/format";
import { suggestDestinations, type MatchActionResult } from "./ai-actions";
import { Avatar } from "@/components/avatar";
import type { AvatarKey } from "@/db/schema";

type Storage = "ambient" | "refrigerated" | "frozen";
const none: ActionState = {};

export type DriverOption = { id: number; name: string; volunteerId: number | null; avatar: AvatarKey | null; foodHandlerCard: boolean; boxTruckQualified: boolean; availability: string | null; schedule: Availability | null; activePickups: number; bookings: Booking[] };
export type VehicleOption = { id: number; name: string; type: "van" | "box_truck"; capacityLbs: number; refrigerated: boolean; freezer: boolean; activePickups: number; bookings: Booking[] };
export type ProviderOption = { id: number; name: string; area: string; hasRefrigeration: boolean; hasFreezer: boolean; needProfile: string | null };

function storageOk(c: { refrigerated?: boolean; freezer?: boolean; hasRefrigeration?: boolean; hasFreezer?: boolean }, need: Storage) {
  const fridge = c.refrigerated ?? c.hasRefrigeration ?? false;
  const freezer = c.freezer ?? c.hasFreezer ?? false;
  return need === "frozen" ? freezer : need === "refrigerated" ? fridge || freezer : true;
}

/** Tacked onto a driver in the dropdown, so the dispatcher sees who is free before choosing. */
function availabilityNote(check: ReturnType<typeof checkAvailability> | null): string {
  if (!check) return "";
  if (check.kind === "outside") return " · not available then";
  if (check.kind === "partial") return " · only part of the window";
  if (check.kind === "paused") return " · marked not available";
  if (check.kind === "inactive") return " · not active";
  return "";
}

const field = "field";
const primary = "btn btn-primary";

function Message({ state }: { state: ActionState }) {
  if (!state.error) return null;
  return (
    <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
      {state.error}
    </p>
  );
}

function providerLabel(p: ProviderOption, need: Storage) {
  const ok = storageOk(p, need);
  return `${p.name} (${p.area})${ok ? "" : ` – no ${need} storage`}`;
}

const FIT_STYLE = {
  strong: "bg-brand-soft text-brand-strong",
  reasonable: "bg-sunken text-ink-soft",
  weak: "bg-amber-100 text-amber-900",
} as const;

/**
 * Asks the matcher for ranked destinations. It only fills in the destination dropdown when the dispatcher
 * clicks "Use this"; it never chooses for them.
 */
function DestinationSuggester(props: {
  donationId: number;
  providers: ProviderOption[];
  chosenId: string;
  onPick: (providerId: string, suggestionId: string) => void;
}) {
  const [result, setResult] = useState<MatchActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const nameOf = (id: number) => props.providers.find((p) => p.id === id);

  function ask() {
    startTransition(async () => {
      setResult(await suggestDestinations(props.donationId));
    });
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={ask}
        disabled={pending}
        className="btn btn-ai"
      >
        {pending ? "Thinking…" : result?.ok ? "Suggest again" : "Suggest destinations"}
      </button>
      {result && !result.ok && <p className="text-sm text-muted">{result.error}</p>}
      {result?.ok && (
        <div className="space-y-2">
          <ol className="space-y-2">
            {result.suggestions.map((s, i) => {
              const p = nameOf(s.providerId);
              if (!p) return null;
              const chosen = props.chosenId === String(p.id);
              return (
                <li key={p.id} className="rounded-md border border-line bg-canvas p-2.5 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium text-ink">
                      {i + 1}. {p.name} <span className="font-normal text-muted">({p.area})</span>
                    </p>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${FIT_STYLE[s.fit]}`}>{s.fit}</span>
                  </div>
                  <p className="mt-1 text-ink-soft">{s.reason}</p>
                  {result.history[p.id] && <p className="mt-1 text-amber-800">Ranked lower: {result.history[p.id]}.</p>}
                  <button
                    type="button"
                    onClick={() => props.onPick(String(p.id), result.sample ? "" : String(result.suggestionId))}
                    disabled={chosen}
                    className="mt-1.5 text-sm font-medium text-brand-strong underline disabled:text-muted disabled:no-underline"
                  >
                    {chosen ? "Selected" : "Use this"}
                  </button>
                </li>
              );
            })}
          </ol>
          {result.caution && <p className="text-sm text-amber-800">{result.caution}</p>}
          <p className="text-xs text-muted">
            {result.sample
              ? "Sample ranking from simple rules (distance, room, word matches), not from the AI. You choose where the food goes."
              : "Suggestions are a starting point. You choose where the food goes."}
          </p>
        </div>
      )}
    </div>
  );
}

export type HelpState = {
  /** Drivers who could take this load and haven't been asked. */
  canAsk: number;
  replies: { driverId: number; name: string; status: "asked" | "coming" | "cant"; startAt: number | null }[];
};

/** Asks free drivers for help and lists their answers. "Choose" only fills in the driver; claiming is still up to the dispatcher. */
function DriverHelp({ donationId, help, chosenId, onChoose }: { donationId: number; help: HelpState; chosenId: string; onChoose: (id: string) => void }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const coming = help.replies.filter((r) => r.status === "coming").sort((a, b) => a.startAt! - b.startAt!);
  const waiting = help.replies.filter((r) => r.status === "asked").map((r) => r.name);
  const cant = help.replies.filter((r) => r.status === "cant").map((r) => r.name);
  const count = `${help.canAsk} ${help.canAsk === 1 ? "driver" : "drivers"}`;

  return (
    <div className="space-y-2 rounded-md border border-line bg-canvas p-3 text-sm">
      <p className="font-medium text-ink">Need a driver?</p>
      {coming.length > 0 && (
        <ul className="space-y-1">
          {coming.map((r) => (
            <li key={r.driverId} className="flex items-center justify-between gap-2">
              <span className="text-ink-soft">
                <span className="font-medium text-ink">{r.name}</span> can start around {formatTime(new Date(r.startAt!))}
              </span>
              <button
                type="button"
                onClick={() => onChoose(String(r.driverId))}
                disabled={chosenId === String(r.driverId)}
                className="font-medium text-brand-strong underline disabled:text-muted disabled:no-underline"
              >
                {chosenId === String(r.driverId) ? "Chosen" : "Choose"}
              </button>
            </li>
          ))}
        </ul>
      )}
      {waiting.length > 0 && <p className="text-muted">No reply yet: {waiting.join(", ")}.</p>}
      {cant.length > 0 && <p className="text-muted">Can&apos;t: {cant.join(", ")}.</p>}
      {help.canAsk > 0 ? (
        <button
          type="button"
          disabled={pending}
          onClick={() => startTransition(async () => setError((await callDrivers(donationId)).error ?? ""))}
          className="btn btn-outline"
        >
          {pending ? "Asking…" : `Ask ${count} for help`}
        </button>
      ) : (
        help.replies.length === 0 && <p className="text-muted">Nobody to ask: the pickup window has passed, or no driver with a food handler card is free for it.</p>
      )}
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

export function ClaimForm(props: {
  donationId: number;
  storage: Storage;
  totalLbs: number;
  pickupWindow: { start: number; end: number };
  drivers: DriverOption[];
  help: HelpState;
  vehicles: VehicleOption[];
  providers: ProviderOption[];
}) {
  const [state, action, pending] = useActionState(claimDonation, none);
  const [driverId, setDriverId] = useState("");
  const [vehicleId, setVehicleId] = useState("");
  const [providerId, setProviderId] = useState("");
  const [suggestionId, setSuggestionId] = useState("");

  const driver = props.drivers.find((d) => String(d.id) === driverId);
  const vehicle = props.vehicles.find((v) => String(v.id) === vehicleId);
  const crossWarning =
    driver && vehicle && vehicle.type === "box_truck" && !driver.boxTruckQualified ? `${driver.name} isn't qualified to drive the ${vehicle.name}.` : null;

  // Advisory, like the double-booking note below: plans change and the volunteer may say yes, so the dispatcher can still assign.
  const availabilityOf = (d: DriverOption) => (d.schedule ? checkAvailability(props.pickupWindow, d.schedule) : null);
  const driverCheck = driver ? availabilityOf(driver) : null;
  const availabilityMessage = driver && driverCheck ? availabilityWarning(driver.name, driverCheck) : null;

  // Advisory only: the dispatcher may still assign (a driver can do back-to-back pickups), but should know.
  const clashes = [
    ...(driver ? overlappingBookings(props.pickupWindow, driver.bookings, props.donationId).map((b) => ({ who: driver.name, b })) : []),
    ...(vehicle ? overlappingBookings(props.pickupWindow, vehicle.bookings, props.donationId).map((b) => ({ who: vehicle.name, b })) : []),
  ];

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="donationId" value={props.donationId} />
      <DriverHelp donationId={props.donationId} help={props.help} chosenId={driverId} onChoose={setDriverId} />
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-ink-soft">Driver</span>
        <select name="driverId" required value={driverId} onChange={(e) => setDriverId(e.target.value)} className={field}>
          <option value="">Choose a driver…</option>
          {props.drivers.map((d) => (
            <option key={d.id} value={d.id} disabled={!d.foodHandlerCard}>
              {d.name} · {d.schedule ? summarizeAvailability(d.schedule.windows) : (d.availability ?? "availability unknown")} · {d.activePickups} active
              {d.foodHandlerCard ? "" : " · no food handler card"}
              {availabilityNote(availabilityOf(d))}
            </option>
          ))}
        </select>
      </label>
      {/* A dropdown can't hold links, so the chosen driver's profile link sits under it. A new tab keeps this form as it is. */}
      {driver?.volunteerId && (
        <p className="flex items-center gap-2 text-sm">
          <Avatar avatar={driver.avatar} name={driver.name} size="sm" />
          <a href={`/dispatcher/volunteers?volunteer=${driver.volunteerId}`} target="_blank" rel="noopener" className="font-medium text-brand-strong underline">
            View {driver.name}&apos;s profile (opens in a new tab)
          </a>
        </p>
      )}
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-ink-soft">Vehicle</span>
        <select name="vehicleId" required value={vehicleId} onChange={(e) => setVehicleId(e.target.value)} className={field}>
          <option value="">Choose a vehicle…</option>
          {props.vehicles.map((v) => {
            const cold = storageOk(v, props.storage);
            const fits = props.totalLbs <= v.capacityLbs;
            const why = !cold ? ` · can't hold ${props.storage}` : !fits ? " · too small for this load" : "";
            return (
              <option key={v.id} value={v.id} disabled={!cold || !fits}>
                {v.name} · {v.capacityLbs.toLocaleString("en-US")} lbs · {v.activePickups} active{why}
              </option>
            );
          })}
        </select>
      </label>
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-ink-soft">
          Destination <span className="font-normal text-muted">(optional; set it any time before delivery)</span>
        </span>
        <select name="providerId" value={providerId} onChange={(e) => setProviderId(e.target.value)} className={field}>
          <option value="">Not chosen yet</option>
          {props.providers.map((p) => (
            <option key={p.id} value={p.id} disabled={!storageOk(p, props.storage)}>
              {providerLabel(p, props.storage)}
            </option>
          ))}
        </select>
      </label>
      <input type="hidden" name="suggestionId" value={suggestionId} />
      <DestinationSuggester
        donationId={props.donationId}
        providers={props.providers}
        chosenId={providerId}
        onPick={(p, s) => {
          setProviderId(p);
          setSuggestionId(s);
        }}
      />
      {crossWarning && <p className="text-sm text-amber-800">{crossWarning}</p>}
      {availabilityMessage && driver && (
        <div role="status" className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <p className="font-medium">Driver may not be available</p>
          <p className="mt-1">{availabilityMessage}</p>
          {driver.schedule && driver.schedule.windows.length > 0 && <p className="mt-1">Their usual times: {summarizeAvailability(driver.schedule.windows)} (Pacific).</p>}
          <p className="mt-1 text-xs">You can still assign this. Check with them first.</p>
        </div>
      )}
      {clashes.length > 0 && (
        <div role="status" className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <p className="font-medium">Possible double-booking</p>
          <ul className="mt-1 list-disc pl-5">
            {clashes.map(({ who, b }) => (
              <li key={`${who}-${b.donationId}`}>
                {who} is already due at {b.donorName}, {formatTime(new Date(b.start))} to {formatTime(new Date(b.end))}.
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs">You can still assign this. Check the two pickups can both be made.</p>
        </div>
      )}
      <Message state={state} />
      <button type="submit" disabled={pending || !!crossWarning} className={primary}>
        {pending ? "Claiming…" : "Claim and assign"}
      </button>
    </form>
  );
}

export function ProviderForm(props: { donationId: number; storage: Storage; providers: ProviderOption[]; currentId: number | null }) {
  const [state, action, pending] = useActionState(setProvider, none);
  const [providerId, setProviderId] = useState(props.currentId ? String(props.currentId) : "");
  const [suggestionId, setSuggestionId] = useState("");
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="donationId" value={props.donationId} />
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-ink-soft">Destination</span>
        <select name="providerId" required value={providerId} onChange={(e) => setProviderId(e.target.value)} className={field}>
          <option value="">Choose a food provider…</option>
          {props.providers.map((p) => (
            <option key={p.id} value={p.id} disabled={!storageOk(p, props.storage)}>
              {providerLabel(p, props.storage)}
            </option>
          ))}
        </select>
      </label>
      <input type="hidden" name="suggestionId" value={suggestionId} />
      <DestinationSuggester
        donationId={props.donationId}
        providers={props.providers}
        chosenId={providerId}
        onPick={(p, s) => {
          setProviderId(p);
          setSuggestionId(s);
        }}
      />
      <Message state={state} />
      <button type="submit" disabled={pending} className="btn btn-outline">
        {pending ? "Saving…" : props.currentId ? "Change destination" : "Set destination"}
      </button>
    </form>
  );
}

export function AdvanceButton(props: { donationId: number; to: "picked_up" | "delivered"; label: string }) {
  const [state, action, pending] = useActionState(advanceDonation, none);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="donationId" value={props.donationId} />
      <input type="hidden" name="to" value={props.to} />
      <Message state={state} />
      <button type="submit" disabled={pending} className={primary}>
        {pending ? "Saving…" : props.label}
      </button>
    </form>
  );
}

/** Asks the chosen destination whether it can take this load. The answer shows up here once they respond. */
export function AskButton(props: { donationId: number; providerName: string; declined: boolean }) {
  const [state, action, pending] = useActionState(askDestination, none);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="donationId" value={props.donationId} />
      <label className="flex items-start gap-2 text-sm text-ink-soft">
        <input type="checkbox" name="autoFallThrough" className="mt-0.5" />
        <span>If they decline, automatically ask the next best destination</span>
      </label>
      <Message state={state} />
      <button type="submit" disabled={pending} className="btn btn-outline">
        {pending ? "Asking…" : props.declined ? `Ask ${props.providerName} again` : `Ask ${props.providerName} if they can take it`}
      </button>
    </form>
  );
}

export function AskNextButton(props: { donationId: number }) {
  const [state, action, pending] = useActionState(askNextDestination, none);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="donationId" value={props.donationId} />
      <Message state={state} />
      <button type="submit" disabled={pending} className={primary}>
        {pending ? "Asking…" : "Ask the next one"}
      </button>
    </form>
  );
}

export function AcceptCounterButton(props: { donationId: number; label: string }) {
  const [state, action, pending] = useActionState(acceptCounter, none);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="donationId" value={props.donationId} />
      <Message state={state} />
      <button type="submit" disabled={pending} className={primary}>
        {pending ? "Saving…" : props.label}
      </button>
    </form>
  );
}
