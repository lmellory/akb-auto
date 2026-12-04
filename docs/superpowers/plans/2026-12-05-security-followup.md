# Security follow-up

Scope approved by user: close audited session/invitation flaws, add TecDoc spend caps, improve mobile product cards and truthful order labels.

1. Regression tests: Redis unavailable revocation must not authenticate, logout failure must be explicit; concurrent use of one invitation grants at most one role.
2. Fail closed on session verification infrastructure failures with 503, preserve user-visible retry path on failed logout; handle this across all session callers.
3. Atomically consume Telegram invitations before assigning a role, check storage errors and test concurrent use.
4. Atomically reserve TecDoc upstream-call budgets shared across containers (daily/monthly), count only actual upstream requests after cache/dedup, deny upstream requests if budget storage is unavailable. Document configurable caps.
5. Make product image stages compact on mobile, distinguish battery titles by capacity, use received/pending confirmation labels.
6. Tests/typecheck/build, independent code review, mobile browser verification, push and deploy to existing Vercel project; verify without real orders/messages.

Validation: 78 tests passed; strict typecheck and production build passed. Actual Lua executed against isolated Redis emulator: concurrent daily/monthly reservations stayed within caps, GETDEL returned one invitation once. Browser QA confirmed failed logout preserves the account, retry succeeds, and the 390px catalog has no horizontal overflow. Independent review found missing-config profile fallback; changed it to 503 and reran the full checks.
