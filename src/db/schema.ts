import { sql } from "drizzle-orm";
import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

// Shared value sets. Kept as const arrays so the UI and AI output validation can reuse them.
export const DONOR_TYPES = ["restaurant", "grocer", "caterer", "hotel", "wholesaler", "farm", "event_center"] as const;
export const PROVIDER_TYPES = ["warehouse", "food_bank", "meal_site", "shelter", "senior_services", "community_org"] as const;
export const VEHICLE_TYPES = ["van", "box_truck"] as const;
export const STORAGE_TYPES = ["ambient", "refrigerated", "frozen"] as const;
export const PERISHABILITY = ["high", "medium", "low"] as const;
export const DONATION_STATUSES = ["posted", "claimed", "picked_up", "delivered"] as const;
// "no_answer" is a request the dispatcher gave up waiting on and passed to the next destination.
export const REQUEST_STATUSES = ["waiting", "accepted", "declined", "countered", "no_answer"] as const;
// A provider that can't take a load at the expected time can offer a later arrival, this many minutes after it.
export const COUNTER_DELAYS_MIN = [30, 60, 120, 240] as const;
export const DECLINE_REASONS = ["No space", "Closed at that time", "Wrong kind of food", "Other"] as const;
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
// Kinds of work a volunteer can say they do. Placeholder list: the real categories need confirming with Feed Spokane.
export const VOLUNTEER_SKILLS = ["driving", "sorting", "warehouse", "front_desk", "events"] as const;
export type VolunteerSkill = (typeof VOLUNTEER_SKILLS)[number];
// Built-in profile pictures a volunteer can pick (drawn in components/avatar.tsx). No uploads: the demo has no sign-in.
export const AVATARS = ["tomato", "carrot", "avocado", "lemon", "blueberry", "broccoli", "strawberry", "bread"] as const;
export type AvatarKey = (typeof AVATARS)[number];
// A volunteer's answer to a shift the dispatcher picked them for.
export const SHIFT_RESPONSES = ["invited", "accepted", "declined"] as const;
// Whether an accepted volunteer turned up, marked by the dispatcher once the shift has started.
export const ATTENDANCE = ["showed", "no_show"] as const;
export const EDITORS = ["volunteer", "dispatcher"] as const;
// Counties around Spokane that a food provider can be in. Used for the annual report's "counties served".
export const COUNTIES = ["Spokane", "Stevens", "Pend Oreille", "Lincoln", "Whitman", "Kootenai"] as const;
export const SUGGESTION_KINDS = ["extraction", "match", "message"] as const;
export const SUGGESTION_DECISIONS = ["pending", "accepted", "edited", "rejected"] as const;

