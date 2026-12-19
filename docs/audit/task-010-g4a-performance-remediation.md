# Task 010-G4-A | Media, authorization and audit history

**Acceptance PASS for P02, P03 and P05 on disposable infrastructure. Production readiness HOLD.**

Reviewed the five G1 reports and G2-A, G2-B and G3 remediation reports. The baseline is main at `983cd423b7ddb9d6c7934e9e60d54082d1751020`. Measurements below are local observations on Windows with PostgreSQL 18.6. No cloud changes, deployment, commit or push.

## P02 | Verified media delivery

The previous path built an SDK client for every operation, copied each chunk, concatenated the copies and hashed the result. Upload verification hashed the local encoding again. Even a 120 px private tile sent the full object.

The new storage module validates configuration on use and reuses one client per loaded module until configuration changes. The connection timeout is 3 s, the request timeout is 10 s and the GET deadline includes the body. It hashes chunks as they arrive, checks WebP type, expected length, the 8 MiB bound and the digest, and destroys streams on exit. Conditional PUT conflicts still require fresh readback. Upload verification compares the streamed digest with the encoder's hash without retaining another object. Client delivery holds a bounded verified original until integrity is known. Response construction still isolates callers. Sending unverified prefixes would break the corruption guarantee.

Each product or CMS request independently checks its current access and association or publication rules. Only overlapping reads with matching storage configuration, key, hash and size share work. The last cancellation stops upstream work. No settled source cache. Private catalogue covers use `?size=cover`, fit inside 240 px without enlargement, and reuse up to 32 derivatives of at most 64 KiB each only after fresh source verification. Public responses and full previews retain their original semantics. Images remain private/no-store with nosniff and sandbox restrictions. Upload signature, size, dimensions, pixel count, single-frame and re-encoding checks remain in place.

### Request measurements

The probe used fresh randomized 2048 square JPEG input per version, real SQL and the SDK with a loopback object server. Encoded sizes were 2,925,158 and 2,925,316 bytes. Ten batches per case, median duration and median per-batch peak increase in MiB. Memory was sampled at 1 ms and completion relative to a forced-GC starting sample. GET totals also indicate full object hash passes. The private case includes native login session checks.

| Case | GETs before / after | ms before / after | Array buffers before / after | RSS before / after |
|---|---:|---:|---:|---:|
| Single public | 10 / 10 | 14.74 / 10.94 | 1.81 / 11.16 | 0.15 / 7.81 |
| Four concurrent, same public asset | 40 / 11 | 41.52 / 13.95 | 54.86 / 30.70 | 53.86 / 30.44 |
| Single private tile | 10 / 10 | 18.97 / 18.32 | 8.24 / 2.79 | 0.07 / 0.59 |

The tile sent 12,478 bytes after optimization. The first resize took 142.67 ms end to end. Sequential reads still pay full storage bandwidth. Coalescing depends on overlap and process placement. Median encode time over five runs was 524.97 / 525.83 ms. A separate 25-pass 8 MiB digest averaged 4.00 / 3.62 ms per pass. The savings come from fewer passes and copies. No encoder speedup claimed.

### Single-read memory investigation

The initial public sample increased. Its baseline buffer delta was smaller than one body, so the delta cannot measure total allocation. The original run mixed SQL, HTTP fixture, SDK, response consumption and other native allocations. Sampling can miss synchronous work, and GC and RSS reuse affect the starting point. The exact contribution of each remains unknown.

To test for a material regression, `same-size.cjs` ran the baseline storage source from Git and the current source in separate Node processes against identical deterministic 3,138,124-byte WebP content, including the respective digest and Response paths, without SQL. Two pairs, 35 sequential GETs per process, five warmups excluded, two forced collections separated by an event-loop turn before each sample. Medians follow.

| Pair | ms before / after | Peak buffer growth MiB | Absolute sampled peak buffers MiB | Absolute sampled peak RSS MiB |
|---|---:|---:|---:|---:|
| 1 | 9.39 / 7.12 | 20.95 / 14.96 | 71.06 / 65.07 | 179.11 / 172.58 |
| 2 | 9.55 / 7.46 | 20.95 / 14.96 | 71.06 / 65.07 | 179.03 / 172.37 |

Median pre-request buffers were 50.11 MiB in all four processes. The reduction is consistent with eliminating two full-body copies. A separate identical 7,060,316-byte WebP probe (two warmups, ten measured cycles) gave the following medians.

| Operation | ms before / after | Buffer growth MiB | RSS growth MiB |
|---|---:|---:|---:|
| PUT and independent GET verification | 32.15 / 22.97 | 20.80 / 1.69 | 19.53 / 0.05 |
| Sequential verified read and Response | 21.07 / 14.76 | 47.13 / 33.67 | 40.86 / 27.80 |

