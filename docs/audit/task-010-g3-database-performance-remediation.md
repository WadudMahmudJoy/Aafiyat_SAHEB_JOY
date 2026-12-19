# 010-G3 · Database, business rules and CMS performance

19 December 2026 · branch `main` · baseline `537245d5c498dad1eff9ea5a2f57e7b2d8eb8403`

**G3 acceptance · PASS. Production readiness · HOLD.**

## Publication checkpoint · 19 December 2026

Local main, origin/main and live GitHub main matched the baseline before publication. The working-tree delta against the initial file hashes matched the 12 paths below. All 243 tested source paths retained their bytes. The seven saved integration suites passed 96 checks in total, including concurrent settings changes, rollback, millisecond offer edits, CMS visibility and the earlier worker and rate-limit regressions. The isolated build and browser results remain applicable.

The checkpoint repeated all eight business-rule groups, Prisma validation, both dependency audits, the read-only database fingerprint, migration checksum comparisons, whitespace checks and a redacted Gitleaks scan of the approved files. All passed. The saved replay diff was empty. Recalculation from the 30 samples per cohort confirmed the table below, including six SELECTs and a 3.92 ms median for 50 stories. The fixture containers and scratch directories were absent. The local evidence files and verification harnesses remain available outside the repository.

Reviewed the G1 security, functional, performance, cloud and remediation reports and the G2-A and G2-B completion records. The scoped findings are F02, F03, F05, D01, D02 and P01. No historical SQL, application data, authentication policy, dependency or checkout implementation changed.

## Discounts and schedule precision

F02 came from two incompatible interpretations of a stored 100. The old shared helper awarded 10,000 poisha on a subtotal of 10,000. The administrative helper awarded 100. The database blueprint (`docs/database-blueprint-v1.md`, offer model and financial rules), task 010-D and migration 8 establish positive integer basis points with a 10,000 ceiling, fixed amounts in poisha and floor rounding.

- `parseOfferValue` converts a decimal string with at most two fractional digits exactly once. A percentage input of 12.34 stores 1,234 basis points. For a fixed discount it stores 1,234 poisha. Zero is invalid as an offer value. A zero eligible subtotal is valid.
- `offerPreview` returns `floor(eligibleGrossMinor × bps / 10000)` or the lesser of gross and the fixed amount. BigInt arithmetic avoids floating-point rounding and intermediate 64-bit overflow. Inputs are bounded by signed BIGINT. The admin export now aliases the same function. The browser uses it with the shared parser, and writes use that parser. The previously divergent probe now returns 100 from both functions.
- A future checkout must use the same primitive on the approved eligible gross, recompute from trusted records and apply shipping to post-discount merchandise. The shipping threshold is strictly greater than, with equality ineligible. Stacking, allocations, tax, coupon redemption and checkout remain future work. Stored order totals already use exact line discounts.
- F05 was caused by truncating ISO defaults to whole seconds. Both UTC fields now retain the fractional part and accept millisecond steps. Start remains inclusive and end exclusive.

## Accurate settings evidence

F03 arose because every settings save claimed all three groups changed. The settings transaction compares normalized values against the version-checked singleton locked with `FOR UPDATE`. A stale revision still conflicts. A current, unchanged save succeeds with an explicit no-change message and leaves the row, timestamp, version, updater and audit history untouched.

Each effective change appends one `settings.update` event in the same transaction. `changed` lists only affected groups. `changes` carries only changed before/after pairs for the shipping threshold (poisha as decimal strings), nullable low-stock threshold, consent visibility and notice revision. The notice text itself is excluded. The dedicated settings history shows the delta. Governance keeps its existing safe summary projection. Earlier events remain immutable and may contain the original overbroad groups.

## Schema reconciliation

A fresh PostgreSQL 18.6 replay of the 13 SQL files and the protected database matched on sorted catalog definitions for 327 columns, 472 constraints including validation state, 116 indexes, 25 noninternal triggers and 21 functions. Counts omit the Prisma ledger where applicable. The independent controller also checks the migration ledger (117 indexes including the ledger, 44 foreign keys and no unvalidated constraints). This compares application structure, not provider permissions or physical storage.

The initial Prisma diff exited 2. No discrepancy required changing the database. The following corrections to `prisma/schema.prisma` made the replay diff exit 0 with an empty migration.

| Difference | Resolution |
| --- | --- |
| Three generated FK names | Map the existing `admin_onboarding_enrollment_factor_fkey`, `admin_onboarding_verified_challenge_fkey` and `content_cover_bound`. Composite ownership and restrict actions are unchanged. |
| Four actual default semantics mismatches | Describe `clock_timestamp()` via `dbgenerated` for settings, offers and content entry update times and content asset creation. Transaction start time could otherwise replace wall-clock time in generated SQL. |
| Three equivalent epoch defaults | Match PostgreSQL's UTC rendering of the Unix epoch on the membership cutoff and both media reconciliation deadlines. Retain original precision. Review rendering if running drift checks in another timezone. |

