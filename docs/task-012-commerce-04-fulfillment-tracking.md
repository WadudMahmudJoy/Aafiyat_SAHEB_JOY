# Task 012 Commerce-04 · Fulfillment and tracking

Commerce-03 checkpoint passed for isolated payments only. Reviewed the 19-path report, retained payment, account, concurrency, COD, staff, build, audit and preservation evidence and 28 screenshots. The application and schema matched the tested copy. Staged whitespace passed. Local commit `3bc7d3fe191279a29a7172f8fac91e1a8c9c860e` has parent `26abe4d471602ce5eb5a1058188bc08fc57e3306`. No push. Commerce-04 remains uncommitted. The gateway simulator uses loopback fixtures exclusively. **SSLCOMMERZ sandbox PENDING · Production HOLD.**

## Operational rules

The existing order remains the commercial snapshot. Placed corresponds to `unfulfilled`. The acceptance timestamp is set at COD creation or authoritative online capture. Staff acknowledgement remains independent of confirmation. Only accepted checkout-backed orders advance. Legacy records without checkout provenance remain readable and can receive notes. An unverified online attempt stays outside dispatch. Its provider failure, cancellation or expiry releases the reservation under the previous payment protocol. Staff cannot turn a pending hold into a cancellation with an unverified gateway outcome.

| From | Action and prerequisite | Result and ledger |
|---|---|---|
| Placed | Confirm accepted order | Confirmed |
| Confirmed | Start processing | Processing |
| Processing | Mark packed | Packed |
| Packed | Record actual dispatch with courier and consignment | Shipped with event time and optional link |
| Shipped | Confirm actual delivery | Delivered with recorded timestamp |
| Any prior to dispatch | Cancel accepted order | Cancelled, restore each sale or capture once. Paid orders open refund review |
| Delivered COD unpaid | Confirm exact collected BDT with evidence | Paid, no stock movement |
| Delivered and paid | Log a return or eligible exchange for one original line | Await decision. Stock unchanged |
| Requested | Approve for inspection or decline | Await inspection or close line. Stock unchanged |
| Approved | Record physical receipt and condition | Sellable adds original quantity once. Quarantined adds zero. Exchange first issues equal quantity of the original SKU from available stock |
| Any | Internal note | No public event or state change |

A request covers the whole line, once. Staff log customer requests received through support. A partial resolution leaves the order delivered with explicit line outcomes. When all lines resolve, all replacements yield exchanged. Any return yields returned. Returned lines and paid cancellations flag refund requests in append-only evidence. Payment is still historically paid. There is no refund execution, settlement claim or finance closure control. Gateway reconciliation remains separate. Replacements record issue from inventory, with no invented second delivery. A rejected request stays closed.

`POST /api/fulfillment` validates same origin, bounded JSON, UUIDs, reason, action and action-specific inputs. Existing MFA/session membership and `orders:manage` authorization are required. A row lock serializes operations. Exact same-actor, same-body UUID retries replay, stale revisions conflict. Order-scoped event sequence, actor, reason, states, timestamp, item, amount, courier and decision evidence commit with the stock ledger and status projection. Notes and reasons stay private. The original order acknowledgement and payment histories remain intact. Ordered variant writes preserve reserves and the monotonic balance timestamp. Unique movement types, matching original debits, movement fingerprints, database transition guards and append-only event triggers protect history. Unavailable or inactive replacement stock blocks completion. Refresh the timeline on an uncertain response.

## Roles and access

- Owner and Order Manager can read and manage orders, including COD collection, condition decisions, documents and refunds awaiting review. Only Owner can change business settings. Product and Marketing Managers have no order permission.
- Session-backed customers must match both owning account and customer. The guest capability uses a domain-separated HMAC, expires after seven days and covers the latest guest order in the same browser. A Secure, HttpOnly, SameSite=Lax host cookie is issued on committed checkout or successful proof of its random checkout key. The reference and phone never grant access. A signed-in account cannot claim a guest record. No public recovery by contact lookup.
- `/account/tracking` links to recent orders. `/account/orders/details` shows the original lines, verified milestones and recorded courier details. `/documents` authorizes independently, including staff with `orders:read`. Use browser Print / Save as PDF. Unpaid confirmations, payment receipts and cancellation or return records retain original totals. No card details or internal notes. Old snapshots without branding use the Aafiyat SAHEB wordmark and omit missing fields.

## Dynamic controls

