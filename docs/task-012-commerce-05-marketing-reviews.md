# Commerce-05 · Marketing, verified reviews and storefront configuration

**Isolated acceptance PASS · SSLCOMMERZ sandbox PENDING · Production HOLD**

Scope follows the recovered checkout addendum, the resume checklist and the owner's three decisions on precedence, verified purchases and storefront controls. No separate original marketing brief was present in the available conversation. Acceptance covers that explicit scope. No push, protected deployment or Media-01 work.

## Owner review

Open the [populated shop](https://127.0.0.1:3022/shop) or the [current direct checkout](https://127.0.0.1:3022/checkout?buy=3ec1a3f7-911a-4298-9165-304bc67de433&qty=1). After a restart use [Oxford Full Shirts](https://127.0.0.1:3022/products/full-shirts-oxford), L, Buy Now. Choose Outside Dhaka and apply **CHECK10**. BDT 2,700 less 270 plus 150 gives 2,580. Remove the coupon to restore 2,850. With no coupon Inside Dhaka gives 2,800.

This temporary HTTPS preview binds to loopback with a local certificate. Use only disposable contact data. The [fixture mailbox](https://127.0.0.1:3022/demo-inbox) and payment simulator are local test tools. No merchant credentials, public callbacks, real charges or external mail. The preview uses the existing labeled demo catalogue and a preview-only campaign. There are no seeded customer endorsements. The browser evidence below records a separately isolated, explicitly synthetic review. The older checkout preview was left alone.

[Local gallery at all five widths](file:///D:/commerce05m/gallery.html) · [Screenshot checksums](file:///D:/commerce05m/evidence.json)

| Screen | Mobile | Desktop |
| --- | --- | --- |
| Offer management | [375](file:///D:/commerce05m/marketing-375.png) | [1440](file:///D:/commerce05m/marketing-1440.png) |
| Checkout discount | [375](file:///D:/commerce05m/discount-375.png) | [1440](file:///D:/commerce05m/discount-1440.png) |
| Review moderation | [375](file:///D:/commerce05m/moderation-375.png) | [1440](file:///D:/commerce05m/moderation-1440.png) |
| Approved review on product | [375](file:///D:/commerce05m/product-reviews-375.png) | [1440](file:///D:/commerce05m/product-reviews-1440.png) |

## Local checkpoints

Starting at `3bc7d3fe191279a29a7172f8fac91e1a8c9c860e`, verified the two approved manifests against retained sources and evidence, including 76 Commerce-04 and 30 checkout captures. Matched the pre-refinement versions of the seven shared paths against the retained Commerce-04 site and checkout baseline hashes. Exact blob staging, staged whitespace and redacted secret checks allowed separate local commits. The approved reports retain the per-commit manifests.

| Local commit | Paths | Report |
| --- | ---: | --- |
| `a9f0797cc169e67455b7285875188f9ee8199f7f` | 31 | [Commerce-04](task-012-commerce-04-fulfillment-tracking.md) |
| `f1ba56e3173d339b9f88053255887f143e5df51a` | 11 | [Checkout refinement](task-012-commerce-05-checkout-refinement.md) |

The overlap comprises `prisma/schema.prisma`, `scripts/verify-business-rules.ts`, `src/app/(shop)/bag-client.tsx`, `src/app/admin/shipping-fields.tsx`, `src/app/api/checkout/route.ts`, `src/lib/admin-business.ts` and `src/lib/checkout-quote.ts`. There were 35 distinct paths. The remaining Commerce-05 changes below are uncommitted.

## Pricing contract and accounting

- Both the global promotions switch and individual redemption permission default off. Existing administrative offers remain preview-only. The offer must also be active and inside its server UTC interval, inclusive at start and exclusive at end. Prices and quantities come from the public, eligible, in-stock selection checked again during checkout.
- An empty target covers the store. A category includes its children in the existing two-level hierarchy. A product target covers its variants. Only matching merchandise counts toward the optional minimum and earns savings. No shipping discount is applied as merchandise.
- Fixed amounts are poisha capped at the eligible gross. Percentage values are basis points with integer division rounded down once on the eligible gross. Cumulative pro rata allocation by variant ID distributes residual poisha deterministically. Ineligible lines get zero. Each saved line's net plus its share equals gross.
- The largest single merchandise discount wins. No stacking. Without a code, only automatic campaigns compete. Codes are trimmed, uppercased and validated. An eligible coupon wins a tie with an automatic deal. A worse, exhausted, inactive, out-of-scope or unknown code is rejected. Equal automatic savings use stable offer ID order. The customer must apply or clear a draft code. The coupon belongs to the current selection and is not saved to local storage.
- Free shipping uses merchandise after the winning discount. Strictly above BDT 5,000 remains the default. The owner can change both district labels and rates, enablement, comparison and threshold. The customer declares Dhaka district. No city inference or free-shipping exception for online payments.
- Checkout compares a revision that includes the selected terms, then rechecks them using authoritative data in a serializable order transaction. Prices, discounts, fees and totals supplied as extra client fields are rejected. The immutable policy snapshot includes offer ID, revision, name, scope, type, value, coded flag, interval, minimum, eligible gross, caps and savings. Order and line amounts retain the original calculation. No raw coupon code is copied into the audit summary.
- Each order has at most one use. A conditional campaign counter update serializes admission across different inventory rows. Held and consumed orders count against the global cap. The optional account cap uses verified account ownership and disallows guests. Blank means guests may participate under the global limit. Caps follow the campaign ID across edits. For a separate allowance create a new offer.

| Event | Accounting |
| --- | --- |
| Accepted COD | Consume atomically with order, line shares and stock movement. Collection does not consume again. |
| Online initiation | Hold quota with the inventory reservation. Pending or unverifiable notifications retain the hold until authoritative resolution or expiry. |
| Paid within the reservation | Convert held to consumed without incrementing again. |
| Failed, cancelled, expired or unfulfillable reconciliation | Release once with the order status change. Late validation after expiry stays in reconciliation and cannot reclaim a released use. |
| Authorized order cancellation | Release a consumed use once. Duplicate actions and checkout retries retain their existing idempotency. |
| Return or exchange after fulfillment | Retain the original usage and price evidence. No automatic reissue or refund recalculation. |

## Review workflow

Customers use their private order details. A current verified session must own both the order and its linked customer, or a signed guest proof must cover that exact guest order. Existing guest access lasts seven days or until replaced by the next guest checkout. A reference or contact match alone grants no access.

Submission checks origin, throttles attempts, locks the order and validates the selected line. The insert guard requires delivery, paid status, no cancellation and no completed return of that variant. One immutable 1–5 rating and single paragraph up to 1,000 characters per order line. A completed exchange keeps its distinct exchange outcome. A pending return request alone does not mark an item returned.

New reviews are pending. Owner and Marketing Manager can approve, hide or reject under Marketing → Moderate product reviews. The server checks current permission, review version and state change, then appends actor, review ID, before/after state and version atomically. Review text is excluded from the audit. Only the settings manager can allow public display. The public product query rechecks settlement, delivery and returns and selects only rating and escaped text for up to 20 latest qualifying approvals. Moderators should reject personal details before publication. No customer identifiers are projected.

## Dynamic configuration coverage

| Area | Editable surface | Limits |
| --- | --- | --- |
| Promotions | Business settings master switch, Marketing offers editor, schedule, activation, eligibility, usage caps and counts | Best single discount, rounding, target integrity and accounting enforced in code and PostgreSQL |
| Reviews | Business settings public visibility, Marketing decision queues | Submission remains available to eligible purchasers while public visibility is off. Proof, ownership and publication checks are fixed. |
| Brand and announcements | Business settings announcement, story title/body fallback, footer tagline | Existing published CMS story takes precedence. Blank copy restores the existing fallback. |
| Service and contacts | Size and fit, ordering guidance, independent footer contact, Facebook and Instagram profile links | Footer contact falls back to document service contact. HTTPS profile paths on the allowed hosts only. |
| Catalogue and campaigns | Existing catalogue hierarchy, product management and CMS hero, banner, story and size guides | Publication and media guards unchanged. No new media types. |
| Shipping and documents | Existing editable labels, fees, free shipping, exchange window, wordmark, service contact, footer and courier settings | Immutable order snapshots, default BDT 100 and 150. |
| Payments and privacy | Existing COD and online availability, message, reservation interval, consent version and visibility | Provider configuration, authentication, authorization and throttling remain protected. Visibility alone grants no marketing consent. |

## Database and preservation

Migration 22, `20261226000000_marketing_reviews`, adds storefront settings, offer scope and limits, usage and review tables, foreign keys, indexes, checks and retention/transition triggers. It extends the audit action allowlist and removes the old hard prohibition on enabling public reviews. No existing offer is opted in and no order, review or development record was backfilled. SQL SHA-256 `8aa474c69592134a5fc5c388c79f0bc7006a4d928777ebd56f69369c6696b520`.

Fresh disposable PostgreSQL 18.6 replays matched 22 migration checksums with Prisma diff exit 0. Applications ran under a restricted local role. A future authorized rollout needs the schema before application traffic, a reviewed lock window, grants for reading and inserting usage and reviews, updating usage state, review decisions and campaign counters, plus continued audit insert access. Avoid mixed-version order writers. In a rollback disable new redemptions and publication, keep reconciliation active and retain histories. Rehearse backup restore and forward repair before rollout.

Protected development was read in read-only transactions. All 31 table fingerprints matched in aggregate, `399b4206f5451fb0e628974e4901588773e61f9fd8d6fd14e00fa3481ea8fcbf`. All 13 applied checksums matched and 21 historical repository migrations matched HEAD byte for byte. No protected deployment. The eight unrelated files retain their original SHA-256 values, comprising `next-env.d.ts`, five G1 reports and the two task-010-f/f1 reports. Index empty, main five commits ahead of the local tracking ref. No GitHub operation.

## Verification

Local evidence lives in `D:/commerce05m` outside Git. Both verification databases were removed after identity checks. The populated loopback preview and evidence are intentionally retained. Build sources matched all 25 work paths byte for byte excluding this report.

| Check | Observed evidence |
| --- | --- |
| Campaigns and checkout | `finalflow.log` covers settings save and fee restoration, percentage creation, storewide/parent/product calculation, capped fixed amounts, invalid, worse, tied, future, expired, disabled, minimum and member-only codes, stale terms, replay, line allocation and snapshot retention. Net BDT 4,999.99 and 5,000 incurred fees, 5,000.01 qualified. Last-use competitors on separate products returned 200 and 409. Replayed COD cancellation released once. |
| Automated application | `more.log` confirms automatic redemption, forged amount denial, forced failure after admission, zero leaked usage, retry, two-line allocation and promotion disablement. `moreControls.log` verifies long copy, Marketing Manager target search, creation and retained selection after edit. |
| Provider fixture only | `recheck.log` and `online3.log` cover duplicate submissions and notifications, amount/currency/merchant mismatch, gateway outage, holds, failure, cancellation, expiry worker, late verification and successful conversion. A BDT 3,250 item less 200 plus 150 reached the simulator as 3,200.00. |
| Purchases and moderation | `finalflow.log` verifies unpaid denial, guest proof, anonymous denial, duplicate prevention, approval while hidden, global visibility, hide and reapprove with three audit events, and post-return suppression. `members.log` records account-cap race 200/409, foreign line denial and successful member review. `roles.log` verifies Product Manager denial, Marketing Manager rejection and settings isolation. |
| Existing safeguards | `accountcheck.log` covers registration, verification, profile, saved addresses, independent Buy Now, account ownership, signed-in autofill, reset and throttling. `codagain.log` covers concurrent inventory, origin, invalid and manipulated input, guest checkout, dynamic fees, free toggle, both comparisons, replay, rollback and unpublished items. |
| Responsive regression | Chromium at 375, 768, 1024, 1440 and 1920 CSS pixels. Marketing, moderation, discount, product reviews and extended announcement widths matched the viewport. `finalSwitch.log` confirms four repeated COD/online cycles at each width, retained field nodes, geometry, values, validation, district, bag and Buy Now selection. Zero change in the payment legend position at each width. All four native autofill indicators true. `previewcheck.log` confirms the running demo. |
| Engineering | Frozen install, Prisma validate and generate, production build outside the working tree, no-emit TypeScript and ESLint with zero warnings passed. Ten business-rule groups and `pnpm exec tsx scripts/verify-marketing.ts` passed including 90 allocation cases. Full and production pnpm audits reported no advisories in their responses, with metadata totals 705 and 293. Redacted Gitleaks scan of all changed paths, tracked and staged whitespace checks and separate new-file whitespace checks passed. |

**Investigated during verification.** The first type check caught an outdated name after separating the footer and document contacts. Corrected and rebuilt. The first payment fixture reused the preceding test client's coupon quota and received 429. An independent test client was used without changing limits. A failed payment sent as a successful validation correctly stayed pending. Transaction lookup then proved failure and released the hold. The first role page assertion checked a streamed redirect too early. Waiting for the actual destination confirmed denial and the protected content was absent. The successful checks above include the corrected harness observations.

**Limitations.** These are isolated fixtures and Chromium viewport checks. Admin sessions use prepared disposable MFA-backed principals. There was no physical device run, real provider validation, public mail delivery, traffic-scale benchmark or production rollout. The direct preview link depends on temporary inventory IDs. Usage rows serialize writes for a popular campaign. Monitor contention before launch. The public review list is bounded, and guest proof expiry can prevent a later review. There is no new guest recovery channel. The owner should review operational moderation and any future return-credit policy. Audit and secret scans cover their configured sources and inputs only.

## Exact uncommitted manifest · 26 paths

- `docs/task-012-commerce-05-marketing-reviews.md`
- `prisma/migrations/20261226000000_marketing_reviews/migration.sql`
- `prisma/schema.prisma`
- `scripts/verify-marketing.ts`
- `src/app/(shop)/account/orders/details/page.tsx`
- `src/app/(shop)/account/orders/details/review-form.tsx`
- `src/app/(shop)/bag-client.tsx`
- `src/app/(shop)/bag.module.css`
- `src/app/(shop)/products/[slug]/page.tsx`
- `src/app/admin/business-form.tsx`
- `src/app/admin/business-view.tsx`
- `src/app/admin/catalogue-picker.tsx`
- `src/app/admin/marketing/reviews/decision.tsx`
- `src/app/admin/marketing/reviews/page.tsx`
- `src/app/api/bag/route.ts`
- `src/app/api/checkout/route.ts`
- `src/app/page.tsx`
- `src/app/review-actions.ts`
- `src/app/shop.module.css`
- `src/app/storefront.tsx`
- `src/lib/admin-business.ts`
- `src/lib/checkout-quote.ts`
- `src/lib/offer-pricing.ts`
- `src/lib/order-access.ts`
- `src/lib/storefront-copy.ts`
- `src/lib/storefront-settings.ts`