SQL-only checks, expression and partial indexes where present, append-only evidence triggers, deferred gallery validation and lifecycle guards remain migration-owned. An empty Prisma diff alone cannot certify them. No forward migration was warranted. No migration command targeted development.

D01 was reproduced with Git archive under `core.autocrlf=true`. Baseline attributes preserved 8/13 hashes. With the working-tree attributes, archive and checkout-index both preserved 13/13 under `true`, `input` and `false`. The first five files now explicitly require LF. Later policies are unchanged. These were Git conversion tests on Windows, not an independent Linux checkout. A plain archive of the old commit still uses its original attributes.

## CMS measurements

P01 was two sequential reference reads for every returned entry. `publicCms` now omits ineligible hero/banner covers, collects unique IDs once per page, loads eligible products and categories in two concurrent bounded queries and reconstructs per-entry order from maps. The same active category, lifecycle, archive, ready gallery and positive active BDT variant conditions apply. No cross-request cache was added.

The editor still checks content permission and uses a 20-row UUID keyset page plus one lookahead. Independent selector lists run concurrently and remain bounded to 100 per type. Writes validate and share-lock referenced rows in ordered batches, products with their categories first, followed by direct categories. Missing or ineligible published references reject the transaction. One bulk insert retains submitted order. The public list keeps its 50-entry bound, sort order and ID tie-break and optional slug filter.

### Same-machine service measurements

Windows Node 24.14.0, PostgreSQL 18.6 on disposable loopback tmpfs. One warm-up and 30 serial calls per cohort per implementation. Timed the complete `publicCms("story")` call using the Node performance clock. Observed SELECTs at the pg driver and forwarded all calls unchanged. Each visible story referenced one common active category and one common draft product. Assertions required suppression of that product and correct category and story order. Medians use the middle pair and p95 the 29th ordered observation.

| Stories in DB | Rows returned | SELECTs before → after | Median ms before → after | p95 ms before → after |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 1 | 6 → 6 | 4.66 → 3.35 | 5.71 → 4.73 |
| 10 | 10 | 24 → 6 | 21.33 → 3.14 | 22.70 → 3.67 |
| 50 | 50 | 104 → 6 | 76.79 → 3.92 | 90.35 → 4.91 |
| 1,000 | 50 | 104 → 6 | 74.10 → 3.51 | 81.55 → 3.94 |

After ANALYZE, `EXPLAIN (ANALYZE, BUFFERS)` on the captured statements and parameters showed sequential scans plus sorts on the small entry and reference tables. At 50 stories the entry and reference statements took 0.042 and 0.035 ms before, 0.041 and 0.034 ms after. At 1,000 stories both versions used an ordered entry index scan and a bitmap reference index scan with heap fetch and sort. Those statements took 0.030 and 0.080 ms before, 0.030 and 0.059 ms after. The key improvement is eliminating repeated round trips. Individual plan times are single observations. The existing kind/state/order/ID and entry/order indexes served these fixtures. No extra index was justified.

A separate dense post-change fixture used all 40 references per story, 1,000 distinct active products and 1,000 distinct categories across 50 stories. All 30 calls used six SELECTs, median 13.18 ms and p95 19.62 ms. Reversed product order and ascending category order were preserved. Disabling a category, discontinuing a product and deactivating a variant reduced the first story to 17 products and 19 categories. This measured synthetic relational eligibility with ready asset metadata. It did not time object downloads or production network latency.

## Verification record

The isolated controller used PostgreSQL 18.6 on a random loopback port with run-specific names, temporary storage and an empty-database identity check. It replayed all 13 checked SQL files, registered their checksums in the disposable ledger, verified status and cloned a separate database per suite. Local Redis, S3-compatible storage and mail fixtures handled external dependencies. The production build used a read-only disposable database connection. No real mail or cloud traffic was used for application tests.

The old D1 and CMS controllers expect eight or nine migrations. Their existing assertions remain the default. The two integration scripts now support `G3_SCHEMA_VERIFY=1` on a test-only database. The additional guard checks the runtime and admin endpoints, rejects the development port, requires the run-bound database, compares all 13 successful ledger entries against migration bytes and requires an empty Prisma diff before seeding. These suites simulate session lookup for direct service probes. The separate Chromium suite uses real password and TOTP authentication.

