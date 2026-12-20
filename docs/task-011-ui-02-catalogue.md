# Task 011-UI-02 — Catalogue and product details

**Local UI acceptance PASS. Production readiness HOLD.**

## Review

The read-only snapshot runs on http://127.0.0.1:3012/ with the shop at [/products](http://127.0.0.1:3012/products). The [/shop](http://127.0.0.1:3012/shop) alias redirects there. Category routes are `/categories/panjabi`, `/categories/sherwani`, `/categories/t-shirts`, `/categories/half-shirts` and `/categories/full-shirts`. Published detail links use `/products/{slug}`. Try [an unavailable route](http://127.0.0.1:3012/products/unavailable) for the safe missing state. There is no published product slug in the protected database at review time.

Open `D:/ui02-588238f/review.html` for all screenshots. Files use `shop-`, `category-`, `unavailable-`, `test-list-` and `test-detail-` followed by 375, 768, 1024 or 1440 and `.png`. `error-375.png` is the isolated outage check. Only the last two series use disposable catalogue fixtures. Those are QA screenshots with test records, existing test price and balance values and UI-01 editorial images served from a temporary HTTPS object fixture. They are not offers or representations of actual stock. No fixture is included in the storefront or the read-only preview.

The local build is a snapshot under `D:/ui02-588238f/site`. If stopped, it can be restarted from PowerShell using `node D:/ui02-588238f/launch.cjs start`. The script checks the target and read-only connection and binds to loopback. It reads the local database URL at runtime. Do not use this preview launcher for deployment.

## Checkpoint and design

Confirmed the UI-01 report, all 14 paths, matching build sources, four screenshots and retained browser, catalogue and build results. Committed exactly that manifest locally as `588238f5e39e209d38c8696376cfcd6e9f027ea7` on top of `499219c84cb4df7c4cb53e30c9c8b88dada177bb`. No push. UI-02 remains uncommitted.

Shared the homepage typography, header, dialogs and footer. Home searches, category tiles and product cards now open dedicated routes. Existing home query links redirect to the relevant public pages. The server listing uses a parameterized query with fixed sort expressions and a 12-item page plus lookahead. It requires an active, unarchived product, an active category, a ready gallery image and an active unarchived positive-price BDT variant. Only active categories appear in the database-backed filter. The five brand navigation links remain fixed.

The card reflects the best stock label across eligible variants. The starting price and price ordering use available options first, falling back to all eligible prices only when sold out. Missing balances and fully reserved stock are unavailable. Variant thresholds override the settings default. The SQL mirrors the existing status rules and must stay aligned if those rules change. Deep offset pagination and full-size no-store media should be measured on a production-size catalogue.

Product details use the existing public projection, verified media route, product-specific then category CMS guides, and current shipping and exchange settings. Only the fields needed by the controls cross the client boundary. Money uses integer minor units. The gallery uses typed image frames with thumbnail navigation. Selecting a variant resets quantity and prefers its associated photo. Recommendations exclude the current product and use the same public eligibility checks. Delivery areas, rates and the exchange start date are not assumed.

## Verification

- Frozen install, Prisma generation, TypeScript without incremental cache, ESLint with zero warnings, production build and Git whitespace checks passed. The production build ran in the snapshot to preserve the existing Next type files.
- Chromium at 375 × 812, 768 × 960, 1024 × 960 and 1440 × 960 passed shop and category navigation, search, filters, clearing, mobile menu, unavailable product and home navigation. All 20 full-page captures matched viewport width. An isolated disconnected database showed the neutral retry screen without driver details.
- A disposable PostgreSQL 18.6 database replayed all 15 SQL files. Fourteen eligible test rows paged 12 + 2 without overlap. Checks covered literal wildcard handling, name/category search, both price orders, exclusion of drafts and invalid variants, available-only results, thumbnail changes, colour and size combinations, all three stock states, reserved stock, quantity reset, disabled purchase controls, exact BDT formatting, a matching guide beyond 51 unrelated entries, shipping and exchange copy and recommendations. Deactivating the category removed listing and detail content and made its previously accessible media return 404.
- Earlier local driver errors included a duplicate port variable and a missing OpenSSL configuration path. The initial browser assertion expected trailing .00 on whole taka, and a later check used superseded exchange wording. Corrected the scratch driver and verified displayed whole and fractional values and the exact three-day wording. The original starting-price query included fully reserved options. The final regression confirms the lowest available price. Retained logs include `empty-final.log`, `fixture-verified.log`, `error.log` and `build.log`.
- Removed test servers, test TLS material and labelled database containers. The review snapshot and evidence remain. All 31 development fingerprints matched the ordered aggregate `399b4206f5451fb0e628974e4901588773e61f9fd8d6fd14e00fa3481ea8fcbf`. Development retains 13 applied migrations. All 15 repository migrations and the eight unrelated working-tree files were preserved. No admin, authentication, upload, migration or order writes changed.

## Remaining functionality

Quantity is a local preview value from 1 to 99, independent of private stock counts. Add to Bag and Buy Now are disabled. No reservations, bag persistence, customer sign-in, checkout, payments or video playback. Live product media, final policies, assistive technology, other browser engines and physical devices still require review. No UI-03 work.

## Exact UI-02 changed files

- `docs/task-011-ui-02-catalogue.md`
- `src/app/(shop)/cards.tsx`
- `src/app/(shop)/catalogue.module.css`
- `src/app/(shop)/categories/[slug]/page.tsx`
- `src/app/(shop)/error.tsx`
- `src/app/(shop)/layout.tsx`
- `src/app/(shop)/listing.tsx`
- `src/app/(shop)/loading.tsx`
- `src/app/(shop)/money.ts`
- `src/app/(shop)/not-found.tsx`
- `src/app/(shop)/product-options.tsx`
- `src/app/(shop)/products/[slug]/page.tsx`
- `src/app/(shop)/products/page.tsx`
- `src/app/(shop)/shop/page.tsx`
- `src/app/page.tsx`
- `src/app/shop.module.css`
- `src/app/storefront.tsx`
- `src/lib/shop-listing.ts`
