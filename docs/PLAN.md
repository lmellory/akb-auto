# AKB portfolio redesign implementation plan

Goal: deliver a portable ZIP of a redesigned public AKB storefront and retrieved original material, without personal attribution and without publication.

Architecture: buildless HTML/CSS/JS, generated HTML entry files for the known public routes, local catalog dataset and assets, hash routes for file:// portability. The public site's data is a snapshot, not a live inventory. No production API writes, real checkout or credential collection.

## Tasks

- [x] Retrieve public navigation, category tables, articles, news, vehicle brands/models and source images. Record successes, failures and unvisited database routes.
- [x] Extract catalog records and content into one local data bundle; preserve source HTML separately.
- [x] Implement shared responsive storefront, home, catalog/search/filter/pagination, product detail, vehicle selector, articles/news, delivery, contacts, local cart and account explanation pages.
- [x] Verify catalog queries, page bounds, cart persistence/recovery, navigation, keyboard, narrow layout and missing-route behavior. Validate HTML assets and no personal information.
- [x] Package all sources, local data, original snapshot, documentation and screenshots into a ZIP. Verify extraction and an extracted-site launch.

## Review focus

Hidden original prices stay undisclosed. Zero-match search offers reset. Malformed storage cannot break navigation. Source paths absent from the snapshot show an explicit boundary rather than invented compatibility information. Portfolio forms never pretend to place a real order.

Ruling: implement directly under the user's instruction to simply perform the redesign and return an archive; no intermediate design approval or external publishing. New isolated directory; no Git metadata or credentials needed.

PWA extension: standalone manifest, install instructions, home screen icons, mobile bottom dock and offline service worker added at user request. Browser confirms offline catalog ready. Physical-device installation remains unverified.

Final review corrections: cart Undo restores only the removed item and preserves intervening changes; verified with failing then passing regression tests and browser quantity-edit flow. Mobile primary targets measured 44 x 44 at 320px width. Audit path metadata will be redacted; logs omitted from archive. Final domain suite 10/10 and PWA suite 5/5 passed.
