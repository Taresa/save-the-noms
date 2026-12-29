/**
 * Demo seed data.
 *
 * Organization names are real Spokane-area businesses and non-profits so the demo feels grounded.
 * Everything else is invented: contacts, phone numbers (555 range), email addresses (example.org),
 * quantities, messages, and events. No real person, address, or donation is represented, and none of
 * these organizations take part in or endorse this project.
 *
 * Dates are relative to "now" so the dashboard always looks current. Re-running the seed resets the data.
 */
import { db, schema } from "./index";
import { safeByFor } from "../lib/rules";
import { pacificParts } from "../lib/pacific";
import { weekdayOf } from "../lib/shifts";

type Storage = "ambient" | "refrigerated" | "frozen";
type Perish = "high" | "medium" | "low";
type Status = "posted" | "claimed" | "picked_up" | "delivered";

const HOUR = 3600_000;
const MIN = 60_000;
const now = Date.now();

const phone = (n: number) => `(509) 555-01${String(n).padStart(2, "0")}`;
const email = (slug: string) => `${slug}@example.org`;

// ---------- Donors ----------
const donorSeed = [
  ["Rosauers Supermarkets", "grocer", "South Hill", 47.631, -117.401, "Karen Doyle", "store-manager"],
  ["Yoke's Fresh Market", "grocer", "Spokane Valley", 47.673, -117.236, "Ben Castellano", "perishables-lead"],
  ["Fred Meyer", "grocer", "North Spokane", 47.738, -117.418, "Alina Petrova", "store-ops"],
  ["Safeway", "grocer", "Northwest Spokane", 47.705, -117.47, "Greg Tamura", "deli-manager"],
  ["Main Market Co-op", "grocer", "Downtown", 47.654, -117.421, "Sunny Ellis", "produce-buyer"],
  ["Dick's Hamburgers", "restaurant", "East Central", 47.658, -117.375, "Walt Brandt", "owner"],
  ["Zip's Drive-In", "restaurant", "North Spokane", 47.72, -117.41, "Tina Mercado", "shift-lead"],
  ["Davenport Grand Hotel", "hotel", "Downtown", 47.657, -117.416, "Corinne Walsh", "banquet-chef"],
  ["Spokane Convention Center", "event_center", "Downtown", 47.66, -117.418, "Hector Ruiz", "events-catering"],
  ["Mizuna", "restaurant", "Downtown", 47.656, -117.42, "Leah Voss", "chef-owner"],
  ["Tomato Street", "restaurant", "South Hill", 47.62, -117.39, "Marcus Bell", "kitchen-manager"],
  ["Green Bluff Growers", "farm", "Green Bluff", 47.8, -117.28, "Olive Hartman", "farm-manager"],
] as const;

// ---------- Food providers (recipients) ----------
// [name, type, area, lat, lng, contactName, role, slug, weeklyLbs, prepared, fridge, freezer, need]
const providerSeed = [
  ["Spokane Valley Partners", "food_bank", "Spokane Valley", 47.667, -117.23, "Diane Foster", "Pantry coordinator", "pantry-valley", 9000, false, true, true, "Short on fresh produce and protein; plenty of shelf-stable."],
  ["Union Gospel Mission", "meal_site", "Downtown", 47.652, -117.405, "Reggie Stone", "Kitchen director", "kitchen-ugm", 12000, true, true, true, "Serves about 600 meals a day. Can use bulk proteins and prepared trays."],
  ["House of Charity", "shelter", "Downtown", 47.655, -117.41, "Mona Fitch", "Operations manager", "ops-charity", 6000, true, true, false, "Prepared meals for evening service. Limited freezer space."],
  ["The Salvation Army Spokane", "meal_site", "East Central", 47.655, -117.38, "Paul Nakamura", "Food services lead", "food-salvation", 7000, true, true, true, "Hot meals plus emergency food boxes."],
  ["Truth Ministries", "food_bank", "West Central", 47.67, -117.45, "Lucille Grant", "Volunteer lead", "pantry-truth", 5000, false, true, false, "Dairy, eggs, and produce are most requested."],
  ["Women's Hearth", "community_org", "Downtown", 47.657, -117.427, "Janelle Cho", "Program manager", "meals-hearth", 2500, true, true, false, "Small daytime meal program. Soups, salads, and sandwiches."],
  ["Meals on Wheels Spokane", "senior_services", "Northeast Spokane", 47.69, -117.39, "Arthur Jensen", "Meal prep coordinator", "prep-mow", 8000, true, true, true, "Needs soft, low-sodium foods for senior meals."],
  ["West Central Community Center", "community_org", "West Central", 47.668, -117.447, "Rosa Delgado", "Food program lead", "food-wccc", 3500, false, true, false, "Family food boxes twice a week. Produce and bread."],
  ["Catholic Charities Eastern Washington", "food_bank", "Downtown", 47.651, -117.41, "Thomas Reilly", "Program supervisor", "pantry-cc", 8500, false, true, true, "Large pantry. Takes frozen proteins and canned goods."],
  ["Spokane Neighborhood Action Partners", "community_org", "East Central", 47.653, -117.371, "Ingrid Solberg", "Food access coordinator", "food-snap", 4000, false, true, false, "Distributes to families through neighborhood centers."],
  // Index 10: the rescue organization's own warehouse. A load can be delivered here to be sorted and redistributed.
  ["Feed Spokane Warehouse", "warehouse", "Spokane Valley", 47.676, -117.264, "Warehouse desk", "Intake and sorting", "warehouse", 35000, true, true, true, "Receives loads that have no destination yet. Sorted and redistributed to food providers."],
] as const;

