# Roadmap and Future Enhancements

A running backlog of ideas that are out of scope for v1. Add new ideas at the bottom of the relevant section. When one is promoted into scope, move it to `docs/PRODUCT.md` and note the date here.

Status key: `idea` (captured), `scoped` (written up), `planned` (committed to a version).

## Donation details
| Idea | Why it matters | Status |
|---|---|---|
| Donors indicate **storage requirement**: ambient, refrigerated, or frozen | Food safety, and decides which vehicles can carry it | done: donors set it per item (or the intake reader fills it in), and code checks it against vehicles and food providers |
| Capture **temperature handling notes** (hot-held, cooled, time out of temperature) | Prepared food has strict safe windows | idea |
| Donors specify **packaging configuration**: palletized or loose, plus container type (cases, totes, trays, bulk bins) | Tells dispatch whether a forklift, pallet jack, or extra hands are needed, and what vehicle fits | idea |
| Capture **loading details** (dock vs. curbside, forklift available, number of pallets) | Prevents surprises at pickup and feeds vehicle capacity planning | idea |

## Vehicles and capacity
| Idea | Why it matters | Status |
|---|---|---|
| Model **truck/van dimensions and capacity**, including refrigerated vs. frozen vs. ambient zones | Stops over-assigning pickups a vehicle can't hold | idea |
| **Projected "full" point** on a route: show when the vehicle will be too full for more pickups and must return to the warehouse | Lets dispatch sequence pickups and plan return trips | idea |
| Warehouse capacity awareness (18,000 lb limit per Feed Spokane's site) | Avoids sending more food than can be stored | idea |

## Routing
| Idea | Why it matters | Status |
|---|---|---|
| **Two-leg routing**: donor → warehouse → food provider, or donor → provider directly. The second leg gets its own driver, vehicle, and timing | Matches how the operation actually works: much of the food is sorted and stored at the warehouse first. v1 only lets a load be delivered to the warehouse as a final stop, so what happens next isn't tracked | scoped |
| Track **warehouse inventory** (what's on hand, storage type, safe-by) and offer it for redistribution | Needed once the warehouse is more than a final stop | idea |
| **Warn on double-booking**: flag a driver or vehicle with overlapping pickups | The v1 dashboard only shows the count of active pickups per driver and vehicle | done (2026-12-19): the claim form warns, without blocking, when the chosen driver or vehicle has a claimed pickup with an overlapping window |

## Destination confirmation
| Idea | Why it matters | Status |
|---|---|---|
| Dispatcher **asks a destination if it can receive** this specific food at the projected arrival time (food type, amount, storage, ETA), and the destination **accepts or declines** in the app | Today a destination is chosen from stored facts, but the dispatcher has no way to know the staff are there, the fridge has space, or the delivery window works right now. Confirming before the driver leaves avoids wasted trips and food sitting on a truck | partly done (2026-12-19): ask and accept/decline work; the request doesn't carry an ETA yet |
| Let a destination **decline with a reason** (no space, closed, wrong food) or **counter** (later time, smaller amount) | Gives the dispatcher something to act on instead of silence | partly done (2026-12-19): decline with a reason and a later-time counter work; a smaller-amount counter doesn't (it needs a load to be split across destinations) |
| **Fall through to the next suggestion** when a destination declines or doesn't answer in time, and ask the next one | Keeps food moving with little dispatcher effort; builds on match suggestions already ranking the top three | done (2026-12-25): on a decline the next destination can be asked automatically; on no answer the board flags it after 30 minutes or less and the dispatcher asks the next one with a button. Moving on without a person is not done: it would need a scheduled job |
| Show the **answer status** (waiting, accepted, declined) on the dispatcher board, and block marking a load as delivered to a destination that declined | Makes the confirmation visible and enforceable | done (2026-12-19): status shows on the dispatcher panel; delivery is blocked after a decline |
| Record **response times and decline reasons** per destination and feed them back into match suggestions | A destination that often declines or answers slowly should rank lower; reasons reveal real constraints that the stored profile misses | partly done (2026-12-24): providers that often decline or answer slowly are moved down in suggestions, with the reason shown. Not done: using the decline reasons themselves |

## Food provider page
| Idea | Why it matters | Status |
|---|---|---|
| Provider page (`/provider`): loads awaiting an answer, loads on the way, and a "received from Feed Spokane" total | Gives providers a place to answer requests and see what they've received | done (2026-12-19) |
| Show an **ETA** and the driver's contact on each request | Lets the provider plan staff and storage | done (2026-12-19): estimated from the pickup window and straight-line distance, shown with the driver's name and phone |
| Let the dispatcher **adjust the ETA**, and **refresh it** when the driver picks up or runs late | The estimate is fixed when the request is made; real traffic and delays aren't modeled | idea |
| Provider **confirms a delivery was received**, after the driver or dispatcher marks it delivered | A second check on delivery; the dispatcher sees which deliveries are still unconfirmed | done (2026-12-19) |
| **Remind** the dispatcher about deliveries unconfirmed after a set time, and let the provider report a problem (short, wrong food) instead of confirming | A load marked delivered that never arrived should surface quickly | idea |
| Provider **receiving hours and current storage room**, entered by the provider | Replaces guessing from stored facts when matching | idea |

## Volunteer coordination
| Idea | Why it matters | Status |
|---|---|---|
| Admin sends a **"help needed" broadcast** to qualified drivers | Replaces calling and texting people one by one | done (2026-12-25): the dispatcher alerts free, qualified drivers from a load that has no driver |
| Drivers **respond in-app** and check in with the time they can start | Faster fill, with a clear record of who is coming | done (2026-12-25): drivers say how soon they can start, and the dispatcher picks one |
| **Qualification tracking** (food handler card, vehicle type, availability) so only eligible drivers are notified | Food safety and compliance | done (2026-12-25): weekly times, not-available switch, a warning when assigning, and help alerts go only to eligible drivers |
| **Volunteer management**: sign-up, skills, a lead flag the dispatcher sets, deactivation, open hours and shifts the dispatcher staffs, shift alerts through OneSignal with accept and decline, attendance, and hours reports with print and CSV export | Covers the volunteer side of running the organization, and feeds the "volunteer hours" figure in the annual report | done (2026-12-22): all four parts built: (1) availability and the driver warning; (2) sign-up, skills, deactivate, lead, dispatcher edits; (3) open hours, shifts, assignment, alerts, accept or decline, food safety rules (placeholders); (4) attendance and hours reports |

## Food provider requests
| Idea | Why it matters | Status |
|---|---|---|
| Food providers post **dated wish lists** (what they need, how much, by when), e.g. for a specific event serving a particular population | Moves from "send what's available" to "send what's needed", and lets providers plan events | idea |
| Donors, other providers, and food rescuers can **respond to a wish list** (pledge items, offer surplus, or arrange pickup) | Several parties can fill one request | idea |
| Capture **constraints** on a request: cooking capability or equipment, food types they can prepare, quantity, dietary needs of the population served | A provider may only be able to cook certain foods, so matches must fit | idea |
| Track **fulfillment progress** against a wish list (requested vs. pledged vs. delivered) | Shows what's still missing before the date | idea |
| Feed wish lists into **match suggestions** | Gives the matching feature explicit demand, not just inferred need | idea |

## Notifications
| Idea | Why it matters | Status |
|---|---|---|
| **Web push opt-in** through the OneSignal Web SDK, with no user accounts | Lets people be reached on their phones without logins | done (2026-12-20): SDK, service worker, subscribe bell and iPhone manifest are deployed; alerts confirmed arriving on the owner's phone |
| **Alert a provider** when asked to take a load (by the dispatcher or by automatic fall-through), targeting the role-switcher identity as a OneSignal External ID | Cuts the wait on requests nobody has seen. Anyone can pick any identity in this demo, so real use needs identity verification first | done (2026-12-20): built and live; sends only when `ONESIGNAL_API_KEY` is set. Confirmed arriving on the owner's phone |
| **More alerts**: tell the dispatcher about a decline or later time, tell a donor a driver is coming | Closes the loop for the other roles | idea |
| Show **Add to Home Screen instructions** on iPhone and iPad | iOS only allows web push from a Home Screen app, so a Safari tab shows no subscribe button | idea |

## Reporting
| Idea | Why it matters | Status |
|---|---|---|
| **Export the metrics shown on feedspokane.org** (such as pounds rescued and the number of donors and food providers served) as CSV or JSON, computed from delivered loads in the app | Staff could update the public website from the app's numbers instead of tallying by hand. Which figures the site publishes, and how they're defined, needs checking with Feed Spokane before building | done (2026-12-20): `/metrics` and `/api/metrics` export pounds rescued, average per week, donor locations, community agencies served and vehicles used, for a chosen period as CSV or JSON. Figures were chosen from the website and the 2025 Annual Report ("Our Impact at a Glance"); the definitions are mine and still need confirming with Feed Spokane. Individuals served can't come from this app. Miles, counties served and rural pounds were added on 2026-12-24. Volunteer hours are tracked (2026-12-22) but reported separately, not in this export |
| Per-provider and per-donor **delivery reports** for a date range (the annual report names pounds to individual agencies, for example 49,808 lbs to one) | Thank-you letters, grant reports and donor tax receipts | done (2026-12-24): `/dispatcher/reports`, with print and CSV |
| Record a **county or rural flag** on providers and **trip mileage** | The annual report publishes counties served, rural pounds and miles driven; the app has none of these inputs. (Volunteer hours, once part of this item, are tracked as of 2026-12-22.) | done (2026-12-24): providers set county and rural on their page; miles are estimated per delivery and the driver can correct them |

## Intelligence
| Idea | Why it matters | Status |
|---|---|---|
| Learn **recurring donation patterns** per donor and pre-schedule pickups | Cuts coordinator calls | idea |
| Predict **recipient need** from past intake | Better matching over time | idea |

## Notes
- Source of truth for what's in v1: `docs/PRODUCT.md`.
