---
version: alpha
colors:
  canvas: "#f4f6f8"
  paper: "#ffffff"
  ink: "#18212c"
  muted: "#596775"
  brand: "#d51d3b"
  line: "#dfe4e9"
  yellow: "#f9d64b"
typography:
  display:
    fontFamily: "Roboto Condensed, Bahnschrift, Arial Narrow, Segoe UI, sans-serif"
  body:
    fontFamily: "Roboto, Segoe UI, Arial, sans-serif"
rounded:
  control: "10px"
  card: "18px"
spacing:
  unit: "4px"
components:
  button:
    minHeight: "44px"
---

## Overview

AKB automotive parts store website commissioned for an existing business. Expressive merchandising home and familiar shopping catalogs. No personal attribution. Account, ordering and stock services remain explicitly unavailable until configured.

The homepage pairs an article-number search with a contained, real battery photo on a white product spotlight. Light gray vehicle selection and concise brand summaries keep the mobile page calm and useful. The reference is a well-organized parts counter: identifiable stock, part numbers, firm hierarchy. Avoid glossy startup gradients and irrelevant lifestyle stock photography.

## Colors

Runtime token owner is public/styles.css. Brand crimson retains recognition from the automotive brand; graphite is for typography and product bodies, pale gray for the canvas, yellow is a restrained battery-terminal/search accent. Green availability always includes text. Unknown prices are never fabricated.

## Typography

Self-hosted variable Roboto Condensed display and Roboto body, Cyrillic and Latin subsets with local font licenses. No external font requests. Display headings are strong and compact; technical article numbers use tabular numerals and monospace only where needed.

## Layout

Maximum content width 1240px. Main homepage hierarchy: navigation and search; editorial product hero; category shortcuts; vehicle selection; catalog picks; brand and delivery information. Catalog pages use a persistent category rail on desktop, horizontal category navigation and a native details filter disclosure on mobile. Product cards become readable one-column image-and-text rows below 760px. All data lists have explicit page bounds, URL filters and result counts.

## Elevation & Depth

Soft single shadows for product illustrations and overlays; borders define functional surfaces. No ambient animation. Reserve media geometry.

## Shapes

10px controls, 18px cards, pill status tags. Category illustrations remain SVG; the homepage spotlight uses an approved exact-product photograph.

## Components

Shared shell, button system, product cards, category cards, search, native select, status banner, pagination and empty state are single canonical owners in app.js and styles.css. Native select popups are intentionally platform-owned. Cart is browser-local and orders are never transmitted. Static source content is sanitized during extraction.

## Do's and Don'ts

Use verified names, articles and automotive parameters. Never manufacture prices, stock, guaranteed delivery times, trust statistics, reviews or vehicle compatibility. The customer interface contains no redesign banner, provenance attribution or external catalogue fallback links. Keep unavailable integrations visibly unavailable. No personal names, handles, workspace paths or author attribution in delivered website or docs.


## pen.dev design source

[Editable design canvas](https://app.pen.dev/s/e6k6EYR2_4TA010qgLejfV1apXZLpTmWbnicB1Epc2U). Frames: AKB · Каталог · Desktop; AKB · Каталог · Mobile; AKB · Карточка товара. The canvas establishes the catalog system; exact source names and long article labels are preserved in the implementation. The site now has 300 verified exact-product photos. Square white-background WebP frames preserve the entire package. Unverified products retain explicitly labelled category illustrations; analogues and conflicting package sizes are excluded.

Catalog text is 16px desktop and 15–16px mobile; utility labels are 11–14px. Controls are at least 44px. `public/styles.css` owns runtime tokens and the catalog refinement rules. Auth screens offer phone/SMS and Google as visibly unavailable integrations; no simulated sign-in or submitted personal data.

## Vehicle selection

Brand, optional year, model/body and engine variant use canonical native selects in a four-column desktop panel, two-column tablet and single-column mobile layout. A compact progress indicator and vehicle summary communicate selection. Up to four cars persist locally with removal/Undo; focus follows the current action. Vehicle parameter JSON loads per model with loading, retry and empty states. URL state restores selection on Back/Forward. The current data contains 5805 models and 37489 variants. Parts applicability requires an independent verified catalogue integration; selecting a car does not imply that generic catalogue items fit it.

## React storefront repair

The current runtime is src/App.tsx and src/index.css (React/Vite). Preserve the updated layout and crimson/graphite identity. Product photos must remain exact approved SKU photos. Generated facade imagery is labelled illustration. Checkout prepares a local draft only and must never simulate a submitted order. URL filters and back/forward are canonical; the cart drawer uses a native modal dialog with Escape and focus restoration. Locally hosted Cyrillic-capable Roboto and Roboto Condensed replace external Latin-only fonts. Build-generated React PWA cache replaces the legacy worker on deployment.