// ---------- Drivers and vehicles ----------
const driverSeed = [
  ["Marcus Lindqvist", true, true, "Weekday mornings"],
  ["Priya Raman", true, false, "Tue/Thu, all day"],
  ["Dale Okafor", true, true, "Weekday afternoons"],
  ["Jess Whitaker", true, false, "Weekends and evenings"],
  ["Tomas Herrera", true, true, "Mon/Wed/Fri"],
  ["Beth Anderson", false, false, "In training; weekends"],
] as const;

// Weekly times each driver can help, as [weekday (0 = Sunday), start hour, end hour] in Pacific time. These turn the free-text
// notes above into something the app can check against a pickup window.
const driverTimes: [number, number, number][][] = [
  [1, 2, 3, 4, 5].map((d) => [d, 8, 12]), // Marcus: weekday mornings
  [2, 4].map((d) => [d, 7, 19]), // Priya: Tue/Thu, all day
  [1, 2, 3, 4, 5].map((d) => [d, 12, 17]), // Dale: weekday afternoons
  [...[0, 6].map((d) => [d, 8, 20] as [number, number, number]), ...[1, 2, 3, 4, 5].map((d) => [d, 17, 21] as [number, number, number])], // Jess: weekends and evenings
  [1, 3, 5].map((d) => [d, 8, 18]), // Tomas: Mon/Wed/Fri
  [0, 6].map((d) => [d, 8, 17]), // Beth: weekends
];

// Skills for each driver above (same order), and the lead flag. Marcus can train new volunteers.
const driverExtras: { skills: schema.VolunteerSkill[]; isLead?: boolean }[] = [
  { skills: ["driving", "warehouse"], isLead: true },
  { skills: ["driving", "sorting"] },
  { skills: ["driving"] },
  { skills: ["driving", "events"] },
  { skills: ["driving", "warehouse"] },
  { skills: ["driving"] },
];

// Profile pictures by person, drivers first then the others in order. Some are left null so initials show too.
const driverAvatars: (schema.AvatarKey | null)[] = ["carrot", "avocado", "tomato", "blueberry", "bread", null];
const otherAvatars: (schema.AvatarKey | null)[] = ["strawberry", "lemon", null, "broccoli", "tomato", null];

// Volunteers who don't drive, as [name, skills, lead, active, not available, [weekday, from hour, to hour][]].
const otherVolunteers: [string, schema.VolunteerSkill[], boolean, boolean, boolean, [number, number, number][]][] = [
  ["Hannah Brooks", ["sorting", "front_desk"], false, true, false, [1, 2, 3, 4, 5].map((d) => [d, 9, 13] as [number, number, number])],
  ["Omar Haddad", ["warehouse", "events"], false, true, false, [[6, 8, 14]]],
  ["Lucia Fernandez", ["sorting", "front_desk"], false, true, false, [[2, 13, 17], [4, 13, 17]]],
  ["Grace Nakamura", ["sorting", "warehouse"], true, true, false, [[3, 9, 15], [6, 9, 15]]],
  ["Sam Whitfield", ["events"], false, true, true, [[0, 10, 16], [6, 10, 16]]],
  ["Dennis Poole", ["warehouse"], false, false, false, [[1, 8, 12]]],
];

