import type { DraftFacts } from "@/lib/ai/draft";

/**
 * Sample-mode drafts made from fixed templates, no model. The facts are the same ones the real writer gets, so
 * the text is accurate by construction. It reads stiffer than a model's draft, which is why the screen labels it
 * a sample.
 */

const itemLine = (i: DraftFacts["items"][number]) => `- ${i.description}: ${i.quantity} ${i.unit}${i.storage === "ambient" ? "" : ` (${i.storage})`}`;

function coldLine(f: DraftFacts, audience: "donor" | "destination" | "driver"): string | null {
  if (f.strictestStorage === "ambient") return null;
  const word = f.strictestStorage === "frozen" ? "frozen" : "cold";
  if (audience === "donor") return `Please keep the ${f.strictestStorage} items ${word} until the driver arrives.`;
  if (audience === "destination") return `This load needs ${f.strictestStorage === "frozen" ? "freezer" : "fridge"} space as soon as it arrives.`;
  return `Keep the load ${word} the whole way.`;
}

export function sampleDraft(f: DraftFacts): { subject: string; body: string } {
  const items = f.items.map(itemLine).join("\n");
  const sign = "Save the Noms dispatch";

  if (f.kind === "donor_pickup") {
    return {
      subject: `Pickup confirmed: ${f.totalWeight}, ${f.pickupWindow.start}`,
      body: [
        `Hi ${f.to.name},`,
        ``,
        `A driver is confirmed to pick up your donation.`,
        ``,
        `Driver: ${f.driver?.name}, ${f.driver?.phone}`,
        `Pickup window: ${f.pickupWindow.start} to ${f.pickupWindow.end}`,
        ``,
        `Items:`,
        items,
        `Total weight: ${f.totalWeight}`,
        coldLine(f, "donor") ? `\n${coldLine(f, "donor")}` : null,
        ``,
        `Thank you for donating.`,
        ``,
        sign,
      ]
        .filter((l) => l !== null)
        .join("\n"),
    };
  }

  if (f.kind === "destination_delivery") {
    return {
      subject: `Incoming load: ${f.totalWeight}, deliver by ${f.deliverBy}`,
      body: [
        `Hi ${f.to.name},`,
        ``,
        `A load from ${f.donor.name} is on its way to ${f.destination?.name}.`,
        ``,
        `Items:`,
        items,
        `Total weight: ${f.totalWeight}`,
        coldLine(f, "destination") ? `\n${coldLine(f, "destination")}` : null,
        ``,
        `Driver: ${f.driver?.name}, ${f.driver?.phone}`,
        `It should be delivered by ${f.deliverBy}.`,
        ``,
        `If you can't receive it, please call the dispatcher as soon as possible.`,
        ``,
        `Thank you,`,
        sign,
      ]
        .filter((l) => l !== null)
        .join("\n"),
    };
  }

  return {
    subject: `Run sheet: ${f.donor.name}, ${f.pickupWindow.start}`,
    body: [
      `Hi ${f.to.name},`,
      ``,
      `Here is your run sheet.${f.vehicle ? ` Vehicle: ${f.vehicle}.` : ""}`,
      ``,
      `PICKUP`,
      `${f.donor.name}, ${f.donor.area}`,
      `Contact: ${f.donor.contactName}, ${f.donor.contactPhone}`,
      `Window: ${f.pickupWindow.start} to ${f.pickupWindow.end}`,
      f.donor.notes ? `Note: ${f.donor.notes}` : null,
      ``,
      `LOAD`,
      items,
      `Total weight: ${f.totalWeight}`,
      coldLine(f, "driver"),
      ``,
      `DROP-OFF`,
      f.destination
        ? `${f.destination.name}, ${f.destination.area}\nContact: ${f.destination.contactName}${f.destination.contactRole ? `, ${f.destination.contactRole}` : ""}, ${f.destination.contactPhone}`
        : `Not chosen yet. Please check with dispatch before leaving.`,
      ``,
      `Deliver by: ${f.deliverBy}`,
      ``,
      `Thank you,`,
      sign,
    ]
      .filter((l) => l !== null)
      .join("\n"),
  };
}