No repeatable material storage-path regression was found. The initial full-route observation remains a monitoring item. These samples do not establish production peak memory. Budget for up to 32 distinct pending originals per module (256 MiB at the size limit), response copies, native Sharp memory and waiting uploads. Excess distinct reads fail closed. Native image work admits two tasks plus 24 waiting per module. Validate actual process limits and cold tile latency under representative traffic before release.

## P03 | Request-local authorization

Order staff previously retried the full guard after a denied catalogue permission. Entry now evaluates the same two possible grants in one check. The directory reuses the dashboard's server-authorized principal. The composed staff read verifies Owner status before invoking the private invitation query. Standalone invitation access still checks independently. The page waits for both results and an invitation query error now fails the combined read. No principal travels from the client or through a cross-request cache. Current membership, session identity, expiry, cutoff, MFA freshness and transaction-time rechecks remain enforced. A read authorized before a concurrent revocation can complete. Subsequent requests must reauthorize.

Instrumented pg Client SELECT calls on disposable native password/TOTP sessions, one warmup plus ten trials per operation. All ten counts were stable. Times are median server function durations.

| Operation | SELECTs before / after | ms before / after |
|---|---:|---:|
| Owner entry | 7 / 7 | 5.62 / 5.82 |
| Order manager entry | 11 / 7 | 9.31 / 5.72 |
| Directory alone | 20 / 13 | 15.34 / 9.06 |
| Directory plus invitations | 28 / 14 | 20.19 / 10.72 |
| Small audit page including dashboard | 10 / 10 | 7.38 / 8.94 |

## P05 | Audit access paths

The history query joins actor and user, requests 21 rows, and pages by descending microsecond time and UUID. The existing entity and action indexes could not supply the default or actor order efficiently. Only active filters are now included using bound Prisma SQL fragments. The migration adds descending time/ID and actor plus descending time/ID indexes. Existing entity and action paths remain unchanged.

Disposable PostgreSQL EXPLAIN ANALYZE with BUFFERS, warmup plus median of three executions after ANALYZE. Synthetic rows used 1,000 actors, groups of ten tied timestamps, one offer.create per 13 events. Timings are SQL execution ms. Baseline uses optional predicates. Candidate runs use active predicates and the indicated indexes.

| Rows and query | Baseline | Global only | Both | Final access |
|---|---:|---:|---:|---|
| 20k global | 14.213 | 0.088 | 0.098 | Ordered index |
| 20k actor | 0.737 | 0.770 | 0.037 | Bitmap heap |
| 20k action | 0.089 | 0.085 | 0.091 | Existing action index |
| 1M global | 262.426 | 0.088 | 0.102 | Ordered index |
| 1M actor | 23.200 | 1.506 | 0.042 | Actor index |
| 1M action | 0.095 | 0.106 | 0.105 | Existing action index |

Global and actor scans initially read the table. At 1M rows the global-only plan discarded 19,974 rows for one actor page. With both indexes, global and actor shared hits fell from 12,525 and 12,472 to 157 and 30. No further action index justified. Rolled-back 1,000-row insert probes increased from 9.473 to 11.576 ms at 20k and 14.168 to 17.109 ms at 1M. The two indexes occupied 40,853,504 and 58,900,480 bytes at 1M after probes. Skew, cold caches, contention and managed storage may change these results.

Migration `20261219000000_audit_history_indexes` has SHA-256 `2896b303ae05a45689d272427a8797df43abc9cd417f144165b7c147ad5e7ff5` and LF enforcement. Standard index creation in one transaction blocks writes during construction. The two-second lock timeout bounds acquisition only. Plan a maintenance window, space and write-latency checks, and a populated staging rehearsal before any deployment. No development deployment.

## Verification and recovery

Evidence retained locally in `D:/g4a-983cd423`, including initial.log, after.log, transfer logs, same-size.log, plans.json, index.log, pre.txt, post.txt, tested.json, controller logs and suite JSON. The first template status assertion correctly detected migration 14 pending. The runner checked the exact 13 baseline checksums, then deployed and checked status on disposable current-schema clones. The historical invitation and rate-limit suites retained their exact 13-migration guards on independent clones. The other suites used 14. Current-schema integration checks verified the ledger against disk and Prisma diff exit 0.