const vehicleSeed = [
  ["Van 1 (refrigerated)", "van", 2500, true, false],
  ["Van 2 (refrigerated)", "van", 2500, true, false],
  ["Box truck (ambient)", "box_truck", 6000, false, false],
  ["Freezer truck", "box_truck", 4000, true, true],
] as const;

// ---------- Donations ----------
type ItemSeed = [desc: string, qty: number, unit: string, lbs: number, storage: Storage, perish: Perish];
type DonationSeed = {
  donor: number;
  hoursAgo: number;
  status: Status;
  message: string | null;
  items: ItemSeed[];
  driver?: number;
  vehicle?: number;
  provider?: number;
};

const I = (desc: string, qty: number, unit: string, lbs: number, storage: Storage, perish: Perish): ItemSeed => [desc, qty, unit, lbs, storage, perish];

const donationSeed: DonationSeed[] = [
  // Delivered
  { donor: 0, hoursAgo: 150, status: "delivered", message: "day old bakery, about 8 trays of bread and rolls, plus 4 cases of produce thats getting soft", items: [I("Bread and rolls", 8, "trays", 80, "ambient", "low"), I("Mixed produce", 4, "cases", 120, "refrigerated", "medium")], driver: 0, vehicle: 0, provider: 0 },
  { donor: 1, hoursAgo: 130, status: "delivered", message: "6 cases yogurt and milk, best by tomorrow", items: [I("Yogurt", 3, "cases", 60, "refrigerated", "high"), I("Milk", 3, "cases", 90, "refrigerated", "high")], driver: 1, vehicle: 1, provider: 4 },
  { donor: 7, hoursAgo: 110, status: "delivered", message: "Banquet ended early. 12 half trays pasta and chicken, still hot at 8:30, need it gone tonight", items: [I("Pasta with chicken (prepared)", 12, "half trays", 180, "refrigerated", "high")], driver: 2, vehicle: 0, provider: 1 },
  { donor: 8, hoursAgo: 96, status: "delivered", message: "20 boxed lunches left from the conference", items: [I("Boxed lunches", 20, "boxes", 25, "refrigerated", "high")], driver: 0, vehicle: 1, provider: 3 },
  { donor: 2, hoursAgo: 88, status: "delivered", message: "freezer cleanout - about 300 lbs frozen ground beef and chicken", items: [I("Frozen ground beef", 150, "lbs", 150, "frozen", "low"), I("Frozen chicken", 150, "lbs", 150, "frozen", "low")], driver: 3, vehicle: 3, provider: 8 },
  { donor: 11, hoursAgo: 80, status: "delivered", message: "about 400 lbs apples and winter squash from the harvest", items: [I("Apples", 250, "lbs", 250, "ambient", "low"), I("Winter squash", 150, "lbs", 150, "ambient", "low")], driver: 4, vehicle: 2, provider: 7 },
  { donor: 5, hoursAgo: 72, status: "delivered", message: null, items: [I("Frozen burger patties", 40, "lbs", 40, "frozen", "low")], driver: 3, vehicle: 3, provider: 6 },
  { donor: 4, hoursAgo: 64, status: "delivered", message: "5 cases produce, leafy greens mostly", items: [I("Leafy greens", 5, "cases", 75, "refrigerated", "medium")], driver: 1, vehicle: 0, provider: 5 },
  { donor: 3, hoursAgo: 50, status: "delivered", message: "6 rotisserie chickens and some deli sides, pull date is today", items: [I("Rotisserie chicken", 6, "birds", 18, "refrigerated", "high"), I("Deli sides", 10, "lbs", 10, "refrigerated", "high")], driver: 2, vehicle: 1, provider: 2 },
  { donor: 9, hoursAgo: 40, status: "delivered", message: "4 gallons of soup and a bunch of bread from tonight", items: [I("Soup", 4, "gallons", 34, "refrigerated", "high"), I("Bread", 3, "loaves", 4, "ambient", "medium")], driver: 0, vehicle: 0, provider: 5 },
  { donor: 10, hoursAgo: 30, status: "delivered", message: "5 trays of lasagna, cooked yesterday", items: [I("Lasagna (prepared)", 5, "trays", 75, "refrigerated", "high")], driver: 4, vehicle: 1, provider: 3 },
  { donor: 0, hoursAgo: 26, status: "delivered", message: "dented canned goods, roughly 250 lbs", items: [I("Canned goods", 250, "lbs", 250, "ambient", "low")], driver: 2, vehicle: 2, provider: 10 },

  // Picked up, on the way to a provider
  { donor: 1, hoursAgo: 5, status: "picked_up", message: "bakery and deli end of day, 10 trays", items: [I("Bakery items", 6, "trays", 60, "ambient", "medium"), I("Deli prepared foods", 4, "trays", 50, "refrigerated", "high")], driver: 1, vehicle: 0, provider: 3 },
  { donor: 7, hoursAgo: 4.5, status: "picked_up", message: "Breakfast buffet leftovers: eggs, fruit, pastries", items: [I("Scrambled eggs and potatoes", 6, "half trays", 90, "refrigerated", "high"), I("Fruit", 4, "trays", 40, "refrigerated", "medium")], driver: 2, vehicle: 1, provider: 1 },
  { donor: 2, hoursAgo: 4, status: "picked_up", message: "2 pallets dairy approaching date", items: [I("Dairy assortment", 2, "pallets", 1400, "refrigerated", "high")], driver: 4, vehicle: 3, provider: 10 },
  { donor: 6, hoursAgo: 3.5, status: "picked_up", message: null, items: [I("Prepared fries and shakes mix", 30, "lbs", 30, "refrigerated", "medium")], driver: 3, vehicle: 0, provider: 3 },

  // Claimed, driver and vehicle assigned, waiting on pickup
  { donor: 0, hoursAgo: 3.5, status: "claimed", message: "Lots of produce today. 10 cases, some bagged salad, ready after 3", items: [I("Produce", 10, "cases", 300, "refrigerated", "medium"), I("Bagged salad", 20, "bags", 15, "refrigerated", "high")], driver: 0, vehicle: 1 },
  { donor: 8, hoursAgo: 3, status: "claimed", message: "Gala dinner for 300, expecting about 15 trays left, pickup 10pm", items: [I("Plated dinner entrees", 15, "trays", 225, "refrigerated", "high")], driver: 2, vehicle: 0 },
  { donor: 11, hoursAgo: 2.5, status: "claimed", message: "pumpkins!! like 600 lbs. field is done for the year", items: [I("Pumpkins", 600, "lbs", 600, "ambient", "low")], driver: 4, vehicle: 2 },
  { donor: 3, hoursAgo: 2.5, status: "claimed", message: "frozen pizza and ice cream, freezer went down overnight but caught it in time", items: [I("Frozen pizza", 80, "lbs", 80, "frozen", "low"), I("Ice cream", 60, "lbs", 60, "frozen", "low")], driver: 0, vehicle: 3 },
  { donor: 9, hoursAgo: 2, status: "claimed", message: "dinner prep surplus: roasted veg and braised short rib, about 8 trays", items: [I("Roasted vegetables", 4, "trays", 40, "refrigerated", "high"), I("Braised short rib", 4, "trays", 60, "refrigerated", "high")], driver: 2, vehicle: 1 },
  { donor: 4, hoursAgo: 2, status: "claimed", message: null, items: [I("Bulk grains and beans", 80, "lbs", 80, "ambient", "low")], driver: 0, vehicle: 0 },

  // Posted, waiting for dispatch
  { donor: 10, hoursAgo: 0.3, status: "posted", message: "We had a canceled party of 40. Have about 6 trays of chicken alfredo and salad, ready right now", items: [I("Chicken alfredo", 6, "trays", 90, "refrigerated", "high"), I("Salad", 2, "trays", 10, "refrigerated", "high")] },
  { donor: 1, hoursAgo: 0.5, status: "posted", message: "30 cases of mixed produce, some bruised but all good. loading dock open until 6", items: [I("Mixed produce", 30, "cases", 900, "refrigerated", "medium")] },
  { donor: 5, hoursAgo: 0.8, status: "posted", message: "about 30 lbs of cooked fries and 20 lbs frozen patties", items: [I("Cooked fries", 30, "lbs", 30, "refrigerated", "high"), I("Frozen patties", 20, "lbs", 20, "frozen", "low")] },
  { donor: 7, hoursAgo: 1, status: "posted", message: "Wedding leftovers! maybe 25 trays of everything, plus cake. We close the kitchen at midnight", items: [I("Mixed entrees (prepared)", 25, "trays", 350, "refrigerated", "high"), I("Cake", 3, "sheets", 20, "ambient", "medium")] },
  { donor: 2, hoursAgo: 1.2, status: "posted", message: "ice cream and frozen veg, 200 lbs total, truck broke down so need it picked up asap", items: [I("Ice cream", 100, "lbs", 100, "frozen", "low"), I("Frozen vegetables", 100, "lbs", 100, "frozen", "low")] },
  { donor: 6, hoursAgo: 1.5, status: "posted", message: null, items: [I("Sandwich buns", 12, "bags", 24, "ambient", "medium")] },
  { donor: 11, hoursAgo: 2, status: "posted", message: "last of the potatoes and onions, about a ton. we can load with a forklift", items: [I("Potatoes", 1200, "lbs", 1200, "ambient", "low"), I("Onions", 800, "lbs", 800, "ambient", "low")] },
  { donor: 4, hoursAgo: 2.5, status: "posted", message: "cheese and deli meat near date, 5 cases", items: [I("Cheese", 3, "cases", 60, "refrigerated", "medium"), I("Deli meat", 2, "cases", 40, "refrigerated", "high")] },
];

