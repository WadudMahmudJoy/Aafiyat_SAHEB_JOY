# Task 011-UI-01 — Aafiyat SAHEB design review

**Local design review PASS. Production readiness HOLD.**

## Local preview

The review server listens only on http://127.0.0.1:3011/ while the preview process is running. Use /#categories, /#collections, /#story, /#service and /?category=panjabi#catalogue on that origin. It runs a separate production build under `D:/ui01-499219c/site` with a read-only database connection. The launch script checks database identity and read-only mode. To restart that copy after stopping it, run `node D:/ui01-499219c/launch.cjs start`. This copy is a snapshot and will not reflect later source changes. The regular project development command remains `pnpm dev`.

Full Chromium screenshots and initial viewports are local review artifacts outside Git under `D:/ui01-499219c/`.

| Viewport | Full page | Initial view | Document width |
| --- | --- | --- | --- |
| 375 × 812 | 375.png | 375-view.png | 375 |
| 768 × 960 | 768.png | 768-view.png | 768 |
| 1024 × 960 | 1024.png | 1024-view.png | 1024 |
| 1440 × 960 | 1440.png | 1440-view.png | 1440 |

## Implementation and review decisions

The baseline contained a placeholder home route and public CMS hero/banner projections. No existing carousel UI or carousel dependency was found. The manual carousel uses those projections, buttons, keyboard-operable controls and horizontal swipes. It does not autoplay. The typography reuses the locally licensed Cormorant Garamond and Manrope files. The wordmark and headline use the existing administrator brand treatment and tagline.

Five active category slugs matched the requested navigation. At review time there were no active products, published visible CMS entries or ready product images. The nine WebP assets are original AI-generated editorial illustrations for the campaign and category placements. They are not offers, product listings or representations of inventory. Brand approval or replacement with approved photography is required before release. No demo data was added to the application.

The first visible published homepage hero and up to two published banners take precedence over editorial imagery. Story content prefers the published `our-story` entry. Category and product targets open public catalogue views on the home route. Unsupported CMS destinations fall back to collection browsing. Category search matches category names on eligible products. New Arrivals displays four eligible products ordered by creation time and UUID. Catalogue pages retain the existing UUID cursor and eligibility rules. The original media endpoints still handle access and integrity checks directly. Next image optimization is used for local editorial assets only. The seasonal placement and story poster reserve layout space for future campaign media. No video or CDN service was connected.

## Verification

- G4-C was committed locally as `499219c84cb4df7c4cb53e30c9c8b88dada177bb` after matching the report manifest, 22 hashes, tested source snapshots, 178 retained groups, build and 24 viewport checks. The eight unrelated files were excluded and retained. No push.
- Frozen installation, Prisma client generation, TypeScript, ESLint with zero warnings, production Next build and Git whitespace checks passed. The first ESLint run flagged four root anchors. Those now use Next Link. The first mobile image sample was soft. Sizing now accounts for the cropped width of wide campaign frames.
- Chromium verified the three campaign states, category navigation, menu at small widths, search and empty results, account, bag and service dialogs, Escape dismissal, loaded images and no horizontal overflow at all four widths. No browser errors or failed responses were observed on these runs.
- A temporary PostgreSQL 18.6 fixture replayed all 15 SQL files. The initial fixture omitted a required product description and was rejected. Corrected fixture data passed newest-first ordering, search by name and category, literal wildcard handling, cursor pagination, exact minor-unit detail price, draft and ineligible variant exclusion and inactive category exclusion. Both test containers were removed. No fixture media or records were used in the screenshots.
- Read-only preservation checks matched the G4-C aggregate for all 31 development tables. Development still has 13 applied migrations. No development migrations, seeds, admin changes or writes were performed.

## Remaining work

Customer accounts, a persistent bag, checkout, payments, standalone product URLs, final sizing and service policies, and video playback remain outside this preview. Account and bag controls disclose their current status. Review real approved product galleries, CMS campaign crops and long content with the business before launch. Physical devices, screen readers and other browsers remain unverified. The preview server is for local review only.

## Exact UI-01 file manifest

- `docs/task-011-ui-01-homepage.md`
- `src/app/page.tsx`
- `src/app/shop-controls.tsx`
- `src/app/shop.module.css`
- `src/lib/catalog.ts`
- `public/lookbook/detail.webp`
- `public/lookbook/full-shirts.webp`
- `public/lookbook/half-shirts.webp`
- `public/lookbook/heritage.webp`
- `public/lookbook/occasion.webp`
- `public/lookbook/panjabi.webp`
- `public/lookbook/sherwani.webp`
- `public/lookbook/summer.webp`
- `public/lookbook/t-shirts.webp`