const createdAt = () => integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`);

export const donors = sqliteTable("donors", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  type: text("type", { enum: DONOR_TYPES }).notNull(),
  area: text("area").notNull(), // neighborhood or city, e.g. "South Hill"
  lat: real("lat").notNull(),
  lng: real("lng").notNull(),
  contactName: text("contact_name").notNull(),
  contactPhone: text("contact_phone").notNull(),
  contactEmail: text("contact_email").notNull(),
  notes: text("notes"),
  createdAt: createdAt(),
});

export const foodProviders = sqliteTable("food_providers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  type: text("type", { enum: PROVIDER_TYPES }).notNull(),
  area: text("area").notNull(),
  lat: real("lat").notNull(),
  lng: real("lng").notNull(),
  contactName: text("contact_name").notNull(),
  contactRole: text("contact_role"),
  contactPhone: text("contact_phone").notNull(),
  contactEmail: text("contact_email").notNull(),
  weeklyCapacityLbs: integer("weekly_capacity_lbs").notNull(),
  acceptsPrepared: integer("accepts_prepared", { mode: "boolean" }).notNull().default(false),
  hasRefrigeration: integer("has_refrigeration", { mode: "boolean" }).notNull().default(false),
  hasFreezer: integer("has_freezer", { mode: "boolean" }).notNull().default(false),
  needProfile: text("need_profile"), // free text, e.g. "Short on produce and protein"
  // Set by the provider on their page. Rural is their own call; nothing derives it from the address.
  county: text("county", { enum: COUNTIES }).notNull().default("Spokane"),
  rural: integer("rural", { mode: "boolean" }).notNull().default(false),
  createdAt: createdAt(),
});

// A person who gives their time. Drivers are volunteers too: a driver row points at its volunteer (volunteer_id), so
// availability is entered once. Times are Pacific wall-clock, like the rest of the app.
export const volunteers = sqliteTable("volunteers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  email: text("email").notNull(),
  // Profile picture, drivers included. Null shows their initials.
  avatar: text("avatar", { enum: AVATARS }),
  // False once the volunteer (or the dispatcher) has deactivated them. The row stays so their history does.
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  // "Not available right now", whatever the weekly times below say.
  unavailable: integer("unavailable", { mode: "boolean" }).notNull().default(false),
  skills: text("skills", { mode: "json" }).$type<VolunteerSkill[]>().notNull().default([]),
  // Set by the dispatcher only: a lead can train new volunteers on how to process food.
  // When the volunteer ticked "I've read the food safety rules" on sign-up. Null for anyone who signed up before that existed.
  foodSafetyAcceptedAt: integer("food_safety_accepted_at", { mode: "timestamp_ms" }),
  isLead: integer("is_lead", { mode: "boolean" }).notNull().default(false),
  // Who last changed this volunteer (their own page or the dispatcher), so a volunteer can see the dispatcher edited their record.
  lastEditedBy: text("last_edited_by", { enum: EDITORS }),
  lastEditedAt: integer("last_edited_at", { mode: "timestamp_ms" }),
  createdAt: createdAt(),
});

// Weekly recurring times a volunteer says they can help. weekday is 0 (Sunday) to 6; minutes count from midnight.
export const volunteerAvailability = sqliteTable("volunteer_availability", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  volunteerId: integer("volunteer_id").notNull().references(() => volunteers.id),
  weekday: integer("weekday").notNull(),
  startMinute: integer("start_minute").notNull(),
  endMinute: integer("end_minute").notNull(),
});

// When Feed Spokane is open, by weekday. Shifts can only be made inside these hours. Pacific wall-clock minutes.
export const openHours = sqliteTable("open_hours", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  weekday: integer("weekday").notNull(),
  startMinute: integer("start_minute").notNull(),
  endMinute: integer("end_minute").notNull(),
});

// A block of volunteer work the dispatcher needs staffed. date is a Pacific calendar day, "2026-12-22".
export const shifts = sqliteTable("shifts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  date: text("date").notNull(),
  startMinute: integer("start_minute").notNull(),
  endMinute: integer("end_minute").notNull(),
  workType: text("work_type", { enum: VOLUNTEER_SKILLS }).notNull(),
  slots: integer("slots").notNull().default(1), // how many people are needed
  instructions: text("instructions"), // what the dispatcher wants done, shown to the volunteer
  createdAt: createdAt(),
});

// Who the dispatcher picked for a shift and how they answered. Only the dispatcher creates these.
export const shiftAssignments = sqliteTable("shift_assignments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  shiftId: integer("shift_id").notNull().references(() => shifts.id),
  volunteerId: integer("volunteer_id").notNull().references(() => volunteers.id),
  status: text("status", { enum: SHIFT_RESPONSES }).notNull().default("invited"),
  invitedAt: createdAt(),
  respondedAt: integer("responded_at", { mode: "timestamp_ms" }),
  // Null until the dispatcher marks it. Only accepted assignments get marked, and only "showed" counts as hours.
  attendance: text("attendance", { enum: ATTENDANCE }),
});

// Hours a volunteer worked outside any shift (a driver's pickups, an event), reported by the volunteer or the dispatcher.
// These are self-reported: nobody checked them, and reports label them that way. date is a Pacific calendar day.
export const volunteerHours = sqliteTable("volunteer_hours", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  volunteerId: integer("volunteer_id").notNull().references(() => volunteers.id),
  date: text("date").notNull(),
  minutes: integer("minutes").notNull(),
  note: text("note"),
  reportedBy: text("reported_by", { enum: EDITORS }).notNull().default("volunteer"),
  createdAt: createdAt(),
});

export const drivers = sqliteTable("drivers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  email: text("email").notNull(),
  foodHandlerCard: integer("food_handler_card", { mode: "boolean" }).notNull().default(false),
  boxTruckQualified: integer("box_truck_qualified", { mode: "boolean" }).notNull().default(false),
  // Older free-text note ("Weekday mornings"). The structured times in volunteer_availability are what the app checks.
  availability: text("availability"),
  volunteerId: integer("volunteer_id").references(() => volunteers.id),
  createdAt: createdAt(),
});

// Vehicles belong to the organization, not to drivers.
export const vehicles = sqliteTable("vehicles", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  type: text("type", { enum: VEHICLE_TYPES }).notNull(),
  capacityLbs: integer("capacity_lbs").notNull(),
  refrigerated: integer("refrigerated", { mode: "boolean" }).notNull().default(false),
  freezer: integer("freezer", { mode: "boolean" }).notNull().default(false),
  createdAt: createdAt(),
});

export const donations = sqliteTable("donations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  donorId: integer("donor_id").notNull().references(() => donors.id),
  rawMessage: text("raw_message"), // the donor's original words, when posted as free text
  status: text("status", { enum: DONATION_STATUSES }).notNull().default("posted"),
  pickupStart: integer("pickup_start", { mode: "timestamp_ms" }).notNull(),
  pickupEnd: integer("pickup_end", { mode: "timestamp_ms" }).notNull(),
  safeBy: integer("safe_by", { mode: "timestamp_ms" }).notNull(), // food should be delivered before this
  postedAt: integer("posted_at", { mode: "timestamp_ms" }).notNull(),
  claimedAt: integer("claimed_at", { mode: "timestamp_ms" }),
  pickedUpAt: integer("picked_up_at", { mode: "timestamp_ms" }),
  deliveredAt: integer("delivered_at", { mode: "timestamp_ms" }),
  // Set when the destination confirms the food arrived. Null until then, even after the driver marks it delivered.
  receivedConfirmedAt: integer("received_confirmed_at", { mode: "timestamp_ms" }),
  // Miles the driver entered for this delivery. Null means use the straight-line estimate (see lib/reports.ts).
  miles: real("miles"),
});

export const donationItems = sqliteTable("donation_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  donationId: integer("donation_id").notNull().references(() => donations.id),
  description: text("description").notNull(),
  quantity: real("quantity").notNull(),
  unit: text("unit").notNull(), // "trays", "lbs", "cases", ...
  estimatedLbs: real("estimated_lbs").notNull(),
  storageType: text("storage_type", { enum: STORAGE_TYPES }).notNull(),
  perishability: text("perishability", { enum: PERISHABILITY }).notNull(),
});

// Links a donation to the people and equipment doing the work. Provider is set once matched.
export const assignments = sqliteTable("assignments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  donationId: integer("donation_id").notNull().references(() => donations.id),
  driverId: integer("driver_id").references(() => drivers.id),
  vehicleId: integer("vehicle_id").references(() => vehicles.id),
  foodProviderId: integer("food_provider_id").references(() => foodProviders.id),
  createdAt: createdAt(),
});

// The dispatcher asks a food provider whether it can take a specific load; the provider answers in the app.
// The newest request for the load's current destination is the one that counts.
export const destinationRequests = sqliteTable("destination_requests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  donationId: integer("donation_id").notNull().references(() => donations.id),
  foodProviderId: integer("food_provider_id").notNull().references(() => foodProviders.id),
  status: text("status", { enum: REQUEST_STATUSES }).notNull().default("waiting"),
  declineReason: text("decline_reason", { enum: DECLINE_REASONS }),
  // Estimated arrival at the destination when the request was made. Null on requests made before this existed.
  expectedArrivalAt: integer("expected_arrival_at", { mode: "timestamp_ms" }),
  // The later arrival the provider offered, while status is "countered". Becomes expectedArrivalAt once the dispatcher accepts it.
  counterArrivalAt: integer("counter_arrival_at", { mode: "timestamp_ms" }),
  createdAt: createdAt(),
  respondedAt: integer("responded_at", { mode: "timestamp_ms" }),
  // Set by the dispatcher when asking: if this destination declines, ask the next best one automatically.
  autoFallThrough: integer("auto_fall_through", { mode: "boolean" }).notNull().default(false),
  // True when this request was created by that automatic step rather than by the dispatcher.
  autoAsked: integer("auto_asked", { mode: "boolean" }).notNull().default(false),
});

// Every AI proposal and what the human did with it. Feeds the acceptance-rate metric.
export const aiSuggestions = sqliteTable("ai_suggestions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  kind: text("kind", { enum: SUGGESTION_KINDS }).notNull(),
  donationId: integer("donation_id").references(() => donations.id),
  input: text("input", { mode: "json" }),
  output: text("output", { mode: "json" }).notNull(),
  confidence: real("confidence"),
  decision: text("decision", { enum: SUGGESTION_DECISIONS }).notNull().default("pending"),
  finalOutput: text("final_output", { mode: "json" }), // what was actually used, if edited
  createdAt: createdAt(),
  decidedAt: integer("decided_at", { mode: "timestamp_ms" }),
});

// A driver's answer to the dispatcher's "help needed" alert for a load that has no driver yet.
export const CALL_ANSWERS = ["asked", "coming", "cant"] as const;

export const driverCalls = sqliteTable("driver_calls", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  donationId: integer("donation_id").notNull().references(() => donations.id),
  driverId: integer("driver_id").notNull().references(() => drivers.id),
  status: text("status", { enum: CALL_ANSWERS }).notNull().default("asked"),
  // When the driver says they can start. Set only while status is "coming".
  startAt: integer("start_at", { mode: "timestamp_ms" }),
  createdAt: createdAt(),
  respondedAt: integer("responded_at", { mode: "timestamp_ms" }),
});