The main controller recorded failure after 13 media checks because it connected as administrator while the lock test observes receiving_runtime. The restricted rerun completed before resumption. Its controller maps runtime to receiving_runtime. The competing connection assertion matches the baseline line exactly. The restricted results replace that failed suite and extend governance. All 246 tested files match the restricted snapshot. Only the two expanded test scripts differed from the first suite snapshot. The application and production build inputs match.

| Verification | Result |
|---|---|
| Restricted media publishing | 25 passed including separate waiting PIDs, publication race, private covers, corruption after cache warmup, discontinuation and competing workers. Service tests simulate session lookup. |
| Governance | 14 passed including native MFA, concurrent principals and revocation, anonymous denial, cutoff, tied filtered cursor pages, append-only protection and rollback. The settings fixture now changes the threshold by one paisa to exercise an actual update. |
| Media validation and stream | 8 validation checks passed. Loopback SDK test passed shared GET, cancellation, body isolation, conditional conflict, bad type/length/hash, truncation, deadline at 10,006 ms and recovery. Queue probe admitted 26, rejected one and recovered. |
| CMS and business | 14 and 13 passed including visibility, corruption, reconciliation and atomicity |
| Inventory | 13 receiving and 13 correction/read cases passed |
| G2-A and G2-B | 28 invitation cases including CLI processes, lease recovery and isolated mail. 7 distributed limiter groups including two processes, outage and expiry. Both passed. |
| Integrated browser | 8 groups passed including four native password/TOTP sessions, product and CMS uploads, publication, inventory, roles, revocation and stale MFA. Disposable dump and restore matched 31 tables. |
| Quality | Frozen install, Prisma generation and validation, TypeScript without incremental state, ESLint with zero warning allowance and production build passed. Build used disposable read-only DB settings and took 13.468 s. |
| Supply chain | pnpm audit full and production returned no reported advisories across 705 and 293 dependency totals respectively. Gitleaks 8.28.0 checked changed content with redaction. Scanner coverage is limited to detected patterns and available advisory data. |

## Preservation and cleanup

Repeatable-read, read-only snapshots on loopback aafiyat_dev matched across 31 tables, 11 populated. Aggregate SHA-256 `399b4206f5451fb0e628974e4901588773e61f9fd8d6fd14e00fa3481ea8fcbf`. All 13 finished ledger checksums match Git and disk. No development data writes. The original 251-file snapshot has 233 unchanged files, including next-env.d.ts, five G1 reports, both earlier deployment and acceptance documents, tsconfig.json and historical migrations.

Disposable PostgreSQL, object store, Redis, temporary installed workspaces and test listeners were released. Verified run labels and removed only the task Redis container and unused Redis and SeaweedFS image references acquired for testing. Evidence and runners remain outside the repository. No staged paths. Git whitespace checks passed.

## Publication checkpoint

At baseline 983cd423 the 21 paths matched the approved manifest. All 246 files in the final restricted test snapshot matched their recorded hashes. The retained restricted-role run passed 25 media cases and 14 governance cases. The original competing-lock assertion still observes two receiving_runtime backend connections. Current publication and membership checks precede media delivery, and a matching digest is required even for a warmed private cover.

A fresh read-only development snapshot matched all 31 table fingerprints and the exact 13-entry historical migration ledger. All eight excluded working-tree files matched their original bytes. Inspection found only retained evidence and runners in the task scratch directories. Both fresh dependency audits returned zero reported advisories.

The index migration was exercised on disposable PostgreSQL only. Schedule a write maintenance window before deployment. Confirm free disk space and rehearse index construction on staging at representative volume. The two-second lock timeout limits lock acquisition only. Writes can wait throughout both builds until the transaction commits. Production readiness remains HOLD.

## Exact task manifest

18 modified and three new files. New paths are the migration SQL, stream verification and this report.

- `.gitattributes`
- `docs/audit/task-010-g4a-performance-remediation.md`
- `prisma/migrations/20261219000000_audit_history_indexes/migration.sql`
- `prisma/schema.prisma`
- `scripts/verify-g3-schema.ts`
- `scripts/verify-governance-integration.ts`
- `scripts/verify-media-publishing.ts`
- `scripts/verify-media-stream.ts`
- `src/app/admin/products/product-cover.tsx`
- `src/app/admin/staff/invitations.tsx`
- `src/app/admin/staff/page.tsx`
- `src/lib/admin-authorization.ts`
- `src/lib/admin-catalog-controls.ts`
- `src/lib/admin-cms.ts`
- `src/lib/admin-dashboard.ts`
- `src/lib/admin-entry.ts`
- `src/lib/admin-governance.ts`
- `src/lib/admin-invitations.ts`
- `src/lib/media-response.ts`
- `src/lib/media-storage.ts`
- `src/lib/media-validation.ts`
