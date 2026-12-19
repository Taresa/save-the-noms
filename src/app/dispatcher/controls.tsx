"use client";

import { useActionState, useState } from "react";
import { advanceDonation, claimDonation, setProvider, type ActionState } from "./actions";

type Storage = "ambient" | "refrigerated" | "frozen";
const none: ActionState = {};

export type DriverOption = { id: number; name: string; foodHandlerCard: boolean; boxTruckQualified: boolean; availability: string | null; activePickups: number };
export type VehicleOption = { id: number; name: string; type: "van" | "box_truck"; capacityLbs: number; refrigerated: boolean; freezer: boolean; activePickups: number };
export type ProviderOption = { id: number; name: string; area: string; hasRefrigeration: boolean; hasFreezer: boolean; needProfile: string | null };

function storageOk(c: { refrigerated?: boolean; freezer?: boolean; hasRefrigeration?: boolean; hasFreezer?: boolean }, need: Storage) {
  const fridge = c.refrigerated ?? c.hasRefrigeration ?? false;
  const freezer = c.freezer ?? c.hasFreezer ?? false;
  return need === "frozen" ? freezer : need === "refrigerated" ? fridge || freezer : true;
}

const field = "w-full rounded-md border border-stone-300 bg-white px-2.5 py-2 text-sm text-stone-900 disabled:bg-stone-100";
const primary = "rounded-md bg-emerald-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50";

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

export function ClaimForm(props: {
  donationId: number;
  storage: Storage;
  totalLbs: number;
  drivers: DriverOption[];
  vehicles: VehicleOption[];
  providers: ProviderOption[];
}) {
  const [state, action, pending] = useActionState(claimDonation, none);
  const [driverId, setDriverId] = useState("");
  const [vehicleId, setVehicleId] = useState("");

  const driver = props.drivers.find((d) => String(d.id) === driverId);
  const vehicle = props.vehicles.find((v) => String(v.id) === vehicleId);
  const crossWarning =
    driver && vehicle && vehicle.type === "box_truck" && !driver.boxTruckQualified ? `${driver.name} isn't qualified to drive the ${vehicle.name}.` : null;

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="donationId" value={props.donationId} />
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-stone-700">Driver</span>
        <select name="driverId" required value={driverId} onChange={(e) => setDriverId(e.target.value)} className={field}>
          <option value="">Choose a driver…</option>
          {props.drivers.map((d) => (
            <option key={d.id} value={d.id} disabled={!d.foodHandlerCard}>
              {d.name} · {d.availability ?? "availability unknown"} · {d.activePickups} active{d.foodHandlerCard ? "" : " · no food handler card"}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-stone-700">Vehicle</span>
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
        <span className="mb-1 block font-medium text-stone-700">
          Destination <span className="font-normal text-stone-500">(optional; set it any time before delivery)</span>
        </span>
        <select name="providerId" defaultValue="" className={field}>
          <option value="">Not chosen yet</option>
          {props.providers.map((p) => (
            <option key={p.id} value={p.id} disabled={!storageOk(p, props.storage)}>
              {providerLabel(p, props.storage)}
            </option>
          ))}
        </select>
      </label>
      {crossWarning && <p className="text-sm text-amber-800">{crossWarning}</p>}
      <Message state={state} />
      <button type="submit" disabled={pending || !!crossWarning} className={primary}>
        {pending ? "Claiming…" : "Claim and assign"}
      </button>
    </form>
  );
}

export function ProviderForm(props: { donationId: number; storage: Storage; providers: ProviderOption[]; currentId: number | null }) {
  const [state, action, pending] = useActionState(setProvider, none);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="donationId" value={props.donationId} />
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-stone-700">Destination</span>
        <select name="providerId" required defaultValue={props.currentId ?? ""} className={field}>
          <option value="">Choose a food provider…</option>
          {props.providers.map((p) => (
            <option key={p.id} value={p.id} disabled={!storageOk(p, props.storage)}>
              {providerLabel(p, props.storage)}
            </option>
          ))}
        </select>
      </label>
      <Message state={state} />
      <button type="submit" disabled={pending} className="rounded-md border border-stone-300 bg-white px-3.5 py-2 text-sm font-medium text-stone-800 hover:bg-stone-50 disabled:opacity-50">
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