| Area | Source and lifetime |
|---|---|
| Delivery and payments | Existing editable district fees, free toggle, threshold and comparison, COD, online availability, message and hold duration. Preserve server-side decisions and historical amounts |
| Exchanges | Default three days, editable 1–30. Request by recorded delivery plus the order's days × 24 hours inclusive. Existing stored days remain. Previously unresolved anchors use recorded delivery for operations |
| Documents | Owner-editable text wordmark, service contact and footer captured at checkout. No remote logo fetch |
| Courier | Owner sets preferred name and optional approved HTTPS path ending in slash. Staff may record another provider without a link. Only an exact provider match produces a snapshotted link with a restricted reference. No network call or estimated arrival |
| Safety | Secret keys, role grants, gateway verification, state machine and ledger checks remain code controlled. Settings retain version locking, strict validation and atomic audit |
| Dashboard | Authorized overview only. New counts accepted, unacknowledged, noncancelled orders. Awaiting counts accepted unfulfilled orders. Current confirmed, processing plus packed, shipped, delivered and cancelled buckets are distinct. Outstanding COD sums uncancelled unpaid orders, including before delivery. Verified gateway count requires paid state and verification time. Review counts distinct orders with a payment discrepancy or refund request. These are operational measures, never net revenue |

## Migration and deployment review

`20261224000000_fulfillment` is the twentieth migration. SHA-256 `737f6b73d7aab4670635295905b04372d18e6253706758130bf47a485eb8aaa0`. A single forward transaction adds the event table with revision uniqueness and actor/order references, document and courier fields, revised state and movement constraints, checkout initialization guard and event projection. The singleton settings version advances once for the delivery anchor. No existing order snapshot, historical event or fee is updated. Rehearse constraint scan and table locks on a staging copy, take a restore point, drain old writers and invalidate old quotes before deployment. Grant the restricted runtime SELECT and INSERT on fulfillment_events and only required status/timestamp column updates on orders alongside previous grants. Deny event edit/delete/truncate. Existing trigger guards still apply. Roll forward after new states have been used. Do not discard events or restore a historical balance over newer movements. Reconcile each order against its ledger and provider before reopening writes after failure.

Disposable PostgreSQL 18.6 on loopback with generated database, runtime role and tmpfs only. All 20 applied checksums matched and Prisma schema diff returned 0. Upgrade replay preserved the custom threshold and low-stock value with version 77 advancing to 78. No deployment to development or production. Read-only repeatable-read checks of protected `aafiyat_dev` matched before and after for 31 tables, including 13 applied migration records. Aggregate `399b4206f5451fb0e628974e4901588773e61f9fd8d6fd14e00fa3481ea8fcbf`. All 19 historical SQL files match HEAD byte for byte. The eight exclusions matched their saved hashes (next-env.d.ts, five original G1 reports, deployment runbook and F1 acceptance report). Index empty.

## Isolated acceptance

**PASS for the scope below.** Local evidence is retained under `D:/commerce04` outside Git. Staff browser tests used synthetic session-bound MFA fixture principals with ordinary server permission checks. The browser tests used Chromium desktop emulation. No live gateway, real email or courier traffic.

| Evidence | Observed result |
|---|---|
| `finaladmin.log` | Duplicate hosted checkout, IPN replay, incorrect currency and amount, risk, foreign merchant, invalid proof, stale cancellation, provider outage, expiry worker and late reconciliation passed. Anonymous and product staff denied. Manager orders, owner settings, badge, version conflict, invalid fees, courier URL rejection and settings audit passed |
| `finalaccounts.log` | Registration, mailbox verification, sign-in, reset/replay, session invalidation, sign-out, throttling, profile and address persistence. Registered simulated Buy Now retained the bag. Own timeline and receipt visible. Other customer could not read order, document address or update foreign addresses |
| `finalflow.log` | Duplicate confirmation and cancellation, stale/invalid transitions, COD dispatch and delivery still unpaid, exact BDT 4,948 collection once, quarantine and replacement, inspected restock once. Forced event failure rolled back the preceding balance and ledger writes. Direct event deletion/payment change failed. Verified prepaid delivery and cancellation retained paid evidence, refund review and rejected manual collection |
| `finalcod.log` | Defaults 100/148, strict threshold, inclusive toggle, disabled free shipping, changed fees, decimals, invalid input, manipulated totals, stale prices, discontinued products, stock races, duplicate and lost-response recovery, multi-line sale, throttling, guest without email, bag and independent Buy Now, guest tracking and unpaid PDF |
| `finalviews.log` | Filtered admin orders, private note, unauthorized document denial and returned record. Independent query matched 23 new, 2 cancelled, 1 delivered, BDT 131,405 outstanding COD, 2 verified gateway payments and 6 review cases at measurement time |
| `finalguest.log` | Actual admin form journey through collection. Guest delivery timeline, link, tampered cookie denial and private receipt. Historical amount, wordmark, service contact, tracking link and four-day test policy survived later edits. No issue against reserved stock. Inspected exchange issued and restored equal quantity |
| `expiry.log` | Disposable event clock placed delivery 49 hours ago under a two-day snapshot. Exchange rejected, staff return decline terminal, actor injection rejected. Different commands on one revision yielded HTTP 200 and 409 |
| Quality | Frozen installation, Prisma validation and generation, TypeScript, ESLint with no warnings, Next production build, 9 business-rule groups, 3 order validation groups and fulfillment rule assertions passed. Full and production pnpm audits reported no advisories in the returned data (705 and 293 dependencies respectively). Gitleaks on changed paths and Git whitespace checks passed. These checks do not establish universal security |

