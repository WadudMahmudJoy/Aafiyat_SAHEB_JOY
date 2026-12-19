# Task 010-G4-C — Catalogue selectors and audit history

Baseline `3fc5f13f79a8864ba5f6d5e8ea10b776d1d72b49` on main. Scope limited to G1 F04 and G01. Reviewed all five G1 reports and the G2-A, G2-B, G3, G4-A and G4-B remediation reports.

## F04 — Selection beyond the first page

A disposable baseline with 110 categories and 210 variants returned only 100 draft categories, 100 catalogue filter categories, 200 variant choices and 100 CMS categories. CMS also fetched only the first 100 eligible products. Pinning an existing draft category did not help an administrator creating a new draft. CMS previously repeated the available IDs in each form.

| Workflow | Correction and measured bounds |
| --- | --- |
| Draft and category filter | Keep a native select with 25 initial options and pin a current off-page category. Disambiguate equal names by slug. Inactive categories remain visible with a label for draft and filter use. |
| Gallery association | Keep the current SKU via its gallery relation. Search non-archived variants for the specified editable product by SKU, size or colour. The write rechecks the product and variant binding. |
| CMS references | Remove both bulk option reads. Search eligible products or active categories on demand. Append IDs in editorial order, retaining the ordered text fields and existing references. Disable duplicates and additions at 20 per type. Publication still validates references inside the write transaction. |

The server action authenticates each lookup and requires `catalog:write` for edits, `catalog:read` for filtering or `content:manage` for CMS. It validates kind, UUIDs and search length, escapes pattern characters and returns generic errors. Pages replace previous results. Requests read up to 26 candidate rows and send at most 25 with a continuation ID. Categories use sort order and UUID, other lists use UUID. Existing product and variant tables already page independently. The draft, variant, image, stock and publication steps remain separate.

On a stable fixture the service traversed 110 categories in five pages, 211 variants in nine and 110 eligible products in five without duplicate IDs. Checks included 99/100/101/110, inactive references, an off-page product, ordered CMS save and reload, and refusal to publish with an inactive category. The scale fixture used synthetic ready metadata. Real file verification ran separately. These counts bound response sizes. Substring searches may still scan many rows. Concurrent reordering may require restarting at the first page. No production latency or index claim is inferred.

## G01 — Transactional history

The general history reader could not show edits that lacked audit writes. The database action check also excluded catalogue actions. Each writer now uses the authenticated administrator membership and its existing transaction. The history filter and safe summary projection recognize the same actions.

| Entity UUID | Actions | Evidence recorded |
| --- | --- | --- |
| Category | `category.create`, `category.update` | Visibility, position and changed field names as applicable |
| Product | `product.create`, `product.update`, `product.lifecycle` | Creation identity, changed fields or old and new lifecycle. Dedicated lifecycle evidence remains authoritative. |
| Variant | `variant.create`, `variant.update` | Parent product, changed fields and exact minor-unit BDT strings on creation or price change |
| Gallery asset | `gallery.upload`, `gallery.metadata`, `gallery.cover`, `gallery.reorder`, `gallery.remove` | Product, position, cover or variant association as applicable. Stable asset identity survives unlinking. |

Only a newly finalized upload emits an upload event. Pending storage attempts and reconciliation stay outside the administrator edit log. A reorder represents one user operation including the implicit shift of neighbours. Unchanged normalized values and reselecting the cover emit no change event even where existing revision advancement still occurs. Free text, filenames, object keys, credentials and request payloads are excluded. No historical backfill, deletion or rewriting. Stock movements and order events keep their dedicated ledgers.

Migration `20261219010000_catalogue_audit_actions` transactionally extends the previous check by twelve actions and leaves append-only triggers intact. LF is pinned. Schedule the pending G4-A indexes and then this change before enabling the writers. The check replacement takes an exclusive lock and validates existing rows. The two-second lock timeout limits acquisition only. Rehearse the scan and write interruption at production size, retry in a quiet window on lock failure and ensure the runtime role has INSERT on `audit_logs` without modification rights. A missing migration or failed insert rolls back the business mutation. Do not use a 13-migration development database for these new writes.

## Verification and recovery

Evidence is retained outside Git under `D:/g4c-3fc5f13f`. See `before.log`, `tested.json`, `controller.log`, per-suite `*.results.json`, `g4c-results.json` and `retry/`. Disposable PostgreSQL 18.6 databases were isolated on loopback with temporary storage, a local S3-compatible fixture and Redis. The primary controller replayed and recorded 13 historical migrations, then deployed the two pending migrations on current-schema clones. The governance rerun deployed all 15 from scratch. The current-schema guard checks the exact migration chain, checksums and Prisma drift. The separately pinned distributed limiter suite uses its required isolated 13-migration baseline.

The first governance run passed 14 groups before PostgreSQL refused a synthetic lowercase SKU (23514, `product_variants_sku_normalized`). Only the fixture changed to uppercase its slug-derived SKU. The primary controller therefore retains a failed aggregate status. The isolated governance rerun passed all 15 including the new 10,790 ms group covering login, setup, traversal, edits and rollback. That duration is not an individual search latency. Source hashes match across runs except for the corrected test script.

Owner and Product Manager edits, Marketing Manager catalogue read and CMS access, anonymous and wrong-role denials, history restrictions, malformed cursors and unauthorized creation were exercised. The same-revision product race yielded one winner and one update event. Tests checked membership attribution, exact 101 to 102 poisha changes, normalized no-ops, stale category rejection, replayed upload receipts, cover reselection and history coverage. Forced audit failures rolled back draft metadata, variant creation and gallery metadata including revision. UPDATE, DELETE and TRUNCATE of history were rejected. The media and inventory suites ran as `receiving_runtime` with separate fixture administration. Tests also covered gallery ownership, publication races, archive restrictions and competing reconciliation workers.

