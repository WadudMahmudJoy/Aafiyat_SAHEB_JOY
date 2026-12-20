# Commerce-03 · Hosted payments and stock holds

**Isolated provider acceptance PASS. Real sandbox PENDING. Production HOLD.**

No merchant credentials were supplied or fabricated. No requests were made to a payment processing environment. No public callback tunnel, external order, real funds, protected database migration or deployment was involved.

## Checkpoint and review

Commerce-02 was committed locally as `26abe4d471602ce5eb5a1058188bc08fc57e3306` on `afa0d83e21419d3c84c283a55408448c381a4b42`. Verified the report allowlist of 23 files, retained passing integration logs, 26 screenshots, audit metadata, built application and Prisma bytes, preserved files, migration history and staged whitespace. No push. Commerce-03 remains uncommitted. The two local commits are ahead of `origin/main` at `dea5ae9eda0dbd3fa384722259783783140b38fd`.

[Populated shop](https://127.0.0.1:3018/products) · [Demo Panjabi](https://127.0.0.1:3018/products/panjabi-embroidered) · [Checkout](https://127.0.0.1:3018/checkout) · [Register](https://127.0.0.1:3018/account/register) · [Local test inbox](https://127.0.0.1:3018/demo-inbox)

Use a synthetic name, Bangladesh mobile, full address and an email such as `review@example.invalid`. Choose size M, Add to Bag or Buy Now, confirm the delivery district if prompted and select online payment. Enter the city and four-digit postcode. The local simulator offers VALID, FAILED and CANCELLED outcomes. COD remains usable without an email. Never enter real payment or contact information. The inbox is shared locally and only shows example.invalid messages. The loopback certificate is temporary and self-signed. No system trust settings changed.

[28 screenshots](file:///D:/commerce03/payments.html) · [Mobile checkout](file:///D:/commerce03/online-checkout-375.png) · [Simulator](file:///D:/commerce03/simulator-1440.png) · [Resume](file:///D:/commerce03/resume-1440.png) · [Verified fixture](file:///D:/commerce03/verified-375.png) · [Registered order](file:///D:/commerce03/member-order-1440.png) · [Settings](file:///D:/commerce03/admin-saved.png) · [Staff verification](file:///D:/commerce03/admin-order.png) · [Reconciliation](file:///D:/commerce03/admin-review.png)

Test databases and certificates were removed. The fresh preview has a separate temporary PostgreSQL 18.6 instance, local media, mail and simulator. Only its disposable settings enable the fixture. The preview schedules the worker every minute. Creating `D:\commerce03\stop-demo.flag` while the launcher is running requests teardown. Its launcher checks container identity before removal. No demo inventory, provider simulator server, credentials or screenshots are included in the application manifest.

## Provider contract and activation

The [requested developer v4 URL](https://developer.sslcommerz.com/doc/v4/) returned HTTP 403 from this environment. Used indexed official [sandbox documentation](https://sandbox.sslcommerz.com/docs), [IPN reference](https://sandbox.sslcommerz.com/doc/v4/ipn.html), [order validation](https://sandbox.sslcommerz.com/doc/v4/order-validation.html) and [transaction query](https://sandbox.sslcommerz.com/doc/v4/order-query.html). Direct sandbox interoperability is still unproven.

- Use a separately authorized isolated HTTPS environment. Obtain a sandbox store ID and password through the provider. Do not expose the developer database or forward callbacks to it. No external endpoint was authorized in this task.
- Set server-side `DATABASE_URL`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET` and `AUTH_RATE_PROXY_TOKEN` under the existing private application and trusted proxy controls. Use a stable high-entropy application secret shared with the worker. Rotation needs a plan for outstanding receipt fingerprints and encrypted hosted URLs.
- Set `SSLCOMMERZ_MODE` to `sandbox`, `SSLCOMMERZ_STORE_ID` and `SSLCOMMERZ_STORE_PASSWORD` from sandbox secret storage, and `SSLCOMMERZ_CALLBACK_ORIGIN` to the exact reviewed HTTPS origin matching `BETTER_AUTH_URL`. Keep `SSLCOMMERZ_FIXTURE_URL` absent. Never send credentials to clients, analytics, logs or admin settings. Disable URL and body logging at proxies and APM, particularly around the provider's GET validation contract.
- Allow HTTPS to `sandbox.sslcommerz.com`. The server sends form POST to `/gwprocess/v4/api.php`. Receipt and shipping requirements make email, city and postcode conditional on online selection. The integration uses Bangladesh, BDT, courier delivery, the merchandise names and quantities, the actual customer address and a 30-character random transaction ID. It enforces the documented BDT 10–500,000 range. Verify field length, physical goods profile, response formats and hosted destination against an actual test store.
- Set the merchant IPN endpoint to the authorized origin plus `/api/payments/ipn`. The initiation request supplies this URL and `/api/payments/success`, `/api/payments/fail` and `/api/payments/cancel`. These accept bounded form POSTs. Test real redirects, IPN retries, session duration and any additional host or field requirements before release. The redirect allowlist currently requires the exact provider origin and gateway path.
- Run `node --conditions=react-server --import tsx scripts/reconcile-payments.ts` each minute in a server environment with the same configuration, generated client and tsx installed. Monitor worker failures, oldest outstanding hold, queue depth, validation errors and reconciliation cases. Verify grants, backup recovery and scheduler capacity before enabling online checkout in Business Settings.
- Fixture mode uses `SSLCOMMERZ_FIXTURE_URL` on HTTPS loopback only. It requires a loopback application and a loopback disposable Commerce-03 database name and port. No merchant secret is used. Missing mode, incomplete credentials and live mode fail closed. Keep the online setting off outside the isolated fixture until authorized.
- **Production cannot be activated by environment variables in this build.** After verified sandbox acceptance and explicit approval, obtain a separate production store, implement a reviewed live-mode allowlist for the provider's securepay origin, separate keys and environment binding, remove test labels for that mode, provision authorized callback routes and verify TLS, logging, limits, accounting, dispute and refund controls. Repeat the validation and recovery tests before enabling any real transactions. Never reuse sandbox credentials.

## State, stock and trust boundaries

Business Settings retains independent COD and online switches, adds a 180-character availability message and a 15–60 minute stock hold with a 30-minute default. These are local inventory policy limits, not a claim about provider session expiry. Settings use the existing Owner permission, MFA, trusted origin, strict form validation, version conflict detection, atomic before/after audit, save confirmation and revalidation. The server enforces availability again at purchase. Disabling online checkout stops new sessions and resume links. Continue processing existing notifications and running reconciliation.

The guest and registered paths share the same serializable checkout. The server rechecks customer identity, publication, inventory, quantities, exact current BDT prices, configuration revision, discounts and delivery. COD still accepts an unpaid order immediately and deducts on-hand. The default Dhaka district charge is BDT 100 inside and 148 outside. Shipping is free strictly above BDT 5,000 after applicable discounts. Offers remain preview-only.

Online checkout creates a pending unaccepted order, immutable item, policy, currency and amount snapshots, one linked payment, a merchant-context digest and reserve movements. Reserved rises while on-hand stays unchanged. All commit before any gateway request. Only the original creator initiates. Same-key retries recover the order without starting another session. Lost initiation responses remain uncertain and rely on query and expiry. A hosted URL is encrypted at rest and checked again on resume. Only the same high-entropy checkout key can retrieve the receipt or hosted destination. Registered online recovery also requires the matching customer session. No card, CVV or banking PIN form is hosted here.

Browser and IPN data only trigger checks. No callback status or amount authorizes capture. The server queries `/validator/api/merchantTransIDvalidationAPI.php` for missing validation IDs and checks payments through `/validator/api/validationserverAPI.php` with the configured merchant. It verifies the exact reference, validation ID, provider success, BDT and both amount fields, store ID where returned, merchant binding and risk. Unknown responses leave the hold pending until confirmation or expiry. The handler discards raw provider responses. Original notification payloads are not retained.

| State or event | Inventory, order and recovery |
|---|---|
| Pending | No acceptance or new-order badge. Same-tab resume or Check payment. Bag remains intact. Provider I/O has a seven-second deadline outside locks. |
| Valid or previously validated, low risk, active hold | Lock the payment, consume reserved and on-hand once in variant order, record verified amount/time and accept atomically. Only a verified receipt clears matching bag lines. Buy Now preserves the bag. |
| Definitive failure, cancellation or expiry | Release the reservation once without reducing on-hand. The customer can return to the bag. A new order requires a fresh checkout. |
| Mismatch, risky validation or valid payment after release | Record reconciliation, leave unaccepted and release any remaining hold. Late evidence never deducts again. Staff must compare the provider statement, stock and evidence before arranging a refund or a separately authorized remedy. |
| Replays and races | Row locks, immutable terminal states, unique transaction and validation digests, unique movement types and a single capture-or-release index prevent duplicate outcomes. A pending IPN receives a retryable response. |
| Worker | Up to 100 due payments per run, four concurrently. Recheck pending attempts every minute and released attempts hourly for seven days. Subsequent IPNs can still identify late payment. Manual review is required beyond the polling window. |

Migration 19 `20261223000000_online_payments` adds settings, payment and event tables, lifecycle checks and indexes. It updates order snapshot protection only for the database-derived payment transition while keeping commercial fields immutable. Append-only events document state and reason changes. Existing staff order permission gates the reference, expected and verified amounts, timing, reconciliation reason and history. No manual paid action exists. Restrict database grants to the necessary order and ledger writes, payment insert/update, payment event insert and order payment status/acceptance updates for triggers. Keep privileged SQL access separate. Plan a maintenance window for index replacement and check validation. If rollout fails, disable initiation, retain workers and callbacks for existing holds, preserve ledger evidence and reconcile before any forward repair. Older application versions cannot manage these holds safely.

## Fresh evidence

- Disposable empty PostgreSQL 18.6, non-owner application role, 19 applied checksums and Prisma diff exit 0. Separate upgrade replay retained custom settings. No external merchant transaction.
- Local HTTPS fixture exercised initiation, transaction query, validation, returns and IPNs. Simultaneous identical checkout returned one order. Four concurrent positive notifications produced one capture. An unverified success return stayed pending. Unknown ID, mismatched reference, invalid proof and foreign merchant context could not confirm. Bad amount, currency and risk produced review cases. Stale cancellation did not reverse payment.
- Failure and cancellation released exactly once under duplicate callbacks. Two different purchases for the final unit returned 200 and 409. Cancellation preserved the pre-existing reservation. A test-only insert clock shortened one disposable hold to one second. The worker expired it during unavailable provider access. Late VALIDATED evidence went to reconciliation with no second stock change. Paid record update and event deletion were rejected.
- Disabled option, missing online fields, missing credentials, unknown fixture configuration, live mode and unsafe redirect rejection passed. Owner settings, audit, live preview, stale update and role isolation passed. Staff detail and badge checks passed for accepted orders. The initial staff test script had an incorrectly quoted SQL literal. Corrected the harness and ran the complete suite. Staff sessions were synthetic verified-factor fixtures.
- Guest checkout and registered Buy Now used the simulator. Registration, email verification, password reset, rotation, revocation, address edits, account isolation and authenticated order history passed. Independent Buy Now retained unrelated bag contents. Guest payment resume passed. Failure and cancellation kept the bag. COD without email, duplicate requests, lost response, stock contention, rollback, shipping boundaries and immutable order checks passed.
- Chromium widths 375, 768, 1024, 1440 and 1920 passed checkout and confirmation without page overflow. Registered checkout and order detail screenshots cover the same widths. Failure and cancellation browser checks used 1440 and 375 respectively. No physical-device test.
- Frozen install, Prisma validate/generate, TypeScript and production build passed. The first lint pass flagged internal navigation via location assignment. Switched to the Next router and repeated build and lint successfully. Full and production pnpm scans reported no known advisories. Redacted Gitleaks and Git whitespace scans passed. This evidence is limited to the available checks.
- Read-only development aggregate `399b4206f5451fb0e628974e4901588773e61f9fd8d6fd14e00fa3481ea8fcbf` matched across 31 tables and 13 applied migrations. All 18 committed migration files matched Git. Preserved `next-env.d.ts`, both earlier F reports and all five G1 reports by hash. No unrelated files staged.
- Local evidence in `D:\commerce03` includes `payments.log`, `race.log`, `staff-test.log`, `guest.log`, `negative.log`, `account.log`, `cod.log`, test scripts, build, audit and preservation results. The worker timeout test used a synchronous child that prevented the local fixture from responding during its run. Successful provider queries were separately tested through callbacks. No real network behavior is inferred.

## Exact Commerce-03 manifest

```text
docs/task-012-commerce-03-sslcommerz-payments.md
prisma/migrations/20261223000000_online_payments/migration.sql
prisma/schema.prisma
scripts/reconcile-payments.ts
scripts/verify-g3-schema.ts
src/app/(shop)/bag-client.tsx
src/app/admin/business-view.tsx
src/app/admin/orders/order-view.tsx
src/app/admin/shipping-fields.tsx
src/app/api/checkout/route.ts
src/app/api/payments/[event]/route.ts
src/app/storefront.tsx
src/lib/admin-business.ts
src/lib/admin-inventory-read.ts
src/lib/admin-orders.ts
src/lib/checkout-quote.ts
src/lib/order-validation.ts
src/lib/payments.ts
src/lib/sslcommerz.ts
```

## Remaining limits

The checkout key lives in tab session storage. Losing it prevents automatic guest resume. Separate fresh keys are separate purchases. Never retry an uncertain charge blindly. Staff must investigate any disputed or unmatched provider entry. A provider-accepted initiation interrupted before URL persistence cannot be reopened automatically. A scheduler outage delays physical release. Real provider availability, expiry alignment, webhook delivery, receipt field compatibility, production monitoring and restore rehearsal remain unverified. Refund issuance, payment adjustments, fulfillment, courier and return management are deferred. No Commerce-04 work was started.
