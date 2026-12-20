# UI-05 · Integrated storefront acceptance

**Local UI acceptance PASS. Production readiness HOLD.**

## Checkpoint

Started at `227ea2969b52c8b649a3e129a30c0cc88d23fc70`. Checked the UI-04 report, 40 retained screenshots, browser and fixture outcomes, validation, build, audit and scan logs and matching preservation evidence. All 19 source files matched the tested snapshot. Verified the exact 20 paths, staged contents with normalized line endings and staged whitespace. Local UI-04 commit `b9f754d0c0b5cd932e825887ef0a3cb35b0a6a2e` contains only that manifest. No push. UI-05 remains unstaged.

## Owner review

- [Populated homepage](http://127.0.0.1:3015/) · [Shop](http://127.0.0.1:3015/products) · [Panjabi](http://127.0.0.1:3015/categories/panjabi) · [Embroidered Panjabi](http://127.0.0.1:3015/categories/panjabi-embroidered) · [Demo product](http://127.0.0.1:3015/products/panjabi-embroidered)
- [Bag](http://127.0.0.1:3015/bag) · [Checkout](http://127.0.0.1:3015/checkout) · [Account](http://127.0.0.1:3015/account) · [Tracking](http://127.0.0.1:3015/account/tracking)
- [Local review gallery](file:///D:/ui05-check/review.html) contains 109 verified PNGs. Examples include [mobile categories](file:///D:/ui05-check/expanded-375.png), [tablet menu](file:///D:/ui05-check/menu-768.png), [desktop dropdown](file:///D:/ui05-check/expanded-1440.png), [downward scroll](file:///D:/ui05-check/sticky-down-375.png) and [upward scroll](file:///D:/ui05-check/sticky-up-1920.png).
- Dedicated loopback production build and temporary PostgreSQL 18.6 database with 16 migrations and local TLS object storage. The five requested departments each contain two subcategories and two demo products. The 30 size variants include available, low-stock and unavailable selections. Products are labelled Demo. Images reuse the original generated editorial artwork documented in UI-01. They are illustrative and do not establish actual stock, colour or price.
- The preview remains running for review. Its database is disposable tmpfs and its temporary media certificate lasts one day. The local launcher `D:/ui05-check/demo.cjs` watches for `D:/ui05-check/stop-demo.flag` to close its server, temporary certificate and matching labelled database. Do not use this launcher for a permanent environment. The local gallery remains viewable offline.

## Navigation and hierarchy

The promotional strip scrolls away. The ivory header stays in normal flow with CSS sticky positioning and anchor offsets. Native dialogs sit above it. Mobile uses equal-width tabs with a gold indicator, one visible scroll panel, arrow/Home/End keyboard selection and separate parent links and expand buttons. Desktop has direct parent links, keyboard disclosures and Escape focus return. With more than five roots the desktop row shows four plus More for the full tree. Homepage tiles, footer and search shortcuts show the first five roots. The shop lists all roots. Static image names select artwork only.

The baseline had ordering and active visibility but no hierarchy or category archive state. The forward-only migration adds nullable parent_id, a restricted self-reference, an index, a self-parent check and a depth trigger. Existing categories remain roots. Two levels are supported. Admin category forms reuse paginated selection, catalog write authorization, optimistic revisions and transactional audit events. Inactive is the existing category hiding mechanism. Hiding a root preserves child settings. Product archive rules are unchanged.

Public reads require an active category and, for children, an active parent. This covers menu, listings, product detail, media, bag and CMS references. Parent listings include direct and child products. The navigation query selects only IDs, parent IDs, names and slugs once per render using request-scoped React cache. Only names, slugs and nesting are passed to the navigation client. The existing admin action invalidates the root layout. New server renders reflect changes. Already open tabs or retained client layouts can need reload. No live push or polling. The compact tree still grows linearly with eligible categories.

## Fresh evidence

External local evidence directory `D:/ui05-check`. All 21 code, schema, test and migration files matched the isolated build workspace.

- `nav.log` passed Chromium at 375, 768, 1024, 1440 and 1920 px. At scroll positions 1000 then 180 the header top stayed at zero and height was stable. Search and bag dialogs returned focus on Escape. Both mobile widths passed default tab, six menu links, arrow navigation, expansion, independent scroll at 350px height, fixed tab position, link dismissal and focus return. All three desktop widths passed keyboard expansion and Escape. Homepage, listings, child and root pages, product, drawer, bag and checkout passed width checks. `links.log` checked all 15 destinations, headings and product counts at 375 and 1440.
- `accounts.log` passed all ten customer routes at all five widths with keyboard and validation checks. No live customer credentials, orders, payment or tracking events. No page-level overflow in measured journeys.
- `fixture.log` passed all five widths against a separate test database. Covered catalogue filtering and variants, images, availability, duplicate and stale bag quantities, repricing, guest checkout round trips, admin login redirects and strict free shipping. BDT 5,000 remained pending and BDT 5,000.01 qualified. The exchange window remained three days. Fresh homepage reads reflected inserts, name/slug changes, ordering, child hiding and parent hiding. Invalid nesting was rejected. Hidden ancestors removed products from catalogue, detail, bag and media.
- `media-results.json` passed 28 restricted-role checks including admin mutation guards, parent selection and audit events, rollback, visibility, stale revisions, publication races, uploads, inventory and worker recovery. The service suite uses its existing test session adapter. A full authenticated admin browser editing journey was not repeated. The isolated controller deployed the full chain on PostgreSQL 18.6, verified the ledger against SQL bytes and checked Prisma drift. It removed its own PostgreSQL and S3 fixtures. The browser regression fixture was also removed. Only the dedicated presentation fixture remains from UI-05.
- Initial schema generation caught a malformed index annotation. The first build invocation lacked its local launcher. ESLint flagged three internal anchors. Corrected the annotation, configured an offline build launcher and used Next links. The first hierarchy test introduced extra audit rows before the original exact-count test. Moved the new scenario after the original assertion without relaxing it. Final frozen installation, Prisma validation and generation, TypeScript, zero-warning ESLint and production build passed. Both pnpm registry audits returned no advisories. Redacted Gitleaks and whitespace checks covered the change set.
- Read-only before and after aggregates for all 31 development tables matched `399b4206f5451fb0e628974e4901588773e61f9fd8d6fd14e00fa3481ea8fcbf`. The original fingerprint helper expected every new migration to be committed. Its scratch copy now excludes the pending sixteenth file from the 13 applied checks. All 15 historical SQL files were separately compared with HEAD byte for byte. All eight unrelated hashes matched, including next-env.d.ts, the five G1 reports and both F/F1 reports.

## Release limitations

Development retains 13 applied migrations. **Do not run the new application against an unmigrated database.** Schedule review of all three pending migrations, including the earlier audit-index window, before any rollout. No development or production deployment occurred. Verify lock behavior with live-scale data, physical devices, other browsers and assistive technology before release. Paid shipping rates, live customer identity, private order access, transactional checkout and payments remain pending.

## Exact UI-05 manifest

- `docs/task-011-ui-05-integrated-storefront-acceptance.md`
- `prisma/migrations/20261220000000_category_hierarchy/migration.sql`
- `prisma/schema.prisma`
- `scripts/verify-g3-schema.ts`
- `scripts/verify-media-publishing.ts`
- `src/app/(shop)/listing.tsx`
- `src/app/admin/catalogue-picker.tsx`
- `src/app/admin/products/catalog-controls-view.tsx`
- `src/app/api/bag/route.ts`
- `src/app/navigation.module.css`
- `src/app/page.tsx`
- `src/app/shop-navigation.tsx`
- `src/app/shop.module.css`
- `src/app/storefront.tsx`
- `src/lib/admin-catalog-controls.ts`
- `src/lib/admin-cms.ts`
- `src/lib/catalog.ts`
- `src/lib/catalogue-audit.ts`
- `src/lib/catalogue-choices.ts`
- `src/lib/category-visibility.ts`
- `src/lib/media-response.ts`
- `src/lib/shop-listing.ts`
