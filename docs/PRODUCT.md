# Save the Noms: Product Doc

> **Status:** Draft v0.1. A demo and portfolio project. Feed Spokane is used as a realistic context. This project is not affiliated with or endorsed by Feed Spokane or any organization named in it. The demo data uses real Spokane-area organization names for realism, but all contacts, quantities, messages, and donation events are invented.

## 1. Problem

Food rescue coordination is manual and slow. Donors, drivers, and recipient organizations are connected by phone calls, texts, and ad-hoc updates. Every pickup and delivery depends on someone relaying information by hand. That is time-consuming for a small staff, and it delays perishable food reaching the places that need it most.

## 2. Context (from public sources)

Feed Spokane, a Spokane Valley non-profit, rescued over 1.1 million pounds of food in 2025, about 27,500 to 35,000 lbs a week. It works with about 120 donors (restaurants, caterers, hotels, grocers, wholesalers, farmers). Around 30 volunteers drive refrigerated vans and deliver to 40+ non-profit food banks and meal sites. Donors "only deal with one person," so a single coordinator is likely a bottleneck.

**Assumption to validate:** Feed Spokane's day-to-day coordination is not public. The current-state workflow below is inferred, and the case study should say so.

## 3. Users

| Persona | Goal | Pain today (assumed) |
|---|---|---|
| **Donor** (restaurant, grocer) | Get surplus food picked up quickly with minimal effort | Calling or texting, unclear pickup times, food waiting |
| **Dispatcher / coordinator** | Match donations to drivers and recipients before food expires | Juggling calls and texts, no single view of what's open |
| **Driver** (volunteer) | Know where to go, what to pick up, and what to do next | Instructions relayed piecemeal |
| **Food provider** (pantry, meal site) | Receive suitable food they can use | Learning about food late, or getting food that doesn't fit their needs |

The demo has a screen for each of these four roles. The food provider screen (`/provider`) lists loads the dispatcher has asked them about, with accept and decline (a reason is required to decline), and shows what they have received from Feed Spokane. A provider that can't take a load at the expected time can offer a later arrival (30 minutes to 4 hours later); the dispatcher accepts the new time, asks again, or chooses another destination, and the load can't be delivered while an offer is pending. When asking, the dispatcher can tick "If they decline, automatically ask the next best destination": a decline then moves the load to the next destination by the rules-based ranking (never one already asked) and asks it, so food keeps moving; the dispatcher sees who declined and why and can step in at any point. Cards on the dispatcher board show each load's destination and whether it has accepted. Each request shows an estimated arrival time and the driver's name and phone. The estimate is plain arithmetic (pickup window, straight-line distance, 30 mph), not a model. After a load is marked delivered, the provider confirms it arrived; until then the dispatcher sees "Awaiting receipt confirmation". The dispatcher sees the answer on the donation and can't mark a load delivered to a destination that declined.

## 4. Current-state workflow (inferred)

1. A donor calls or messages that food is available.
2. The coordinator writes down the details and finds a driver by phone or text.
3. The driver picks up the food and brings it back to the warehouse (or delivers it directly).
4. The coordinator works out which food provider should receive it and relays that.
5. Details of what happened are recorded afterward, if at all.

## 5. Proposed solution

A single shared workspace where a donation moves through one pipeline: **Posted → Claimed → Picked up → Delivered**. AI handles the repetitive parts (turning messy messages into structured data, suggesting matches, drafting messages). People make the decisions.

### v1 scope

**Role-based views** (a role switcher, no authentication):
- **Donor:** post a donation (free text or form).
- **Dispatcher:** dashboard of open donations, status pipeline, assign drivers, review AI suggestions.
- **Driver (mobile-friendly):** see assigned pickups, mark picked up and delivered.

**AI features** (what each one does, its guardrails, and its eval status: [AI-FEATURES.md](AI-FEATURES.md)):
1. **Intake extraction.** Free-text donation messages become structured fields (items, estimated pounds, perishability, pickup window). Staff confirm or edit before it is saved.
2. **Match suggestions.** Rank recipient food providers for each donation (need, capacity, distance, food type, time to expiry). The dispatcher approves.
3. **Drafted communications.** Pickup confirmations, delivery notices, driver briefs. A person reviews them before sending.

