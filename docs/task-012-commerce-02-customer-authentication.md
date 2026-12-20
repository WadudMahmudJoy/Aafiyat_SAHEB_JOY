# Commerce-02 · Customer authentication and accounts

**Isolated acceptance PASS. Production readiness HOLD.** No push, production provisioning or migration outside disposable PostgreSQL. Commerce-02 is unstaged.

## Commerce-01 checkpoint

Local commit `afa0d83e21419d3c84c283a55408448c381a4b42` contains exactly the 22 approved paths. Its parent and unchanged origin/main are `dea5ae9eda0dbd3fa384722259783783140b38fd`. The latest approval replaces the previous BDT 150 instruction. Corrected the unpublished migration 17, Prisma default, test expectations, report and disposable fixtures before committing. No update statement replaces an existing configured fee. Any previously initialized installation must use an authorized settings edit if a rate needs changing.

Inside means anywhere in **Dhaka district**, including locations outside Dhaka city. It does not mean only the city corporations or all Dhaka Division. The customer confirms the district when a fee depends on it. No free-text guessing. Fees start at BDT 100 and BDT 148. The free threshold defaults to strictly above BDT 5,000 after discounts. Marketing remains preview-only.

Fresh 17-migration replay and schema comparison passed. All nine business rule groups passed. Outside totals at BDT 5,000 and 5,000.01 were BDT 5,148 and 5,000.01. Disabling free shipping produced 5,148.01 for the latter. Verified inclusive comparison, changes to both rates and threshold, snapshot retention, Owner edit to BDT 161.25 with audit and stale-write rejection. Five-width COD, guest bag, independent Buy Now, duplicate submissions, retry and inventory rollback passed. Checked manifest, staged whitespace and secret scan. See local `checkpoint.log` and the Commerce-01 report.

## Isolated owner review

