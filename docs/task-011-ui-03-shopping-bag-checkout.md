# UI-03 · Shopping bag and guest checkout preview

Local UI acceptance **PASS**. Production readiness **HOLD**.

## Local checkpoint

Read UI-01 and UI-02 reports. Verified the expected parent `588238f5e39e209d38c8696376cfcd6e9f027ea7`, the 18-path UI-02 manifest, source bytes against the tested snapshot, retained browser, outage, quality and build evidence and matching before/after database aggregates. The staged names and normalized contents matched, staged whitespace passed and the resulting local commit `f9eb89b6fbd5d679378977acfbc96ea86efe5b13` contained exactly those 18 files. No push. UI-03 remains unstaged.

## Design and behavior

- The storefront shares a guest bag across the homepage, catalogue, product, bag and checkout routes. A native dialog provides the drawer. The badge counts pieces. Local storage holds only variant UUIDs and quantities. Repeated options combine. Buy Now quotes one selection in its own checkout URL and leaves the bag unchanged.
- `POST /api/bag` accepts JSON only, up to 4 KiB, 30 lines and 1–99 pieces per variant after consolidation. Each nonempty quote uses one read-only SQL statement for active, unarchived products and variants, active categories, ready imagery, positive BDT prices, available balance after reservations and current policy. No raw stock counts, object keys, private SKUs or unpublished details are returned. Responses are private and uncached. Excessive quantities block totals and can be reset. Missing selections can be removed.
- The guest interface has contact, delivery, notes and disabled payment controls. No customer data is submitted or saved by the application. No sign-in, payment, order, stock deduction or reservation occurs. Prices and totals use integer minor units. No offers are applied. The existing strict post-discount threshold applies. The settings contain no paid tariff or zone mapping, so shipping and final payable remain pending unless free shipping applies. Delivery area is free text. The configured exchange window is displayed without inventing eligibility conditions.

## Verification and evidence

Local evidence and preview build are under `D:/ui03-check`. Use `review.html` for the screenshot gallery. The running loopback preview uses a verified read-only connection. Visit http://127.0.0.1:3013/products, http://127.0.0.1:3013/bag and http://127.0.0.1:3013/checkout. The development public collection was empty. Populated screenshots use disposable QA fixtures only.

- `fixture.cjs` and `fixture.log` exercised the production build with an isolated PostgreSQL 18.6 tmpfs database, all 15 migrations, 16 test products and local TLS media. Chromium at 375, 768, 1024 and 1440 px passed catalogue paging, sorting, filtering, gallery, guide, policy, unavailable variant, Add to Bag, duplicate merge, maximum availability, quantity edits, badge, reload, removal, Buy Now isolation, guest UI and disabled submission. Enter opened the drawer, Escape restored focus and Tab moved from name to phone. No page errors or horizontal document overflow. See `drawer-W.png`, `bag-W.png` and `checkout-W.png` for each width W.
- Two BDT 10 pieces and one BDT 123.45 piece totalled BDT 143.45. Increasing the latter produced BDT 266.90. Buy Now for two produced BDT 246.90 independently. A manipulated stored quantity with fake price and stock blocked checkout until reset. The endpoint rejected extra price/stock fields, noninteger, nonpositive, string and excessive quantities, and oversized payloads. Duplicate quantities exceeding available stock returned no summary. Repricing to BDT 5,000 kept shipping pending. BDT 5,000.01 gave the same final payable with free delivery. Fully reserved, draft and category-hidden variants returned no product. The checked balance stayed at five on hand and three reserved, and orders stayed empty.
- `check.cjs` and `empty.log` passed all four widths on the read-only preview including empty bag, checkout, search, category, unavailable product and homepage navigation.
- Resolved verification failures included missing OpenSSL on PATH (explicit installed executable), transient hidden duplicate text (visible or role locators), lost focus when disabling the invoking button (kept it focusable during requests), hidden drawer content (rendered only while open), Next navigation lint (router), and nullable accessibility label typing (undefined when absent). Final frozen installation, Prisma generation and validation, TypeScript, zero-warning ESLint, production build, full and production pnpm audits passed. Both registry responses reported zero advisories for this lockfile. This is limited to available registry data.
- Gitleaks scanned the nine UI-03 files with redaction. Git whitespace and explicit new-file trailing whitespace checks passed. The final eight source files match the isolated build snapshot.
- `pre.json` and `post.json` matched across all 31 ordered table fingerprints, aggregate `399b4206f5451fb0e628974e4901588773e61f9fd8d6fd14e00fa3481ea8fcbf`. Development retained 13 applied checksums. All 15 SQL files matched HEAD byte for byte. No migrations were deployed. The original hashes of next-env.d.ts, five G1 reports and two F/F1 reports matched. The fixture processes, labelled containers and temporary TLS directories were removed. The requested read-only preview, build and local evidence remain.

## Limitations

The bag is browser-local. Concurrent tab edits can overwrite one another. Storage restrictions can prevent persistence. Quotes are point-in-time checks, not inventory guarantees. The future order service must revalidate prices, eligibility, shipping, discounts and stock atomically. Paid delivery rules, actual customer sign-in, order creation, payment integration and production validation remain pending. Browser emulation does not cover physical devices, other engines or a complete assistive technology audit.

## Exact UI-03 manifest

- `docs/task-011-ui-03-shopping-bag-checkout.md`
- `src/app/(shop)/bag-client.tsx`
- `src/app/(shop)/bag.module.css`
- `src/app/(shop)/bag/page.tsx`
- `src/app/(shop)/checkout/page.tsx`
- `src/app/(shop)/product-options.tsx`
- `src/app/(shop)/products/[slug]/page.tsx`
- `src/app/api/bag/route.ts`
- `src/app/storefront.tsx`
