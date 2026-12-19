# Roadmap and Future Enhancements

A running backlog of ideas that are out of scope for v1. Add new ideas at the bottom of the relevant section. When one is promoted into scope, move it to `docs/PRODUCT.md` and note the date here.

Status key: `idea` (captured), `scoped` (written up), `planned` (committed to a version).

## Donation details
| Idea | Why it matters | Status |
|---|---|---|
| Donors indicate **storage requirement**: ambient, refrigerated, or frozen | Food safety, and decides which vehicles can carry it | idea |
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
| **Warn on double-booking**: flag a driver or vehicle with overlapping pickups | The v1 dashboard only shows the count of active pickups per driver and vehicle | idea |

## Volunteer coordination
| Idea | Why it matters | Status |
|---|---|---|
| Admin sends a **"help needed" broadcast** to qualified drivers | Replaces calling and texting people one by one | idea |
| Drivers **respond in-app** and check in with the time they can start | Faster fill, with a clear record of who is coming | idea |
| **Qualification tracking** (food handler card, vehicle type, availability) so only eligible drivers are notified | Food safety and compliance | idea |

## Food provider requests
| Idea | Why it matters | Status |
|---|---|---|
| Food providers post **dated wish lists** (what they need, how much, by when), e.g. for a specific event serving a particular population | Moves from "send what's available" to "send what's needed", and lets providers plan events | idea |
| Donors, other providers, and food rescuers can **respond to a wish list** (pledge items, offer surplus, or arrange pickup) | Several parties can fill one request | idea |
| Capture **constraints** on a request: cooking capability or equipment, food types they can prepare, quantity, dietary needs of the population served | A provider may only be able to cook certain foods, so matches must fit | idea |
| Track **fulfillment progress** against a wish list (requested vs. pledged vs. delivered) | Shows what's still missing before the date | idea |
| Feed wish lists into **match suggestions** | Gives the matching feature explicit demand, not just inferred need | idea |

## Intelligence
| Idea | Why it matters | Status |
|---|---|---|
| Learn **recurring donation patterns** per donor and pre-schedule pickups | Cuts coordinator calls | idea |
| Predict **recipient need** from past intake | Better matching over time | idea |

## Notes
- Source of truth for what's in v1: `docs/PRODUCT.md`.