[Shop](https://127.0.0.1:3017/products) · [Register](https://127.0.0.1:3017/account/register) · [Test inbox](https://127.0.0.1:3017/demo-inbox) · [Sign in](https://127.0.0.1:3017/account/sign-in) · [Forgot password](https://127.0.0.1:3017/account/forgot-password) · [Dashboard](https://127.0.0.1:3017/account) · [Profile](https://127.0.0.1:3017/account/personal-information) · [Addresses](https://127.0.0.1:3017/account/addresses) · [Orders](https://127.0.0.1:3017/account/orders)

Use a synthetic address such as `review@example.invalid` and invented contact details. Choose a unique test password of 15–128 characters. Refresh the inbox after registration and open the verify link. Confirm the registration password and sign in. Save an address and buy a demonstration product to populate order history. Forgot password uses the same test inbox. No message leaves the host.

The inbox exists only in the external loopback preview launcher, is shared with local users and displays links only for simple example.invalid addresses. Never use real details or reused passwords. The temporary TLS certificate is self-signed and valid for seven days. No system trust changes. The independent old preview on 3016 predates this correction. Use 3017 only. Test containers were removed. One fresh populated Commerce-02 preview remains with temporary PostgreSQL, media and mail. Creating `D:\commerce02\stop-demo.flag` while its launcher runs requests teardown of that preview.

[All 26 screenshots](file:///D:/commerce02/customer-review.html) · [Registration](file:///D:/commerce02/register-375.png) · [Overview](file:///D:/commerce02/dashboard-1440.png) · [Addresses](file:///D:/commerce02/addresses-375.png) · [Autofill](file:///D:/commerce02/member-checkout-1440.png) · [Order details](file:///D:/commerce02/member-order-375.png) · [Authorized staff review](file:///D:/commerce02/admin-customer.png)

## Identity and authorization

- Customer-only JSON POST handler with exact configured origin, cross-site rejection, strict action schemas, 4 KiB body cap and private no-store replies. Dedicated issuer, account credentials and session tables. Only the installed Better Auth password hashing and verification primitives are reused for passwords. The Node implementation uses scrypt. Staff signup, MFA, session cookies, authorization and Redis enforcement are unchanged.
- Registration requires name, email, phone and matching passwords. Local mobile numbers normalize to international format. Email is normalized and unique within the customer issuer. No account until the recipient presents a valid link and the registration password. A guest profile or an existing staff identity never supplies account ownership.
- Registration and recovery return the same accepted response regardless of account existence for valid inputs. Sign-in uses a dummy password hash on an unknown identity and generic failures. Per-action keyed identity limits allow six attempts per ten minutes. The shared PostgreSQL IP limit allows 45 requests per minute through the existing trusted proxy resolver. Missing trusted identity shares one conservative bucket. The checkout counter helper moved into a common server module. The two flows have distinct counter keys.
- Each successful login issues a fresh 32-byte random session. Only a digest is stored server-side. The host-only cookie has Secure, HttpOnly, SameSite Lax and root path with a 24-hour absolute expiry. Sign-out removes the session. Reset revokes all sessions in the password transaction. Private requests check current expiry, issuer, verified status, disabled account and archived customer. Session and challenge cleanup is bounded and request-driven.
- Verification and reset use distinct 30-minute random links. Tokens travel in URL fragments and are removed from browser history on hydration. Only digests are persisted. Consumption and credential changes are atomic. Successful completion invalidates remaining challenges for that email. No password, token or cookie values in application diagnostics or reports.
- Production requires a trusted HTTPS transactional relay via `CUSTOMER_MAIL_URL` and independent `CUSTOMER_MAIL_KEY`, alongside the existing HTTPS origin, server secret and authenticated proxy configuration. The relay receives recipient, template, link and expiration via bearer-authenticated JSON. Disable body logging, link tracking and redirects. The server schedules delivery after response with a five-second timeout. Current failure handling gives a generic operational error and requires a fresh user request. Durable mail retries, bounce handling, delivery monitoring and actual provider acceptance remain release work.
- Private profile and address mutations recheck the session in serializable transactions. Address access is scoped to account ID, capped at 20 entries and protected by a unique partial default index. First address becomes default. Removing the default promotes a remaining entry. Email changes require a future re-verification protocol.
- Signed-in checkout prefills profile and default address and permits selection or editing. It rechecks the session and expected account inside order creation. The composite customer/account foreign key binds orders. Guest COD with optional email remains independent. Order list and detail queries require both current account and customer IDs. References alone grant no access. Histories are paged ten at a time.
- Existing authorized staff projections show verified association and linked orders without selecting credentials or challenges. No customer credential management was added to admin. Existing staff acknowledgment events and settings audits remain in force. There is no new admin mutation or per-read access log.
- Guest claiming is deferred. A future design should issue a distinct high-entropy claim secret at purchase, retain a digest, require a verified signed-in customer and fresh proof from the original delivery contact, consume proof once, and record an auditable association without rewriting historical snapshots. Legacy orders without reliable proof require reviewed support handling.

## Configuration and migration

| Area | Authority |
|---|---|
| Delivery, payment availability, pricing, publication, inventory and exchange | Existing versioned settings and catalogue. No new checkout rates or discount policy |
| Customer profile and saved addresses | Verified customer through scoped operations. Order contact snapshots remain independent |
| Password policy, expiry, rate windows, provider credentials and trusted proxy | Protected technical configuration. No secret-bearing admin fields |
| Customer email wording and delivery | Dedicated relay templates. Production relay and operational controls pending |
| Tracking, payment gateway, guest claims | No fabricated status, payment or linkage. Courier and gateway integration remain unavailable |

Forward migration `20261222000000_customer_access` adds a nullable credential column for compatibility, customer sessions, challenges, addresses, lookup/expiry indexes and the database-only unique default constraint. No historical account backfill. Disposable PostgreSQL 18.6 replay matched all 18 migration checksums and Prisma diff returned zero. Runtime used a non-owner application role. Review least-privilege grants, backups, expiry cleanup and lock timing before release. If rollback is needed, halt customer writes, revoke sessions, retain data and roll forward with a reviewed correction. Older code cannot safely handle registered checkout.

## Observed verification

| Check | Result |
|---|---|
| Customer journey | Registration, blocked unverified login, verification, replay rejection, login, profile persistence, address add/edit/default/remove, autofill, BDT 3,398 registered COD, order history and detail, reset, old-password denial and logout passed |
| Customer boundaries | Case-normalized duplicate, expired verification, wrong proof password, invalid and expired reset, replay, session rotation and expiration, origin rejection, seventh failed login 429 and cross-account address and order denial passed |
| Guest isolation | Supplied foreign account ID rejected. Matching verified email and phone still created a guest order without an owner. Guest checkout without email passed |
| Staff | Customer session redirected from admin. Staff session alone could not enter customer workspace. Order Manager saw the registered profile and associated order. Product Manager did not. Synthetic staff sessions with factor records were used, not a fresh staff MFA exercise |
| COD regression | Both shipping modes, changed fees and thresholds, stock contention 200/409, concurrent duplicate 200/200 with one order, late rollback, multiple variants, immutable snapshots, bag and Buy Now passed |
| Responsive | Chromium at 375, 768, 1024, 1440 and 1920 CSS pixels. Registration, overview, addresses, signed-in checkout and detail had no page overflow. Guest checkout and confirmation passed at all five widths. Other forms exercised on desktop. No physical-device claim |
| Tooling | Prisma validation and generation, TypeScript, ESLint, isolated Next production build, full and production pnpm audits, Gitleaks and Git whitespace passed. No known advisories reported by those scans |
| Preservation | Read-only aggregate matched for 31 tables, including 13 applied migrations. All 17 committed SQL files matched Git. Eight excluded files matched their original hashes |

The initial type check and build rejected mutable union narrowing. Switched to the immutable validated result and reran both. An early cross-account test matched a public category label in navigation. The corrected assertion checks the unavailable response and absence of the order-specific product name, address and total. Local browser and integration scripts and logs remain under `D:\commerce02`, including `member.log`, `boundaries.log`, `review.log` and `guest-proof.log`. They require the disposable fixture and are outside Git. Combined development fingerprint `399b4206f5451fb0e628974e4901588773e61f9fd8d6fd14e00fa3481ea8fcbf`. Protected development remains at 13 applied migrations.

## Exact uncommitted manifest

```text
docs/task-012-commerce-02-customer-authentication.md
prisma/migrations/20261222000000_customer_access/migration.sql
prisma/schema.prisma
scripts/verify-g3-schema.ts
src/app/(shop)/account/access.tsx
src/app/(shop)/account/account.module.css
src/app/(shop)/account/addresses/page.tsx
src/app/(shop)/account/fields.tsx
src/app/(shop)/account/orders/details/page.tsx
src/app/(shop)/account/orders/page.tsx
src/app/(shop)/account/page.tsx
src/app/(shop)/account/personal-information/page.tsx
src/app/(shop)/account/tracking/page.tsx
src/app/(shop)/account/verify/page.tsx
src/app/(shop)/account/workspace.tsx
src/app/(shop)/bag-client.tsx
src/app/(shop)/checkout/page.tsx
src/app/api/checkout/route.ts
src/app/api/customer/route.ts
src/app/storefront.tsx
src/lib/customer-mail.ts
src/lib/customer-session.ts
src/lib/storefront-limit.ts
```

Production remains on HOLD pending review, deployment authorization, real mail delivery assurance, operational monitoring, privacy and retention review, production grants and earlier COD release gates. Commerce-03 was not started.
