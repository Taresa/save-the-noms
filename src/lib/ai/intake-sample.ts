import type { Extraction } from "@/lib/ai/intake";

/**
 * Canned readings for a few example messages, used in sample mode. Plain code can't read free text, so only these
 * exact messages work; the donor form offers them as "Try an example" buttons. Values follow the same rules the
 * real reader's prompt sets (split combined weights, frozen stays low spoilage, lower confidence when guessing).
 */
export const SAMPLE_INTAKE: { label: string; message: string; extraction: Extraction }[] = [
  {
    label: "Canceled party",
    message: "Canceled party of 40. About 6 trays of chicken alfredo and some salad, ready now.",
    extraction: {
      looksLikeDonation: true,
      items: [
        { description: "Chicken alfredo", quantity: 6, unit: "trays", estimatedLbs: 90, storageType: "refrigerated", perishability: "high", confidence: "medium", note: "Weight estimated at about 15 lbs per tray." },
        { description: "Salad", quantity: 1, unit: "tray", estimatedLbs: 10, storageType: "refrigerated", perishability: "high", confidence: "low", note: "The donor said \"some salad\", so I guessed one tray of about 10 lbs." },
      ],
      readyInMinutes: 0,
      pickupWindowMinutes: 180,
      questions: ["How much salad is there, and is it dressed?", "Has the food been kept hot or cold since it was prepared?"],
    },
  },
  {
    label: "Pantry overstock",
    message: "We have 20 cases of canned beans and a pallet of rice. Anytime this week is fine.",
    extraction: {
      looksLikeDonation: true,
      items: [
        { description: "Canned beans", quantity: 20, unit: "cases", estimatedLbs: 500, storageType: "ambient", perishability: "low", confidence: "medium", note: "Weight estimated at about 25 lbs per case." },
        { description: "Rice", quantity: 1, unit: "pallet", estimatedLbs: 700, storageType: "ambient", perishability: "low", confidence: "medium", note: "Weight estimated at about 700 lbs for a pallet." },
      ],
      readyInMinutes: 0,
      pickupWindowMinutes: 720,
      questions: ["Please confirm the weight of the rice pallet."],
    },
  },
  {
    label: "Failing freezer",
    message: "Our freezer is failing. About 300 lbs of frozen chicken and fish, we need it gone tonight.",
    extraction: {
      looksLikeDonation: true,
      items: [
        { description: "Frozen chicken", quantity: 150, unit: "lbs", estimatedLbs: 150, storageType: "frozen", perishability: "low", confidence: "medium", note: "The donor gave 300 lbs for both foods, so I split it evenly." },
        { description: "Frozen fish", quantity: 150, unit: "lbs", estimatedLbs: 150, storageType: "frozen", perishability: "low", confidence: "medium", note: "The donor gave 300 lbs for both foods, so I split it evenly." },
      ],
      readyInMinutes: 0,
      pickupWindowMinutes: 360,
      questions: ["Has any of it started to thaw? Thawed food needs to be treated as refrigerated.", "How much is chicken and how much is fish?"],
    },
  },
];

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

export function sampleExtraction(message: string): Extraction | null {
  const m = norm(message);
  return SAMPLE_INTAKE.find((e) => norm(e.message) === m)?.extraction ?? null;
}