async function main() {
  // Reset in dependency order so the seed can be re-run.
  await db.delete(schema.driverCalls);
  await db.delete(schema.destinationRequests);
  // The AI log is kept: the daily spending cap counts its rows. It only has to let go of the donations being deleted.
  await db.update(schema.aiSuggestions).set({ donationId: null });
  await db.delete(schema.assignments);
  await db.delete(schema.donationItems);
  await db.delete(schema.donations);
  await db.delete(schema.vehicles);
  await db.delete(schema.drivers);
  await db.delete(schema.volunteerHours);
  await db.delete(schema.shiftAssignments);
  await db.delete(schema.shifts);
  await db.delete(schema.openHours);
  await db.delete(schema.volunteerAvailability);
  await db.delete(schema.volunteers);
  await db.delete(schema.foodProviders);
  await db.delete(schema.donors);

  const donorRows = await db.insert(schema.donors).values(
    donorSeed.map(([name, type, area, lat, lng, contactName, slug], i) => ({
      name, type, area, lat, lng, contactName,
      contactPhone: phone(10 + i),
      contactEmail: email(`${slug}.donor${i}`),
    })),
  ).returning();

  const providerRows = await db.insert(schema.foodProviders).values(
    providerSeed.map(([name, type, area, lat, lng, contactName, contactRole, slug, weeklyCapacityLbs, acceptsPrepared, hasRefrigeration, hasFreezer, needProfile], i) => ({
      name, type, area, lat, lng, contactName, contactRole, weeklyCapacityLbs, acceptsPrepared, hasRefrigeration, hasFreezer, needProfile,
      contactPhone: phone(30 + i),
      contactEmail: email(`${slug}.provider${i}`),
    })),
  ).returning();

  // Drivers are volunteers: each driver gets a volunteer record that holds their contact details and availability.
  const volunteerRows = await db.insert(schema.volunteers).values(
    driverSeed.map(([name], i) => ({
      name,
      phone: phone(50 + i),
      email: email(`${name.toLowerCase().replace(/[^a-z]+/g, ".")}.driver`),
      skills: driverExtras[i].skills,
      avatar: driverAvatars[i],
      foodSafetyAcceptedAt: new Date(now),
      isLead: driverExtras[i].isLead ?? false,
    })),
  ).returning();
  await db.insert(schema.volunteerAvailability).values(
    driverTimes.flatMap((times, i) => times.map(([weekday, from, to]) => ({ volunteerId: volunteerRows[i].id, weekday, startMinute: from * 60, endMinute: to * 60 }))),
  );
  const otherRows = await db.insert(schema.volunteers).values(
    otherVolunteers.map(([name, skills, isLead, active, unavailable], i) => ({
      name, skills, isLead, active, unavailable,
      avatar: otherAvatars[i],
      foodSafetyAcceptedAt: new Date(now),
      phone: phone(60 + i),
      email: email(`${name.toLowerCase().replace(/[^a-z]+/g, ".")}.volunteer`),
    })),
  ).returning();
  await db.insert(schema.volunteerAvailability).values(
    otherVolunteers.flatMap(([, , , , , times], i) => times.map(([weekday, from, to]) => ({ volunteerId: otherRows[i].id, weekday, startMinute: from * 60, endMinute: to * 60 }))),
  );

  // Placeholder open hours (every day, 9 to 5) and a few shifts on the next open days, so the shifts page has something in it.
  await db.insert(schema.openHours).values([0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, startMinute: 9 * 60, endMinute: 17 * 60 })));
  const openDates: string[] = [];
  for (let day = 1; openDates.length < 3 && day < 14; day++) {
    const date = pacificParts(now + day * 24 * HOUR).date;
    if (weekdayOf(date) >= 1 && weekdayOf(date) <= 5) openDates.push(date);
  }
  const shiftRows = await db.insert(schema.shifts).values([
    { date: openDates[0], startMinute: 9 * 60, endMinute: 12 * 60, workType: "sorting" as const, slots: 3, instructions: "Sort the morning produce donations and pack boxes for the pantry. Wear closed-toe shoes." },
    { date: openDates[1], startMinute: 13 * 60, endMinute: 16 * 60, workType: "warehouse" as const, slots: 2, instructions: "Unload the afternoon delivery and stack pallets in the cooler." },
    { date: openDates[2], startMinute: 9 * 60, endMinute: 12 * 60, workType: "front_desk" as const, slots: 1, instructions: "Greet visitors and check in food donations." },
  ]).returning();
  // Someone who accepted, someone still waiting, and someone who declined (so the "pick someone else" alert shows).
  const byName = (name: string) => [...volunteerRows, ...otherRows].find((v) => v.name === name)!;
  await db.insert(schema.shiftAssignments).values([
    { shiftId: shiftRows[0].id, volunteerId: byName("Hannah Brooks").id, status: "accepted" as const, respondedAt: new Date(now) },
    { shiftId: shiftRows[0].id, volunteerId: byName("Omar Haddad").id, status: "invited" as const },
    { shiftId: shiftRows[1].id, volunteerId: byName("Lucia Fernandez").id, status: "declined" as const, respondedAt: new Date(now) },
  ]);

  // Two finished shifts and a self-reported entry so the hours report has numbers: one shift fully marked, one waiting to be marked.
  const past = (days: number) => pacificParts(now - days * 24 * HOUR).date;
  const pastShifts = await db.insert(schema.shifts).values([
    { date: past(4), startMinute: 9 * 60, endMinute: 12 * 60, workType: "sorting" as const, slots: 2, instructions: "Sort and pack produce for the weekend pantry." },
    { date: past(1), startMinute: 13 * 60, endMinute: 16 * 60, workType: "warehouse" as const, slots: 2, instructions: "Unload the delivery and stack pallets." },
  ]).returning();
  await db.insert(schema.shiftAssignments).values([
    { shiftId: pastShifts[0].id, volunteerId: byName("Hannah Brooks").id, status: "accepted" as const, respondedAt: new Date(now), attendance: "showed" as const },
    { shiftId: pastShifts[0].id, volunteerId: byName("Omar Haddad").id, status: "accepted" as const, respondedAt: new Date(now), attendance: "no_show" as const },
    { shiftId: pastShifts[1].id, volunteerId: byName("Priya Raman").id, status: "accepted" as const, respondedAt: new Date(now) },
  ]);
  await db.insert(schema.volunteerHours).values({ volunteerId: byName("Hannah Brooks").id, date: past(2), minutes: 150, note: "Helped at the weekend pop-up", reportedBy: "volunteer" as const });

  const driverRows = await db.insert(schema.drivers).values(
    driverSeed.map(([name, foodHandlerCard, boxTruckQualified, availability], i) => ({
      name, foodHandlerCard, boxTruckQualified, availability,
      phone: phone(50 + i),
      email: email(`${name.toLowerCase().replace(/[^a-z]+/g, ".")}.driver`),
      volunteerId: volunteerRows[i].id,
    })),
  ).returning();

  const vehicleRows = await db.insert(schema.vehicles).values(
    vehicleSeed.map(([name, type, capacityLbs, refrigerated, freezer]) => ({ name, type, capacityLbs, refrigerated, freezer })),
  ).returning();

  for (const [idx, d] of donationSeed.entries()) {
    const postedAt = now - d.hoursAgo * HOUR;
    const pickupStart = postedAt + 1 * HOUR;
    const pickupEnd = postedAt + 4 * HOUR;
    const safeBy = safeByFor(d.items.map(([, , , , storageType, perishability]) => ({ storageType, perishability })), postedAt);

    const claimed = d.status !== "posted";
    const claimedAt = claimed ? postedAt + (20 + ((idx * 13) % 70)) * MIN : null;
    const pickedUpAt = d.status === "picked_up" || d.status === "delivered" ? claimedAt! + 90 * MIN : null;
    const deliveredAt = d.status === "delivered" ? pickedUpAt! + 100 * MIN : null;

    const [donation] = await db.insert(schema.donations).values({
      donorId: donorRows[d.donor].id,
      rawMessage: d.message,
      status: d.status,
      pickupStart: new Date(pickupStart),
      pickupEnd: new Date(pickupEnd),
      safeBy: new Date(safeBy),
      postedAt: new Date(postedAt),
      claimedAt: claimedAt ? new Date(claimedAt) : null,
      pickedUpAt: pickedUpAt ? new Date(pickedUpAt) : null,
      deliveredAt: deliveredAt ? new Date(deliveredAt) : null,
      // Older deliveries are confirmed by their destination; the newest few are left waiting so the step can be tried.
      receivedConfirmedAt: deliveredAt && d.hoursAgo >= 50 ? new Date(deliveredAt + 45 * MIN) : null,
    }).returning();

    await db.insert(schema.donationItems).values(
      d.items.map(([description, quantity, unit, estimatedLbs, storageType, perishability]) => ({
        donationId: donation.id, description, quantity, unit, estimatedLbs, storageType, perishability,
      })),
    );

    if (claimed) {
      await db.insert(schema.assignments).values({
        donationId: donation.id,
        driverId: d.driver !== undefined ? driverRows[d.driver].id : null,
        vehicleId: d.vehicle !== undefined ? vehicleRows[d.vehicle].id : null,
        foodProviderId: d.provider !== undefined ? providerRows[d.provider].id : null,
      });
    }
  }

  // Invented answer history, so destination ranking has something to go on. Each entry is
  // [food provider index, status, minutes they took to answer], tied to an already delivered load.
  const history: [number, "accepted" | "declined", number][] = [
    [4, "declined", 25], [4, "declined", 40], [4, "accepted", 30], [4, "declined", 20],
    [7, "accepted", 150], [7, "accepted", 95], [7, "accepted", 180],
    [2, "accepted", 12], [2, "accepted", 20], [2, "declined", 15],
  ];
  const loads = await db.select().from(schema.donations);
  const delivered = loads.filter((x) => x.status === "delivered" && x.deliveredAt);
  await db.insert(schema.destinationRequests).values(
    history.map(([provider, status, minutes], i) => {
      const load = delivered[i % delivered.length];
      const asked = load.deliveredAt!.getTime() - 4 * HOUR;
      return {
        donationId: load.id,
        foodProviderId: providerRows[provider].id,
        status,
        declineReason: status === "declined" ? ("No space" as const) : null,
        createdAt: new Date(asked),
        respondedAt: new Date(asked + minutes * MIN),
      };
    }),
  );

  // One request that has gone unanswered, so the dispatch board has something to flag.
  const enRoute = loads.filter((x) => x.status === "claimed" || x.status === "picked_up");
  const heading = await db.select().from(schema.assignments);
  const unanswered = enRoute.flatMap((x) => {
    const providerId = heading.find((h) => h.donationId === x.id)?.foodProviderId;
    return providerId ? [{ donationId: x.id, foodProviderId: providerId }] : [];
  })[0];
  if (unanswered) await db.insert(schema.destinationRequests).values({ ...unanswered, createdAt: new Date(now - 40 * MIN) });

  console.log(
    `Seeded ${donorRows.length} donors, ${providerRows.length} food providers, ${driverRows.length} drivers and ${otherRows.length} other volunteers, ` +
      `${vehicleRows.length} vehicles, ${donationSeed.length} donations.`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
