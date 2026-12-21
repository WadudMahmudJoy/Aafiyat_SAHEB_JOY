# Commerce-05 · Checkout refinement

**Checkout refinement PASS on isolated fixtures. Real SSLCOMMERZ sandbox PENDING. Production HOLD.** This report covers the additional checkout requirement. Local HEAD remains `3bc7d3fe191279a29a7172f8fac91e1a8c9c860e`. Commerce-04 was already uncommitted. Its work is retained, with checkout changes layered on top. No staging, commit, push or deployment.

## Owner review

[Populated preview](https://127.0.0.1:3020/shop) · [BDT 2,700 checkout](https://127.0.0.1:3020/checkout?buy=48a492ae-b81e-45f9-8065-a6f7a1fd263e&qty=1) · [Local comparison gallery](file:///D:/commerce05/gallery.html)

The direct link is specific to this temporary database. After a restart choose [Oxford Full Shirts](https://127.0.0.1:3020/products/full-shirts-oxford), size L, Buy Now. Use synthetic details only. The loopback TLS certificate is self-signed. The [local mailbox](https://127.0.0.1:3020/demo-inbox) accepts fixture identities under `example.invalid`. Only the local hosted simulator is enabled in this preview. Real credentials, gateway calls and live charges are absent.

## What changed

The old payment flag changed the customer email label, required flag and input lengths. City, postcode and gateway instructions were inserted above Payment method. A separate key could remount Customer Details on a change in shipping eligibility or COD availability. The compact section now has exactly four stable controls in the original order. Full name, phone and street address are required. Email stays optional with email validation. Phone and email share the desktop row. A signed-in customer's saved-address picker fills the existing textarea. Changing the address clears the location declaration. Payment changes leave the declaration and customer fields alone.

COD shows the two configured district rates directly under its radio. Shipping is initially pending where a declaration is necessary. Eligible orders show free delivery without a mandatory zone choice. Online payment has its own district selector for chargeable orders, bound to the same selection. The address is never parsed to guess the district. The boundary remains Dhaka district, independent of city limits.

The [SSLCOMMERZ v4 contract](https://developer.sslcommerz.com/doc/v4/) requires a receipt email. The existing hosted path also requires city and postcode for shipping. Those controls are confined to Payment method. A usable contact email supplies the receipt. When blank or longer than the gateway limit, a separate receipt email is needed for online payment only. It is passed to initiation without populating the order contact email. The server rejects conflicting receipt addresses. No provider credentials, new customer storage or payment status overrides were introduced.

## Rates and commercial policy

- Migration 21, `20261225000000_shipping_defaults`, sets the outside default to 15,000 poisha and adds two editable zone labels. The fresh replay historically inserts a singleton before rates exist. The migration initializes this bootstrap row only under the old default shipping fields, revision 2, no editor, no staff, no settings audit and no orders. Existing installations with staff, changes or orders retain their rate, including BDT 148. For such installations review the outside rate explicitly under Business Settings before rollout. No recurring startup or seed update.
- The Owner can change rates, labels, threshold, enablement and comparison through the existing permission, version and audit controls. Labels are bounded and must be distinct. The new initial policy charges BDT 100 or 150 and waives delivery strictly above BDT 5,000 after discounts. Equal remains chargeable unless configured otherwise.
- The order summary shows subtotal, discount, shipping and payable. Server-quoted rates drive immediate updates. Both payment paths recalculate using the locked checkout quote, exact integer poisha, current availability and quote revision. The order snapshots the declaration, labels, fees and actual charge. Client prices, fees, discounts and totals are rejected.
- The existing preview-only marketing policy remains in force. The active checkout discount is zero. The calculation tests feed an actual fixed-offer preview amount into the shipping helper. BDT 5,500 less BDT 500 yields a chargeable 5,000 under the strict rule. Tests cover one poisha to either side and inclusive comparison. No coupon redemption or stacking has been enabled.

## Switching and visual evidence

The measurements below are the change in the Payment method legend's document position in CSS pixels when switching from COD to online. Before captures use the preserved Commerce-04 build and its original shipping rate. All after captures use the new default rates. The [gallery](file:///D:/commerce05/gallery.html) includes signed-in checkout. Local `evidence.json` records 30 screenshot hashes.

| Width | Before shift | After shift | Captures |
|---|---:|---:|---|
| 375 | 255.17 | 0 | [Before COD](file:///D:/commerce05/before-cod-375.png) · [After COD](file:///D:/commerce05/after-cod-375.png) · [Before online](file:///D:/commerce05/before-online-375.png) · [After online](file:///D:/commerce05/after-online-375.png) · [Blank contact email](file:///D:/commerce05/after-optional-375.png) |
| 768 | 255.18 | 0 | [Before COD](file:///D:/commerce05/before-cod-768.png) · [After COD](file:///D:/commerce05/after-cod-768.png) · [Before online](file:///D:/commerce05/before-online-768.png) · [After online](file:///D:/commerce05/after-online-768.png) · [Blank contact email](file:///D:/commerce05/after-optional-768.png) |
| 1024 | 298.35 | 0 | [Before COD](file:///D:/commerce05/before-cod-1024.png) · [After COD](file:///D:/commerce05/after-cod-1024.png) · [Before online](file:///D:/commerce05/before-online-1024.png) · [After online](file:///D:/commerce05/after-online-1024.png) · [Blank contact email](file:///D:/commerce05/after-optional-1024.png) |
| 1440 | 255.17 | 0 | [Before COD](file:///D:/commerce05/before-cod-1440.png) · [After COD](file:///D:/commerce05/after-cod-1440.png) · [Before online](file:///D:/commerce05/before-online-1440.png) · [After online](file:///D:/commerce05/after-online-1440.png) · [Blank contact email](file:///D:/commerce05/after-optional-1440.png) |
| 1920 | 277.56 | 0 | [Before COD](file:///D:/commerce05/before-cod-1920.png) · [After COD](file:///D:/commerce05/after-cod-1920.png) · [Before online](file:///D:/commerce05/before-online-1920.png) · [After online](file:///D:/commerce05/after-online-1920.png) · [Blank contact email](file:///D:/commerce05/after-optional-1920.png) |

At each width the browser ran four round trips, changed the zone through both presentations and compared the original DOM nodes, values, rectangles, required flags, autofill attributes, validation messages, bag and Buy Now query. No customer field moved or remounted. Invalid email feedback persisted and a cleared email passed COD validation. The payment controls preserved entered gateway specifics. No page-level horizontal overflow was observed. The measurements are desktop Chromium viewport tests. Physical phones and other browser engines remain untested.

## Verification

Local scripts, captures and logs are under `D:/commerce05` outside Git.

| Evidence | Observed outcome |
|---|---|
| `baseline.log`, `captures.log`, `native.log` | Reproduced the movement, verified the fixes across all five widths and triggered native Chromium address autofill for all four fields. All values survived two further payment round trips |
| `adminpayment.log`, `adjust.log` | Fresh defaults passed. Owner settings changed rates to 95.25 and 175.70 and changed the outside label. Totals updated to 2,795.25 and 2,875.70. Verified the outside amount online, audit and stale-save handling, then restored 100 and 150. Unauthorized settings access denied |
| `accounts.log` | Authenticated profile and saved address autofill, repeated switching, unrelated bag retention through Buy Now, BDT 3,400 simulated online purchase with BDT 150 delivery, own order tracking and cross-account denial, session reset and throttling passed |
| `receipt.log` | Blank contact email with a separate gateway receipt email produced a fixture-verified BDT 2,800 online order with BDT 100 shipping and a null contact email. Missing receipt blocked initiation |
| `additionalcheck.log` | Hosted totals 5,149.99, 5,150 and 5,000.01 on outside subtotals 4,999.99, 5,000 and 5,000.01 respectively. Incorrect client amounts and conflicting receipt input rejected. A customized upgrade retained rates, threshold, comparison mode, toggle and version |
| `cod.log`, `codfinal.log` | Upgrade retained BDT 148 on a customized installation. District validation, dynamic fees, disabled free shipping, inclusive and strict thresholds, snapshots, stale prices, injected fields, rollback, duplicate recovery, guest checkout without email and five-width independent Buy Now passed. Two contenders for one available unit returned 200 and 409 |
| `adminpayment.log` | Simulated validation, amount and currency mismatch, replay, cancellation, stock release, expiry worker, provider failure and late reconciliation passed |
| Build and source | Frozen installation, Prisma validation and generation, TypeScript, ESLint, production build and 10 business-rule groups passed. Full and production pnpm audits reported no advisories in the returned results. Gitleaks on the change set and Git whitespace checks passed |

Two initial browser selectors also matched a hidden online option. The repeated checks targeted visible radios. One inventory fixture reused a purchased L variant and had no unreserved unit. The rerun verified a separate untouched variant had two units, reserved one and retained all original race assertions. Full-page screenshots were taken from the top to avoid capturing the sticky header over a scrolled form.

## Preservation

PostgreSQL 18.6 replayed 21 migrations in isolated loopback containers. All checksums matched, with Prisma schema diff exit 0. All 20 preceding migration SQL files, including the uncommitted fulfillment migration, are byte-identical to task entry. No protected migration or write. Read-only repeatable-read fingerprints of 31 development tables and all 13 applied migration checksums matched before and after. Aggregate `399b4206f5451fb0e628974e4901588773e61f9fd8d6fd14e00fa3481ea8fcbf`. All eight unrelated paths matched prior hashes. Test containers were removed after verification. The isolated owner preview and its fixtures remain running.

## Exact changes relative to task entry

- `docs/task-012-commerce-05-checkout-refinement.md`
- `prisma/migrations/20261225000000_shipping_defaults/migration.sql`
- `prisma/schema.prisma`
- `scripts/verify-business-rules.ts`
- `src/app/(shop)/bag-client.tsx`
- `src/app/(shop)/bag.module.css`
- `src/app/admin/shipping-fields.tsx`
- `src/app/api/checkout/route.ts`
- `src/lib/admin-business.ts`
- `src/lib/checkout-quote.ts`
- `src/lib/delivery-classification.ts`
