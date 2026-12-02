# Shared interaction contract

| Capability | Canonical owner | Source of truth | Allowed variants | Verification |
| --- | --- | --- | --- | --- |
| Select/Listbox | public/app.js native select markup | This contract | Native platform-owned popup | Browser keyboard and mobile checks |
| Form | public/app.js delegated form handlers | This contract | Search, vehicle, local contact draft | Browser empty/success states |
| Scrollbar | public/styles.css global selectors | DESIGN.md tokens | Document and native overflow | Mobile width checks |
| Toast | public/app.js notify | This contract | Information, removal Undo | Cart browser flow |

Visual owner: DESIGN.md and public/styles.css. Russian interface; regional currency is PMR rubles, no invented MDL prices.

Canonical map: Search/filter/sort/pagination = app.js URL routing; native selects = app.js form helpers with browser-owned popups; forms = app.js local validators; scrollbars = styles.css global baseline; notifications = one #status live region; cart = domain.js and guarded localStorage; dialogs = native dialog with showModal(), Escape and opener focus restoration. There are no destructive server actions or account credentials.

Navigation uses hash routes and updates title/main focus. Generated entry pages redirect to their matching local route without losing the source-route identity. Imported route entries map to local screens. Back/forward restores query, category, page, sort and selected vehicle. Pagination is 24 items and clamps after filtering.

Search has a clear button, explicit submit and local matching by article/description/brand. Search is local. Empty results offer reset. Vehicle selects use only retrieved source values; variant details load per model and show owned loading, retry and empty states. Compatibility is never fabricated.

Cart contains article and quantity only; quantity constrained to integers 1–99. Corrupted or blocked browser storage falls back to session memory with a visible explanation. Remove has Undo. The final action creates a downloadable draft list locally; no order, payment or email is sent.

Account routes show the planned phone/SMS and Google methods, disabled with a visible explanation until real integrations exist. No passwords, simulated successful sign-ins or submitted phone numbers. All source text enters HTML through escaping; arbitrary source markup/scripts never run inside the site.

Accessibility: 44px primary targets, native links/buttons/inputs, visible focus, labelled fields, keyboard native select/dialog, live result feedback, one natural document scroller, reduced motion and forced colors. Unknown route gets an owned 404 with a catalog/home recovery link.

Mobile filters use native details/summary with keyboard operation and preserve disclosure state when changing filters on the same route. Desktop opens the filter panel and hides its summary. Cart quantity edits preserve page scroll and restore focus to the changed control. All app-shell scripts and styles use build-versioned URLs included in offline precaching.

Vehicle selection canonical owner: app.js vehicleState/vehicleURL/selectVehicle, domain.js inVehicleYear/vehicleYears/normalizeGarage. Year filtering uses exact imported variant years when present. Same-name manufacturers merge their model lists. Model payloads load lazily from local assets/vehicles JSON and cache after visits. Garage has a four-car limit, safe storage fallback, remove/Undo, and heading focus restoration. No redesign/provenance banner or off-site catalogue fallback appears in the customer interface.