The original browser run stopped after six groups on a persistence timeout during the offer round trip. The original trace did not distinguish create from update. A browser-only rerun reached the new category and variant checks but timed out locating the CMS product search box after pressing Enter. The browser driver now activates the editing tab, waits for the page to settle, explicitly focuses the disclosure, checks its open state and distinguishes offer hydration, confirmation and persistence. The initial timeouts alone do not prove a specific application defect. Application authorization, server validation and data assertions were unchanged. The browser fixtures used only fresh empty tmpfs databases initialized with the 15 checksum-matched SQL files. No migration deployment command was run on resume.

## Quality and preservation

- Isolated frozen install, Prisma generate and validate, TypeScript without incremental cache, ESLint and the production Next build passed. The recorded build took 12,762 ms against disposable PostgreSQL with default read-only transactions. The later SKU correction touched only the governance test and was separately type-checked and linted.
- Fresh pnpm full and production audits reported no known advisories across reported totals of 705 and 293 respectively. This is registry coverage at verification time. Gitleaks scans cover changed files only.
- The protected development connection used repeatable-read, read-only transactions. All 31 table fingerprints matched, including 11 nonempty tables. The ordered aggregate SHA-256 was `399b4206f5451fb0e628974e4901588773e61f9fd8d6fd14e00fa3481ea8fcbf`. All 13 applied checksums matched. All 14 historical SQL files matched the starting snapshot and HEAD byte for byte. No development or production deployment.
- `next-env.d.ts`, five G1 reports, the F deployment runbook and F1 integrated acceptance document retain their original hashes and Git states. No staged changes, commit or push.

The additional traces are preserved. `browser2` timed out on a generic network-idle wait in the development server, which was removed in favor of checking interactive controls. `browser3` persisted and reloaded both CMS selections, then could not find `product.create` because that shortened driver omitted draft creation. The driver in `browser4` creates the draft and checks for the committed event before looking for it in the Owner UI. It passed the first nine browser groups and then waited for confirmation under the obsolete revision 1 form after an offer update. `browser5` checks revision 2 directly. The database and updated heading confirmed the edit and the old locator count was zero. The 11 browser groups below combine the first nine from `browser4` with the last two from `browser5`. Their three shared prerequisites are counted once. See `combined.json` for the suite breakdown.

| Suite | Passed groups |
| --- | ---: |
| Governance including F04 and G01 | 15 |
| Restricted media including G01 and worker recovery | 27 |
| Staff onboarding and activation | 36 |
| Settings and offers | 13 |
| CMS | 14 |
| Receiving concurrency | 13 |
| Inventory correction concurrency | 13 |
| Invitation and delivery | 29 |
| Shared authentication limits | 7 |
| Integrated Chromium | 11 |
| Total | 178 |

The browser exercised keyboard disclosure, empty results, Enter to search, page two, category 110, save and edit with a pinned selection, filter reload, saving an association after adding 205 variants, ordered CMS choices, Owner history, offer precision and role revocation. Expanded draft, gallery and CMS controls and the filtered catalogue had no document overflow at 375 and 1440 CSS pixels. This is desktop Chromium viewport testing. Screen readers, physical phones and other browser engines remain unverified. Browser automation is retained locally. Repository regression checks are in the governance and media scripts.

The invitation suite covered CLI startup, concurrent claims, retry, fencing and revocation. The limiter suite covered multi-process enforcement, proxy boundaries, account and enrollment limits, outage, reconnection and expiry. No production traffic or external mail was used.

Across 12 views the browser recorded 24 width checks with no horizontal document overflow. A custom-format restore matched all 30 application tables of the SQL-only browser fixture. That scratch schema omitted Prisma's migration ledger. The current-schema integration checks used the separate full ledger as described above.

## Final disposition

**G4-C PASS. Production readiness HOLD.** The production migration window, real device and assistive technology checks and broader release work remain outstanding. No G4-D changes.

The disposable PostgreSQL and object storage containers were removed after each run. Task Redis and the two task-only image references were removed after identity and usage checks. Isolated source copies and temporary builds were released. Only local evidence and verification drivers remain in the scratch directory. Git working and staged whitespace checks, new-file whitespace checks and a redacted Gitleaks scan of the 22 changed paths passed.

## Exact G4-C manifest

- `.gitattributes`
- `docs/audit/task-010-g4c-catalogue-audit-remediation.md`
- `prisma/migrations/20261219010000_catalogue_audit_actions/migration.sql`
- `scripts/verify-g3-schema.ts`
- `scripts/verify-governance-integration.ts`
- `scripts/verify-media-publishing.ts`
- `src/app/admin/audit/page.tsx`
- `src/app/admin/catalogue-choice-action.ts`
- `src/app/admin/catalogue-picker.module.css`
- `src/app/admin/catalogue-picker.tsx`
- `src/app/admin/content/cms-view.tsx`
- `src/app/admin/products/catalog-controls-view.tsx`
- `src/app/admin/products/catalogue-view.tsx`
- `src/app/admin/products/draft-form.tsx`
- `src/lib/admin-catalog-controls.ts`
- `src/lib/admin-catalog.ts`
- `src/lib/admin-cms.ts`
- `src/lib/admin-governance.ts`
- `src/lib/admin-product-drafts.ts`
- `src/lib/admin-product-variants.ts`
- `src/lib/catalogue-audit.ts`
- `src/lib/catalogue-choices.ts`
