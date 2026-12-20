# Commerce-01 · Shipping and guest COD

**Isolated acceptance PASS. Production readiness HOLD.** Corrected for local checkpoint. No development or production schema changes.

## Publication checkpoint

UI-05A had eight approved paths. Checked the report, retained five-width evidence, source parity with the isolated build, working tree, preserved files and migration history. Committed those eight paths as `dea5ae9eda0dbd3fa384722259783783140b38fd` on top of `5890e142a3e6cb735cfe34c40c70bb2fdcc19bde`. The commit contains the UI-05A report, account CSS, bag component and CSS, catalogue CSS, navigation and shop CSS and delivery classification.

Reviewed seven commits since `3fc5f13f79a8864ba5f6d5e8ea10b776d1d72b49` covering catalogue remediation and UI-01 through UI-05A. Checked ancestry, paths, whitespace, Git integrity, secret matches and nine WebP assets. Gitleaks reported no leaks in the range. Found no disposable inventory, working credentials or scratch artifacts in that range. A normal fast-forward push succeeded. Local main, origin/main and live GitHub main all resolved to `dea5ae9eda0dbd3fa384722259783783140b38fd`. Commerce-01 was excluded.

## Review

[Populated shop](https://127.0.0.1:3017/products) · [Panjabi](https://127.0.0.1:3017/products/panjabi-embroidered) · [Sherwani](https://127.0.0.1:3017/products/sherwani-wedding) · [Bag](https://127.0.0.1:3017/bag) · [Checkout](https://127.0.0.1:3017/checkout)

Use synthetic contact details only. Add a product first or use Buy Now. The loopback review server uses a temporary self-signed TLS certificate. An untrusted-certificate warning is possible. No certificate was added to the system trust store. The preview has ten demonstration products across five families, availability variations and isolated media. Its PostgreSQL storage is temporary. Order entry writes only to this fixture. The previous UI preview remains separate.

[All 14 screenshots](file:///D:/commerce02/review.html) · [Settings](file:///D:/commerce02/admin-settings.png) · [Saved settings](file:///D:/commerce02/admin-saved.png) · [Order list](file:///D:/commerce02/admin-list.png) · [Order details](file:///D:/commerce02/admin-order.png)

| CSS pixels | COD checkout | Committed receipt |
|---|---|---|
| 375 | [Checkout](file:///D:/commerce02/checkout-375.png) | [Confirmation](file:///D:/commerce02/confirmation-375.png) |
| 768 | [Checkout](file:///D:/commerce02/checkout-768.png) | [Confirmation](file:///D:/commerce02/confirmation-768.png) |
| 1024 | [Checkout](file:///D:/commerce02/checkout-1024.png) | [Confirmation](file:///D:/commerce02/confirmation-1024.png) |
| 1440 | [Checkout](file:///D:/commerce02/checkout-1440.png) | [Confirmation](file:///D:/commerce02/confirmation-1440.png) |
| 1920 | [Checkout](file:///D:/commerce02/checkout-1920.png) | [Confirmation](file:///D:/commerce02/confirmation-1920.png) |

Checkpoint replay passed on port 3017 with the corrected defaults. The temporary server was then stopped. Links and launcher instructions describe the review run only. Local artifacts stay outside Git. Screenshots show the test run. Test containers and their temporary certificates were removed. A new fixture with the same build and approved defaults was retained solely for owner review. Do not use the test session fixtures for this preview. The preview has no sign-in credentials distributed. To end the review, create `D:\commerce02\stop-demo.flag` while its launcher is active. It checks its container identity before removal. The preview certificate lasts seven days.

## Configuration coverage

| Area and source | Current authority | Follow-up |
|---|---|---|
| Products, categories and variants · admin catalogue and `catalog.ts` | Dynamic hierarchy, visibility, sorting, names, descriptions, SKU, sizes, colours, prices, media, lifecycle | Editorial category illustrations still use a fixed slug map and fallback |
| Inventory · balances, movement ledger, business settings | Dynamic on-hand, reservations, per-variant and default low-stock levels | Stock release, cancellation and returns need an approved lifecycle |
| Delivery · Business settings | Owner controls fees, enabled flag, threshold and strict or inclusive comparison. Versioned and audited | District definition is owner policy in code. Add a reviewed directory and service-zone editor if coverage changes |
| Marketing · offers | Admin can schedule and preview. Checkout discount is zero under the explicit preview-only decision | Approve redemption, caps, priority, stacking and concurrency before activating |
| Payments and orders | COD switch, online preference, order review, badge and acknowledgment are dynamic. Gateway unavailable | Collection accounting, verified online gateway and fulfillment remain separate |
| CMS · content and homepage projections | Published hero, banners, story, pages and size guides are manageable. Homepage uses visible entries and editorial fallbacks | Expose fallback artwork, campaigns, category art and placement controls |
| Navigation and footer · `storefront.tsx` | Category tree and product results dynamic. Announcement, wordmark, link labels, brand and service copy are code-owned | Add governed content slots and links |
| Consent and exchange | Notice, version and visibility configurable. Three days fixed by database, start event unresolved. Reviews disabled | Decide exchange anchor, eligibility, consent capture and review policy |
| Customers and staff | Restricted customer records, separate guest profiles. Staff access and audit history remain role-controlled | Verified customer linkage and private tracking remain pending |
| Protected technical settings | BDT, exact minor units, authorization grants, MFA, origins, secrets, proxy trust, limits, storage, mail and database connections are deployment or code controls | Keep secrets outside editable CMS and business settings. Review release grants and retention |

## Shipping and transaction contract

- Migration 17 adds missing defaults of BDT 100 inside Dhaka district and BDT 148 outside, free shipping enabled, strictly above BDT 5,000, COD enabled and online preference off. The existing threshold column and singleton survive. No seed or startup overwrites settings. The latest owner decision sets the initial outside rate to BDT 148. Dhaka district includes locations beyond Dhaka city limits. This is a district boundary, not a city service area. Existing configured fees require deliberate admin edits.
- Customer confirms district inline when delivery depends on location. No address substring matching. A free order requires no declaration. A paid order with an ambiguous address and no district cannot commit. The declaration is self-reported and needs operational verification before dispatch.
- Server reads the singleton, active product, visible category ancestry, eligible variant, ready media and available quantity in a single quote. Quotes carry a revision over the policy and selected lines. Exact integer minor units determine payable. No automatic marketing discounts or tax engine. The free-shipping basis is merchandise net of any applicable discounts, currently the full line total. The three-day exchange rule is unchanged.
- Owner edits use the existing permission, origin, MFA, row lock, expected version, before/after audit and layout invalidation. Old complete settings forms preserve new fields. Partial extended forms fail validation. The preview does not write. The online preference cannot authorize SSLCOMMERZ.
- Checkout accepts bounded same-origin JSON. The server validates contact fields, optional email, COD, UUIDs, quantities, duplicates and district. No client monetary fields accepted. Local Bangladesh mobiles and international numbers are normalized, including Bangla digits. Only the order reference and payable are returned with private no-store headers. No contact data in client storage, URLs, rate buckets or ledger descriptions.
- PostgreSQL counters use keyed IP and normalized phone identifiers. Limits are 30 requests per minute per verified address and six fresh attempts per ten minutes per phone. Unverified requests share a conservative bucket. Production needs the existing trusted proxy stripping external identity headers and supplying its validated identity. Store errors prevent creation. Rate controls cannot verify phone ownership or stop all fraudulent orders.
- A serializable transaction locks the selected stock in UUID order and takes shared locks on matching business, category, product and variant rows. It rechecks the quote, creates an unlinked guest customer, accepted unpaid order, immutable price and policy snapshots and one line per variant. It deducts on-hand immediately, preserves reserved, advances the exact microsecond revision and records one linked negative `cod_sale` per line. Existing order events and deferred total checks apply. Any failure rolls back the entire purchase. No reservation on bag edits.
- The browser persists a random request identifier and selection metadata in tab session storage before sending. A unique stored key digest and keyed request fingerprint bind retries. A changed request cannot reuse a committed key. Known serialization rollbacks can retry once. For uncertain results, recovery looks up the original key, including after reload. Confirmation appears only after commit. Matching bag lines clear on receipt, changed lines remain for review and Buy Now leaves the bag untouched. Separate independent keys are distinct purchases. Closing the tab or clearing storage can lose recovery capability.
- A guest phone match never claims an existing identity. Authorized staff review contacts, product variants, charges, payment state and history. The badge counts accepted unacknowledged orders. COD collection is pending. No customer login, delivery event or payment is simulated.

## Database and recovery

`20261221000000_guest_cod` is a single forward transaction with a five-second lock timeout. It preserves legacy prepaid checks and permits accepted unpaid COD, adds unique checkout identity, restricts actor-free sale movements to an order-item foreign key and creates indexed throttling storage. Plan a maintenance window for table locks, validation scans and unique indexes. Apply the reviewed prerequisites in order and confirm runtime privileges including row-lock privileges before admitting traffic.

On deployment failure stop writes and inspect the migration ledger, transaction and live schema. For an application rollback disable COD, pause traffic and retain all order and stock history. Older code assumes prepaid orders and staff-only movements. Prefer a compatible forward fix. Reconcile each order against its lines, linked movements, totals and event before recovery. Never rerun an uncertain purchase with a fresh key. Verify backups and restore procedures before release.

## Verification evidence

- Disposable PostgreSQL 18.6 on random loopback ports, verified empty identity and task label. All 17 migrations replayed, 17 ledger checksums matched and Prisma schema diff returned 0. The app used a non-owner runtime role. Separate upgrade replay retained a custom BDT 3,412.05 threshold, version 77 and low-stock setting 33. The original 16 SQL files matched Git byte for byte.
- BDT 4,999.99 inside produced 5,099.99, 5,000 outside produced 5,148 and 5,000.01 shipped free. Disabling free shipping charged 148 above the boundary. Inclusive mode waived shipping at equality. Changing the threshold to 6,000 and fees to 43.01 and 69.99 gave 5,043.01 and 5,069.99 on 5,000. Prior snapshots retained the original fee.
- Verified invalid email, blank required data, bad phone, negative quantity, missing paid district, injected price or shipping, cross-origin request, stale price, discontinued product, disabled COD, unsupported online method and depleted availability rejection. Both omitted and valid email worked. Phone attempt seven and IP request 31 returned 429.
- One sellable unit with another reserved gave HTTP 200 and 409 under competing purchases. One movement and the reservation remained. Simultaneous identical requests gave two matching 200 receipts and one order, customer, line, movement and recorded event. Changed replay failed. Forced late ledger failure rolled back all counts and stock. A two-variant order reconciled both negative deltas. Database snapshot mutation was rejected.
- Chromium at all five widths verified product to bag, separate Buy Now, no district on free shipping, both paid totals, invalid then blank email, keyboard submission, disabled online payment, persisted bag isolation, confirmed clearing, receipt focus, zero horizontal overflow and no page errors. The desktop run dropped a successful response and recovered the committed order after reload. Emulation only.
- Admin browser checks used synthetic session and verified-factor fixtures against normal server authorization. Anonymous requests redirected to login. Product Manager could see neither settings nor order contacts. Order Manager saw orders and the badge but could not open settings. Owner saved an edited fee and preference, with live inclusive preview and accurate before/after audit. Negative amounts and a stale second tab were rejected. Only one update audit was committed. This did not repeat interactive staff authentication.
- Initial tests exposed a bigint-string assertion mismatch, a forbidden active-to-draft fixture change and a certificate issue in Playwright's separate request helper. Used exact strings, supported discontinuation and browser-side response loss. Corrected browser context creation and waited for streamed admin redirects and badge rendering. An initial losing stock race returned 503. The final version checks for a changed quote and returned 409. Receipt focus and scrolling fixed a mobile sticky header overlap.
- Frozen install, Prisma validate and generation, nine business-rule groups, TypeScript, ESLint and isolated production build passed. Full and production-only pnpm audits reported no known advisories. Gitleaks and whitespace checks cover the Commerce-01 files. Scanner coverage is limited to available rules and registry data. Local evidence includes `checkpoint.log`, build and preservation files under `D:\commerce02`.
- Read-only development comparison matched 31/31 tables and 13 applied migrations. Combined fingerprint `399b4206f5451fb0e628974e4901588773e61f9fd8d6fd14e00fa3481ea8fcbf`. The protected database remains four migrations behind the proposed schema. Preserved `next-env.d.ts`, five G1 reports and both earlier F reports by hash. Nothing staged.

## Exact Commerce-01 manifest

```text
docs/task-012-commerce-01-shipping-cod.md
prisma/migrations/20261221000000_guest_cod/migration.sql
prisma/schema.prisma
scripts/verify-business-rules.ts
scripts/verify-g3-schema.ts
src/app/(shop)/bag-client.tsx
src/app/(shop)/bag.module.css
src/app/(shop)/products/[slug]/page.tsx
src/app/admin/business-view.tsx
src/app/admin/inventory/inventory-view.tsx
src/app/admin/orders/order-view.tsx
src/app/admin/shipping-fields.tsx
src/app/api/bag/route.ts
src/app/api/checkout/route.ts
src/app/storefront.tsx
src/lib/admin-business.ts
src/lib/admin-inventory-read.ts
src/lib/admin-orders.ts
src/lib/auth-rate-limit.ts
src/lib/business-rules.ts
src/lib/checkout-quote.ts
src/lib/delivery-classification.ts
```

## Release decision

HOLD pending owner review, explicit migration authorization, restricted production grants, proxy and anti-abuse verification, restore rehearsal, personal-data retention controls and a safe cancellation, stock compensation and COD collection process. Next proposed task is lifecycle and collection design review. No Commerce-02 work started.