| Gate | Observed result |
| --- | --- |
| Frozen install and Prisma | Passed clean pnpm 11.1.2 frozen install, Prisma 7.10.1 generation, validation, ledger checks and both current-schema integration diffs. |
| Business rules | 8 groups passed. Tested 0, 1, 100, 1,234, 10,000 and 10,001 bps, malformed numbers, negative inputs, precision, caps, BIGINT maximum, fractional poisha, shipping equality and adjacent milliseconds. |
| Business integration | 13/13. Confirmed mixed and threshold-only deltas, normalized no-op, one winner under competing revisions, independent consent visibility and wording versions, denied roles, missing or stale proof, origin rules, real audit failure rollback, immutable history and migration recreation rolled back. |
| CMS integration | 14/14. Includes two-reference ordering, nonoverlapping keyset pages, draft product rejection on publish, 50-row public cap, ≤8 SELECT assertion, inactive category omission, cover ownership, authorization, audit rollback, corrupt storage denial, worker interruption and recovery. |
| Inventory concurrency | 13/13 receiving and 13/13 correction and administration. Restricted runtime role, concurrent keys, revision races, ledger denial, overflow rejection, lock timeout, lost-response recovery, reservations and paging. |
| G2-A | 28/28 invitation cases including actual worker startup, two CLI processes, isolated delivery, unsafe configuration, expiry, revocation, retries, abandoned lease and terminal failure. |
| G2-B | 7/7 shared-limit groups on two processes including concurrent TOTP, forged headers, identity limits, staff thresholds, outage, reconnect and timed recovery. The previous production TLS evidence is retained separately. |
| Chromium | 8/8 groups. Four roles, native MFA, category and product publication, verified images, inventory, order acknowledgement, CMS publication and privacy, settings reload, governance revocation and stale MFA. The offer test observed BDT 123.40 on BDT 1,000 for 12.34%, stored 1,234, and preserved .789Z and .456Z boundaries after a name-only edit. |
| Other verification | 15 standalone suites including business rules, CMS, inventory, catalogue, product views, order, media, invitation and onboarding checks passed. A custom-format restore matched all 31 fixture tables. |
| Quality and dependencies | TypeScript no-emit, ESLint with zero warnings, Next 16.4.5 production build (13.481 s), Git whitespace and new-file checks passed. pnpm full and production audits returned no advisories for 705 and 293 dependencies respectively. These are scanner observations at test time. |

### Diagnostic corrections

An initial CMS SQL template interpolation typo failed transformation. TypeScript located it before integration. A test-only type import then failed because this checkout lacks pg declarations. It was replaced with the narrow query interface actually used. A separate dense-fixture wrapper initially omitted a finally block and stopped at parsing. The corrected fixture and application passed. Four static UI scripts initially ran with the incompatible React Server Components export condition, while the server-only onboarding script initially lacked it. The UI checks passed with normal Node exports and onboarding passed with `--conditions=react-server`. No assertion was removed.

## Preservation and remaining risks

- Read-only repeatable snapshots on the verified development database covered all 31 tables, 11 populated. Sorted table names, counts and SHA-256 row fingerprints produced the same aggregate before and after, `399b4206f5451fb0e628974e4901588773e61f9fd8d6fd14e00fa3481ea8fcbf`. All 13 completed migration checksums matched Git, disk and ledger. No development writes.
- Of 249 initial files, 239 retained their bytes, including `next-env.d.ts`, the five G1 reports, the G2-A and G2-B reports, the F deployment runbook and F1 acceptance report. The eight unrelated working-tree changes remain excluded. All 243 source paths in the isolated test manifest match the final files.
- P04 remains open. The invitation and mailbox delivery paths still hold the shared governance lock during the bounded mail call. Passing worker tests do not establish acceptable contention under delayed delivery. A separate design must specify claim fencing, stable deduplication, uncertain acceptance, revocation during dispatch and retry recovery, then measure delayed sends against concurrent governance writes.
- Other open G1 performance items include P02 image buffering and repeated hashing, P03 duplicate authorization reads, P05 audit-history index qualification and P06 sequential reconciliation leases and tombstone growth. CMS selector limits, broad search scans, production pool sizing and remote latency still require qualification. The separate F04 catalogue selector and G01 event taxonomy are outside the four workstreams. No CDN, storefront, cloud, provider or authentication changes were made.
- Local measurements cover a single machine. No production load, managed pooler, physical-device or live deployment verification was performed. The wider G1 operational and G2 release prerequisites remain in force.

## Exact G3 change manifest

Ten existing files changed and two files were added. The new files are the schema guard and this report.

```text
.gitattributes
prisma/schema.prisma
scripts/verify-business-integration.ts
scripts/verify-business-rules.ts
scripts/verify-cms-integration.ts
scripts/verify-g3-schema.ts
src/app/admin/business-form.tsx
src/app/admin/business-view.tsx
src/lib/admin-business.ts
src/lib/admin-cms.ts
src/lib/business-rules.ts
docs/audit/task-010-g3-database-performance-remediation.md
```

## Scratch cleanup

The run-owned PostgreSQL, S3-compatible fixture and Redis containers were removed. Two newly downloaded image references were removed after ownership and usage checks. The isolated installation, generated client, test builds and temporary caches were released. Only local evidence and the external verification harnesses remain in the G3 scratch root. No credential handoff files or persistent fixture accounts remain. No G4 work was started.