Initial fixture corrections are retained for reproducibility. A settings assertion omitted new columns and cleanup reset the comparison mode before a follow-up. Replayed with a full projection in a fresh database. The browser runner moved from a navigating shop route to a settled product page. The COD-only browser fixture explicitly disabled simulator availability after the negative COD test had enabled it. The dashboard oracle originally counted only one gateway discrepancy and two refund requests. The corrected independent union included four gateway discrepancy fixtures and two refund requests. No production permission or assertion was relaxed.

## Review materials

[Populated local preview](https://127.0.0.1:3019/) · [Shop](https://127.0.0.1:3019/shop) · [Tracking](https://127.0.0.1:3019/account/tracking) · [Local fixture inbox](https://127.0.0.1:3019/demo-inbox) · [Admin orders](https://127.0.0.1:3019/admin/orders).

Use only synthetic information and `@example.invalid` addresses. The local TLS certificate is self-signed. Place a guest COD order and use the confirmation link in the same browser. The separate preview starts with demonstration merchandise and fresh order history. Staff access requires authorized credentials. The preview enables only the existing loopback simulator with test messaging. Two task-owned verification containers were removed. The preview process, its ephemeral database, mail sink, storage and simulator remain for review. The older preview was left alone.

[Local gallery](file:///D:/commerce04/gallery.html) includes 71 PNG captures and five print examples with hashes in `evidence.json`. At 375, 768, 1024, 1440 and 1920 pixels the admin operations, dashboard, guest and account timelines, checkout, guest confirmation and print previews matched viewport width. [Admin order](file:///D:/commerce04/admin-returned-1440.png) · [Dashboard](file:///D:/commerce04/admin-metrics-1440.png) · [Mobile timeline](file:///D:/commerce04/delivered-375.png) · [Desktop timeline](file:///D:/commerce04/delivered-1440.png) · [Customer account](file:///D:/commerce04/tracking-375.png).

Disposable documents include [unpaid confirmation](file:///D:/commerce04/confirmation.pdf), [COD receipt](file:///D:/commerce04/receipt.pdf), [simulated payment receipt](file:///D:/commerce04/member.pdf), [cancellation](file:///D:/commerce04/cancel.pdf) and [return](file:///D:/commerce04/return.pdf).

## Limits requiring review

Owner approval remains necessary for delivery as the start event, handling requests logged after customer contact, return criteria and deadlines, unpaid delivery exceptions, whole-line and same-SKU limits, mixed outcomes, rejected-case reopening, alternate replacements, refund amounts including delivery, segregation of collection and inspection duties and legal invoice requirements. No autonomous return approval, replacement shipment tracking, external courier API, refund execution, customer self-service claims, guest identity linking or lost-device recovery. Document branding is a text wordmark. Printing uses browser PDF support. Review trusted courier domains before configuring them. Guest browser access is a bearer capability on shared devices. Clearing the cookie removes access on that device. Test cross-browser printing, physical devices, larger timelines, aggregate query costs, database grants and operational cutover in staging. Real gateway validation and production authorization remain outstanding.

## Exact Commerce-04 manifest

- `docs/task-012-commerce-04-fulfillment-tracking.md`
- `prisma/migrations/20261224000000_fulfillment/migration.sql`
- `prisma/schema.prisma`
- `scripts/verify-business-rules.ts`
- `scripts/verify-fulfillment-rules.ts`
- `src/app/(shop)/account/account.module.css`
- `src/app/(shop)/account/orders/details/page.tsx`
- `src/app/(shop)/account/tracking/page.tsx`
- `src/app/(shop)/account/tracking/timeline.tsx`
- `src/app/(shop)/bag-client.tsx`
- `src/app/(shop)/products/[slug]/page.tsx`
- `src/app/admin/business-view.tsx`
- `src/app/admin/dashboard-view.tsx`
- `src/app/admin/orders/operation-form.tsx`
- `src/app/admin/orders/operations.tsx`
- `src/app/admin/orders/order-view.tsx`
- `src/app/admin/orders/orders.css`
- `src/app/admin/shipping-fields.tsx`
- `src/app/api/checkout/route.ts`
- `src/app/api/fulfillment/route.ts`
- `src/app/documents/page.tsx`
- `src/app/documents/print.tsx`
- `src/app/documents/record.module.css`
- `src/lib/admin-business.ts`
- `src/lib/admin-dashboard.ts`
- `src/lib/admin-orders.ts`
- `src/lib/business-rules.ts`
- `src/lib/checkout-quote.ts`
- `src/lib/fulfillment-rules.ts`
- `src/lib/order-access.ts`
- `src/lib/order-validation.ts`
