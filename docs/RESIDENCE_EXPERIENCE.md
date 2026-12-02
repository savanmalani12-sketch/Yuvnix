# Yuvnix residence experience

The residence is the starting point for local activity. Students who already know what they need can open Carts or Rides directly. Both paths use the same cart or ride record, so a reservation, deadline or pooled total has a single source of truth.

## Sitemap

```mermaid
flowchart TD
  Home["Home · /"] --> Directory["Residences · /communities"]
  Home --> Carts["Group carts · /carts"]
  Home --> Rides["Shared rides · /rides"]
  Directory --> Request["Request a residence · /communities/request"]
  Directory --> Hub["Building · /communities/:id"]
  Hub --> Gate["Resident pickup instructions"]
  Hub --> Feed["Residence feed"]
  Feed --> Post["Suggestion, quick ask or gate notice"]
  Feed --> Vote["Interest votes and threaded replies"]
  Feed --> Cart["Cart details · /carts?cart=id"]
  Feed --> Ride["Ride details · /rides?ride=id"]
  Carts --> Cart
  Rides --> Ride
  Cart --> CartChat["Cart participant chat"]
  Ride --> RideChat["Host and confirmed rider chat"]
  Shell["App navigation"] --> Profile["Your profile · /profile"]
  Shell --> Alerts["Notifications"]
```

## Screen wireframes and interactions

Read each row from the top of the screen down. Desktop uses a horizontal header. Mobile keeps Home, Residences, Carts, Rides and Profile in the bottom navigation. The active destination has an icon, a text label and an cobalt tint.

| Screen | Content order | Interaction and recovery |
| --- | --- | --- |
| Home | Residence and order actions beside the courtyard illustration → three utilities → example feed → three steps → request a building | Examples explain the data users will see. Each link opens the relevant product screen. |
| Residence directory | Title and request action → instant search and type counts → matching buildings | Search across building name, city, area and college affiliation. Clearing filters restores the directory. A failed fetch offers a retry. |
| Building request | Return link → form → location and proposed pickup details → review submission | Sign in to submit. Keep the draft on validation or network failure and show confirmation after the server accepts the request. |
| Residence hub | Building name, handle and resident count → membership actions → composer, filters and feed → pickup information | The desktop sidebar keeps gates beside the feed. Students join after a one-time location check within 60 m of the saved building pin at the main gate. Active members see their gates. |
| Feed post | Icon flair, author handle and time → title and excerpt → cart meter or ride route when relevant → interest, replies and detail actions | Filter by kind, then sort by activity, deadline, votes or recency. Upvotes change immediately, reconcile with the server and show a retry message on failure. |
| Suggestion or ask | Expand composer → choose suggestion, quick ask or gate notice → title and details → publish | Publishing refreshes the feed. Threaded replies open in a keyboard-accessible dialog with a fixed composer. Replying to a comment identifies the recipient. |
| Cart list | Open, Past and All filters → store, deadline, title, residence and total → chat and items | Time-based locks move carts out of Open. Signed-out students see a labelled example. A member with an empty list can start a cart. |
| Start cart | Residence and store → title → delivery minimum → initial item rows and running total → timer and pickup note → submit | Presets support ₹149, ₹199, ₹249 and ₹500. Quantities multiply unit estimates. At least one host item is required. Cart and item creation share a database transaction. |
| Cart details and chat | Threshold and deadline → item rows by handle → item form → host controls | Members add items while open. Eligible owners can remove items. Hosts lock, order and mark delivery. Cart participants use the chat dialog to arrange pickup. |
| Rides | Upcoming, My rides and Past → pickup and destination, departure, seats and host → details | A resident offers a ride from the verified curb. A seat request stays pending until the host accepts or declines. Accepted reservations reduce availability. Cancellation restores the seats. |
| Ride details and chat | Route → reservation status and seats → rider or host actions → chat | The host and accepted riders can coordinate pickup. Pending riders can withdraw. The database checks availability again at acceptance. |
| Profile and notifications | Public handle and private email → account actions → install settings | Google sign-in returns to the originating route. The notification menu supports keyboard navigation and read actions. Appearance defaults to the device preference and remembers an explicit choice. |

## Shared component contracts

| Component | Inputs and behaviour |
| --- | --- |
| ResidenceFeedCard | Receives one feed entry, the active student ID and a replies action. Source cart and ride IDs link to their own detail views. The upvote control exposes its pressed state and post title. |
| SuggestionsComposer | Receives a residence ID and success callback. Keeps text while the request is in flight, validates the title and reports publication errors inline. |
| FreeDeliveryProgress | Receives the pooled estimate and optional store threshold. Displays both values, clamps the meter to its target and announces the amount remaining. A cart without a threshold displays its estimate. |
| RouteStrip and SeatDots | Keep pickup, destination and seats legible at phone width. Seat availability is also expressed as text. |
| DialogContent | Supplies a named Radix dialog, modal focus containment, Escape dismissal and a labelled close button. Scrollable message history keeps the input in reach. |

## Data setup

For a **fresh local database**, apply the SQL files in this order. Existing environments need their outstanding migrations only. The base schema declares types and tables for a new installation.

1. `supabase/schema.sql`
2. `supabase/fix_join_community.sql`
3. `supabase/cart_features_and_notifications.sql`
4. `supabase/ride_chat_and_handles.sql`
5. `supabase/cart_workflow.sql`
6. `supabase/residence_access.sql`
7. `supabase/residence_feed.sql`

After the access migration, apply `supabase/migrations/20261202000002_location_membership.sql`. Existing active memberships keep access. New and returning members need a fresh location reading with reported accuracy of 60 m or better. Place the residence pin at the main pedestrian gate. The feed migration includes earlier carts and rides. The cart and ride migrations add chat tables to the existing Supabase Realtime publication where available. Google OAuth also requires a configured provider and an allowed callback at the app origin followed by `/auth/callback`.
