---
name: Yuvnix
description: A mobile-first residence board for shared groceries, cab seats and conversations.
colors:
  primary: "#4F46E5"
  canvas: "hsl(0 0% 98%)"
  surface: "#FFFFFF"
  ink: "hsl(226 25% 12%)"
  secondary-ink: "hsl(222 10% 38%)"
  hairline: "hsl(227 12% 85%)"
  active-surface: "hsl(239 90% 96%)"
  active-ink: "hsl(244 61% 46%)"
  countdown: "#D97706"
  confirmed: "#059669"
  dark-canvas: "hsl(222 33% 6%)"
  dark-surface: "hsl(221 22% 10%)"
  dark-ink: "hsl(216 15% 94%)"
  dark-action: "hsl(240 90% 78%)"
typography:
  display:
    fontFamily: "Plus Jakarta Sans, sans-serif"
    fontSize: "clamp(2.75rem, 4.75vw, 4.45rem)"
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: "-0.04em"
  body:
    fontFamily: "Plus Jakarta Sans, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  data:
    fontFamily: "ui-monospace, monospace"
    fontSize: "0.75rem"
    fontWeight: 500
rounded:
  chip: "6px"
  panel: "12px"
  illustration: "16px"
spacing:
  inline: "8px"
  row: "16px"
  card: "20px"
  section: "48px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface}"
    height: "44px"
    rounded: "{rounded.panel}"
  feed-panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
---

## Overview

The home illustration gives the app a specific place. Railings, a waiting cab and grocery bags introduce the same decisions students make inside the product. Once a student opens a building, the interface gives the space to handles, item lists, pickup points and departure times.

## Colors

Indigo identifies the primary action and active navigation. Feed flairs pair colour with an icon and text. Grocery carts use indigo, cab shares use green and interest votes use orange. An amber meter tracks progress towards the store minimum and turns emerald at the threshold. Errors carry a rose tone and a written recovery action.

The dark appearance uses a slate canvas, a slightly lighter panel and a light indigo action with dark text. Use the semantic CSS variables in shared components so each appearance can set its own contrast. Reserve the brighter semantic colours for marks and meter fills. Small status text uses the darker or lighter steps appropriate to its surface.

## Typography

Plus Jakarta Sans is served locally. The home title uses two short lines. Operational pages use a smaller bold heading, followed by the next action or a short explanation. Use monospace with tabular figures for handles, rupees, seats and countdowns. A feed title should identify the order, destination or question by itself.

## Layout

The shell uses a centred container with a 1280px maximum width. Its horizontal padding grows from 20px on phones to 48px on larger screens. Home pairs the primary actions with the courtyard, then stacks them on phones. Operational screens use a single column on small screens. A wide residence hub places pickup information beside the feed. The mobile tab bar reserves the device’s bottom safe area.

## Elevation & Depth

A one-pixel border separates most panels and feed rows. The active filter uses a tint or an underline, depending on whether the control sits in the header or above a list. The notifications menu and modal overlays use elevation to indicate focus.

## Shapes

Cards and dialogs use gently rounded corners. The interest control and mobile active-tab background use a pill. Use the solid geometric Y mark on the tab icon, app launcher and in-app wordmark.

## Components

| Element | Lucide icon | Placement and meaning |
| --- | --- | --- |
| Home | House | Main and bottom navigation |
| Residence | Building2 | Directory and membership actions |
| Grocery cart | ShoppingBag | Cart flair, card or navigation |
| Cab share | Car or CarFront | Ride flair, route card or navigation |
| Suggestion | Lightbulb | Proposed change or group plan |
| Quick ask | MessageSquarePlus | Short question or borrowing request |
| Gate notice | Megaphone | Building announcement |
| Interest and replies | ArrowUp, MessageSquare | Feed footer with count and accessible action name |
| Timing and location | Clock3, MapPin | Deadline or pickup metadata |
| Restricted pickup | LockKeyhole | Member-only gate details |
| Updates | Bell | Notifications menu |

Lucide strokes use 1.75 throughout. Metadata icons are usually 14–16px, with larger marks for empty states. Give icon-only buttons an accessible name and 44px touch area on phones.

**Residence feed card.** Read from flair, handle and time into the title and short body. A cart adds its pooled total and lock deadline. A ride adds its route and seat availability. Votes and replies sit together at the bottom, with the detail link aligned opposite where space allows.

**Composer.** Expand inline to choose a flair and enter the title and optional details. Keep the draft visible after a failed submission. A successful post returns the feed to its newest entries.

**Free-delivery meter.** Show the current estimate, store minimum and remaining amount in rupees. Clamp the visual fill at the minimum while preserving the actual amount in the text. The progressbar exposes its range and a readable description to assistive technology.

**Chat and replies.** The dialog contains a title, scrollable conversation and composer. The viewport-relative height leaves room for the mobile keyboard. Handle, timestamp and message remain legible without relying on colour.

**Control feedback.** Use a visible focus outline, disabled state during writes, an inline error on failure and textual confirmation for state transitions. The theme follows the device until the student chooses an appearance.