**Destinations:** a load can be delivered to a food provider or to the rescue organization's own warehouse. v1 treats a delivery to the warehouse as a final stop. Tracking the second leg out to a provider is deferred (see [ROADMAP.md](../ROADMAP.md), "Routing").

**Impact summary:** pounds rescued, time to claim, and coordinator time saved (simulated in the demo). A metrics export (`/metrics`, linked from the dispatcher page) works out the figures Feed Spokane shows on its Impact page (pounds rescued, weekly average, donor locations, community agencies served, vehicles used) for a chosen period, as CSV or JSON, with each figure's definition included.

### Principles
- **Human in the loop.** AI proposes and a person approves. Food safety makes wrong autonomous decisions costly.
- **Show the uncertainty.** Low-confidence extractions are flagged for review, not silently accepted.
- **Works without AI.** Every AI feature has a manual path and a no-API-key demo fallback.

## 6. Non-goals (v1)

Real authentication, real notifications (email/SMS), route optimization, payments or donor fundraising, a recipient-facing screen, regulatory compliance tooling. Many of these are on the [roadmap](../ROADMAP.md).

## 7. Success metrics

| Metric | Why | Target (demo, simulated) |
|---|---|---|
| Time from donation posted to claimed | Speed is the core promise | Minutes, down from hours |
| Coordinator minutes per donation | Capacity of a small staff | Cut substantially |
| Extraction accuracy on the eval set | Is the AI trustworthy enough to assist? | Set after the first eval run |
| Share of AI suggestions accepted without edits | Real usefulness | Tracked, no target yet |
| Pounds delivered before the safe-by time | Outcome that matters | Higher is better |

## 8. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Wrong perishability or quantity extracted, leading to unsafe or misrouted food | Human confirmation, confidence flags, conservative defaults |
| Over-trusting AI matches | Show reasoning and require dispatcher approval |
| Model or API outage | Manual path and a fallback mode |
| Implying a real organization took part in or endorsed the demo | Visible disclaimer in the app and README; names only, with all other details invented; no real contacts or addresses |

## 9. Evaluation plan

Build a set of 30 to 50 realistic, messy donation messages with expected structured outputs. Report extraction accuracy per field, and note failure modes and what was changed in response. Include this in the README.

## 10. Open questions

- How does Feed Spokane actually coordinate today? (Validate the inferred workflow if possible.)
- Which fields do coordinators need at intake that donors usually leave out?
- How should "need" be defined for food providers in matching?

## 11. Future work

See [ROADMAP.md](../ROADMAP.md).

## 12. Model-choice analysis (skeleton)

**Status:** planned, nothing built. Waiting for the owner to say "Go".

**Question:** which features (intake, destination matching, message drafts) can move from Opus to Haiku, the cheaper model?

**Folder:** `analysis/`

| Table | One row per | Source |
|---|---|---|
| `eval_runs` | feature, model, prompt version, test set | Saved results in `eval-results/` (real model output) |
| `eval_grades` | test case in a run, with pass/fail and failure type | Saved results (real model output) |
| `donations`, `donation_items` | donation, food item | App data (invented) |
| `ai_suggestions` | suggestion and what the person did | Simulated, and labeled as simulated. The local table had 0 rows when this was written. A separate Claude session plants problems and keeps the answer key sealed. |

**Pipeline:** load files, check fields, set bad rows aside, build tables, confirm row counts.

**Queries** (in SQLite; write down the expected result before running each one)

1. Pass rate by feature and model, comparing only the same cases and prompt version.
2. Cost and speed per correct answer.
3. Unsafe versus cosmetic failures.
4. Edit and reject rate by feature (simulated).
5. Trap: joining food items inflates donation counts.
6. Trap: an inner join drops donations with no suggestion.

**Checks:** hand-label a sample of test cases without looking at the existing answer key, then compare.

**Switching rule (proposed, not yet confirmed; settle it before comparing):** switch a feature only if Haiku has no unsafe errors and its pass rate is within 5 points of Opus.

**Outputs:** a one-page note (decision, rule, evidence, next step, what is still not trusted) and a 5-minute walkthrough that covers one query, one bug caught and the decision.
