# UI-04 · Customer accounts and order tracking

Local interface acceptance **PASS**. Production readiness **HOLD**.

## Checkpoint

Read the UI-03 report and compared all eight source files with the tested build. Verified the exact nine paths, retained screenshots, fixture and empty browser logs, build, Prisma, lint, TypeScript log, scans, matching database fingerprints and migration hashes. Compared staged content after line-ending normalization and checked staged whitespace. Local commit `227ea2969b52c8b649a3e129a30c0cc88d23fc70` has exactly the nine UI-03 paths on parent `f9eb89b6fbd5d679378977acfbc96ea86efe5b13`. No push. UI-04 is unstaged.

## Preview

Read-only storefront running on loopback. The complete screenshot gallery is `D:/ui04-check/review.html`.

- [Sign in](http://127.0.0.1:3014/account/sign-in)
- [Registration](http://127.0.0.1:3014/account/register)
- [Forgot password](http://127.0.0.1:3014/account/forgot-password)
- [Reset password](http://127.0.0.1:3014/account/reset-password)
- [Dashboard](http://127.0.0.1:3014/account)
- [Personal information](http://127.0.0.1:3014/account/personal-information)
- [Saved delivery addresses](http://127.0.0.1:3014/account/addresses)
- [Order history](http://127.0.0.1:3014/account/orders)
- [Order details](http://127.0.0.1:3014/account/orders/details)
- [Order tracking](http://127.0.0.1:3014/account/tracking)

## Working behavior

The shared storefront account icon opens sign-in. The guest checkout offers optional sign-in and registration links. Navigation, local field validation on blur, address expansion, keyboard interaction, loading boundary, guest bag persistence, public shopping and account preview navigation work. The existing typefaces and two local lookbook images are reused. No new dependencies or backend changes.

## Preview boundaries

- The Prisma CustomerAccount record models identity binding, verification and disablement. It does not authenticate shoppers. The existing auth implementation disables public signup and contains administrator and staff enrollment controls. UI-04 does not call it. No session creation, registration, recovery emails, reset processing, profile writes or address persistence. Password fields and action buttons are disabled. Preview inputs have no names, form submission, storage or network handler. Use test values only. Validation is illustrative, not a server policy.
- Dashboard and order screens are publicly viewable layouts with no private data source. The fixed order detail route consumes no identifier. Tracking provides a glossary from `src/lib/order-validation.ts` and no shipment events. Payment states are distinct from fulfillment. No order or telephone search is provided. Future private reads must require authenticated customer identity, verified active account and ownership of the specific order. Guest orders must not be claimed by contact details alone.
- No transactional order, payment, inventory or media changes. The strict free-shipping threshold, pending paid shipping tariff and configured three-day exchange policy remain intact. The bag is browser-local. Checkout input drafts are not persisted across navigation.

## Verification

Evidence is in `D:/ui04-check`. All 19 source files matched the isolated production build.

- `accounts.cjs` and `accounts.log` covered 10 pages at 375, 768, 1024 and 1440 pixels in Chromium. All 40 screenshots matched viewport width without page-level horizontal overflow. Keyboard checks included Enter on Account, Tab on fields and native address disclosure. Required, email and phone errors and correction, disabled actions, reset links, dashboard navigation and tracking terminology passed. No browser errors, non-GET submissions or admin/staff/auth requests from the account journeys. Untrusted order and phone parameters did not populate details. An unknown order path exposed no order information. The loading boundary was compiled, without an artificial delay test.
- `fixture.cjs` and `fixture.log` used isolated PostgreSQL 18.6 with all 15 migrations and local TLS media. All four widths passed catalogue, variants, media, guest bag, Buy Now and checkout checks. Returning from sign-in and registration retained three pieces and BDT 143.45. BDT 5,000 remained pending and BDT 5,000.01 qualified for free shipping. Oversized quantities, forged price and stock, repricing, draft and hidden products and reserved stock were checked. No orders created. The initial HTTP-only redirect assertion failed because both admin routes streamed HTTP 200 with login redirects. Browser checks confirmed unauthenticated admin orders and customers actually reached the private login screen at each width.
- `empty.log` passed all four widths on the read-only preview. Frozen installation, Prisma generation and validation, TypeScript, ESLint with zero warnings, production build, Git whitespace and new-file whitespace checks passed. Full and production pnpm registry audits returned no advisories for the lockfile. Redacted Gitleaks covered all 20 UI-04 paths.
- Read-only pre/post fingerprints matched across 31 tables with aggregate `399b4206f5451fb0e628974e4901588773e61f9fd8d6fd14e00fa3481ea8fcbf`. All 13 applied development checksums matched. All 15 repository migration files matched HEAD byte for byte. No development or production migration deployment. The five G1 reports, two F/F1 reports and next-env.d.ts matched their original hashes.
- Labelled fixture databases, temporary TLS keys and fixture servers were cleaned up. The requested local preview, isolated build and evidence remain. No real customer or order authorization was exercised because there is no customer backend. Chromium emulation does not establish physical device, screen reader or cross-browser acceptance.

## Exact UI-04 changed files

- `docs/task-011-ui-04-customer-accounts.md`
- `src/app/(shop)/account/access.tsx`
- `src/app/(shop)/account/account.module.css`
- `src/app/(shop)/account/addresses/page.tsx`
- `src/app/(shop)/account/fields.tsx`
- `src/app/(shop)/account/forgot-password/page.tsx`
- `src/app/(shop)/account/layout.tsx`
- `src/app/(shop)/account/loading.tsx`
- `src/app/(shop)/account/orders/details/page.tsx`
- `src/app/(shop)/account/orders/page.tsx`
- `src/app/(shop)/account/page.tsx`
- `src/app/(shop)/account/personal-information/page.tsx`
- `src/app/(shop)/account/register/page.tsx`
- `src/app/(shop)/account/reset-password/page.tsx`
- `src/app/(shop)/account/sign-in/page.tsx`
- `src/app/(shop)/account/tracking/page.tsx`
- `src/app/(shop)/account/workspace.tsx`
- `src/app/(shop)/bag-client.tsx`
- `src/app/shop.module.css`
- `src/app/storefront.tsx`
