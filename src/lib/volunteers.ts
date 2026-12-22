import { z } from "zod";
import { VOLUNTEER_SKILLS, type VolunteerSkill } from "@/db/schema";

export const SKILL_LABEL: Record<VolunteerSkill, string> = {
  driving: "Driving (pickups and deliveries)",
  sorting: "Sorting and packing food",
  warehouse: "Warehouse (lifting, loading, unloading)",
  front_desk: "Front desk (greeting and check-in)",
  events: "Events and pop-up distributions",
};

/** Contact details and skills as typed on the sign-up and edit forms. Trimmed and length-limited. */
export const detailsSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(80, "That name is too long."),
  phone: z
    .string()
    .trim()
    .max(30, "That phone number is too long.")
    .refine((p) => /^[\d\s()+.-]+$/.test(p) && p.replace(/\D/g, "").length >= 10, "Enter a phone number with area code, like (509) 555-0100."),
  email: z.string().trim().max(120, "That email is too long.").pipe(z.email("Enter a valid email address.")),
});

/** The skill checkboxes, as known skills only and without repeats. */
export function parseSkills(values: FormDataEntryValue[]): VolunteerSkill[] {
  return VOLUNTEER_SKILLS.filter((s) => values.includes(s));
}

/** Short labels for chips, e.g. "Driving". */
export const skillName = (s: VolunteerSkill) => SKILL_LABEL[s].replace(/ \(.*\)$/, "");
