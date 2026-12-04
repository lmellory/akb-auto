# Order reliability and storefront corrections

Approved scope: fix the audited order processing defects and the supplied storefront feedback; preserve store integration boundaries.

1. Add regressions for duplicate submission, Redis command errors, concurrent claims and current recent-order state. Run RED.
2. Implement atomic Redis creation with idempotency, atomic claiming, authoritative recent-order reads and explicit storage errors. Preserve existing recent-list records.
3. Keep a submission key across network retries; accurately describe receipt and notification states.
4. Correct mobile grid sizing, collapse battery wizard, isolate maps, normalize images/card footers/logo, remove duplicate fonts and raw price-list name; rank related products by specifications.
5. Run all tests, typecheck and production build; check desktop/mobile browser, deploy source to existing Vercel project and verify anonymous API/read-only routes. Do not send real orders or Telegram messages during verification.

Validation: regressions first reproduced failures, 72 tests pass, strict typecheck and build pass; production Lua executed with fakeredis/lupa (duplicate creation, payload conflict, concurrent claim, TTL, wrong-type preflight). Mobile 390px catalogue has no horizontal overflow; wizard/filter panels start collapsed; 95Ah AGM suggestions remain 95–105Ah AGM. Independent review completed with no remaining important blockers.
