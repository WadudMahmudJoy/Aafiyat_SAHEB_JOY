# Task 010-G4-B | Worker reliability and scalability

**G4-B acceptance PASS on disposable infrastructure.**

Baseline main at `0e20f8f4bfcfbc2b7e8e73a50b26b532b5f0d2bb`. Scope covers G1 P04 and P06 following G2-A, G2-B, G3 and G4-A. Production readiness **HOLD**.

## P04 | Mail delivery

Both send paths previously retained PostgreSQL advisory lock (88009,1) and row locks while waiting for the local HTTP sink. Its two-second timeout could consume the entire governance lock budget. The revised paths use short transactions to claim, check immediately before dispatch and settle. HTTP runs outside those transactions. The same local-only endpoint validation, two-second deadline, redirect denial, bounded receipt parsing and hash-only receipt storage apply.

### Local measurements

Loopback sink, disposable PostgreSQL 18.6, native Owner password/TOTP and an unrelated staff session revocation through changeStaff. At sink entry the harness timed a competing advisory-lock acquisition and the governance operation. A second run measured elapsed time from the advisory lock call returning through transaction completion using a client observer on each version. These are individual observations in milliseconds, including client scheduling and commit overhead.

| 450 ms sink delay | Baseline | Revised |
|---|---:|---:|
| Invitation lock intervals, transaction order | 12.89, 481.11 | 15.36, 3.62, 6.89 |
| Mailbox lock intervals | 20.51, 476.26 | 20.79, 8.56, 12.13 |
| Competing lock wait during invitation | 452.57 | 0.78 |
| Competing lock wait during mailbox | 469.57 | 0.58 |
| Staff revocation during invitation | 469.15 | 32.32 |
| Staff revocation during mailbox | 485.79 | 21.60 |

Four concurrent service calls for distinct invitations with 250 ms responses completed in 1,114.16 / 336.21 ms (3.59 / 11.90 invitations per second). A single CLI still processes a bounded batch sequentially. Concurrency here represents multiple callers.

### Ownership, recovery and limits

- Invitations retain the transactional claim audit, fresh UUID lease for 30 seconds, encrypted payload, five-attempt ceiling and exponential retry schedule (60, 120, 240 and 480 seconds after failed attempts one through four). Claim selection requires more than five seconds to expiry. Locked preflight requires the same sending lease, more than three seconds on lease and invitation, and pending state. Dispatch decrypts and verifies the secret in memory. The stable invitation UUID identifies the message across retries.
- Completion locks the current row under the governance lock and checks state, lease identity and time. Only the live owner can finalize. The existing expiry path preserves an accepted receipt across natural expiry. Revocation, supersession or lost ownership fences the completion. It records only an accepted_stale or unconfirmed_stale audit outcome and leaves the current row to its owner. Delivery and its ordinary completion audit commit together.
- Mailbox requests commit a single-use challenge UUID, verifier, expiry and issuance budget. Only the issuing request holds the raw code. Preflight and completion independently rebind the capability to the eligible invitation and live attempt and check challenge ownership, pending state, invalidation and consumption. A late receipt cannot re-enable an invalidated code. An unconfirmed response fails closed. A crash can leave a pending challenge that cannot verify. A fresh permitted request invalidates it and creates a new code under the existing cooldown and attempt limits. No background replay of a raw code is required.
- Revocation or expiry can race the interval after preflight, including a paused process. A recipient may receive already-invalid mail. Eligibility is enforced again at use. Provider acceptance is distinct from recipient receipt. A timeout, process death or failed audit commit can leave provider acceptance unknown. The sink and any future provider must deduplicate by stable message ID across the retry horizon. Duplicate external sends remain possible without that contract. Exhaustion removes retry material. An operator must reconcile uncertain outcomes before reissue.
- A real CLI process was terminated after the sink observed acceptance and before it returned a response. A live lease excluded peers. Expiring it on the fixture enabled recovery using the same ID. Replacing an in-flight lease in a separate probe preserved the new owner after the old response. The tests also pause accepted mail, revoke through the authorized service before releasing the response and check terminal state and sanitized audit evidence.

## P06 | Product and CMS reconciliation

The old workers leased up to 100 rows for one minute and processed one at a time. Retained tombstones competed directly with pending cleanup every minute. Both scripts now share a bounded worker. A short SKIP LOCKED transaction reserves up to 75 due cleanup jobs, fills remaining capacity with due tombstones, then lends spare capacity back to cleanup. Each invocation holds at most 100 IDs and parent references and runs at most four object operations concurrently. Jobs use a per-batch random ownership token and database-clock expiry.

Between waves, after 20 seconds, the worker extends only unstarted rows still owned under an unexpired lease. The asset services lock parent then asset, check ownership, grace and references, establish the irreversible deletion state before I/O, and fence completion. A separate conditional update clears the matching claim and schedules a successful tombstone for another sweep after 24 hours. A failure leaves the row eligible after the lease expires and sets a failing exit status after the batch. No tombstone is purged. Late writes have no proven upper bound. Recurrence plus scheduler delay determines cleanup latency. Long pauses can still cause a repeated idempotent DELETE after lease loss or interruption. Immutable keys and terminal state prevent reassignment. A failed final schedule update may trigger an earlier repeat.

### Local queue measurements

Real CLI processes against an HTTP DELETE fixture. Times include process startup. Dispatch p50 uses the middle observed request by arrival order. Peak RSS is child process maxRSS converted from KiB, CPU is user plus system seconds. Throughput counts observed distinct DELETE requests per wall second. Completion counts are reported separately.

| Workload | Versions | Seconds | DELETE/s | Middle dispatch s | Peak RSS MiB | CPU s |
|---|---|---:|---:|---:|---:|---:|
| 35 ms, mixed | Before | 7.20 | 13.88 | 4.61 | 270.38 | 2.42 |
| 35 ms, mixed | After | 3.69 | 27.07 | 2.79 | 270.70 | 2.45 |
| 620 ms, slow | Before | 62.04 | 1.52 | 31.96 | 256.71 | 2.84 |
| 620 ms, slow | After | 18.28 | 5.47 | 9.74 | 256.86 | 2.80 |

With 5,000 due tombstones and 100 pending deletions, both versions issued 100 unique calls. The baseline advanced three pending deletions and revisited 97 tombstones. The new scheduler advanced 75 pending deletions and revisited 25 tombstones. With 100 fresh slow jobs and previous rows deferred, the baseline attempted 94, finalized 93 and exited with failure. The revised worker completed all 100 with four concurrent calls. A four-object HTTP 403 outage produced a failed exit and retained work. After fixture lease expiry all four recovered. A 940 ms delay run completed 100 unique calls in 26.60 seconds.

A 2,500 ms delay run crossed the original lease boundary. At 31 seconds, 56 pending rows had more than 40 seconds of lease remaining. All 100 distinct paths completed once in 65.40 seconds, with cleared ownership and scheduled recurrence beyond 23 hours. The CMS worker also finished 100 distinct 40 ms deletes in 3.87 seconds with a peak of four in flight, middle dispatch at 2.84 seconds, 272.25 MiB peak RSS and 2.78 CPU seconds. Timings use local synthetic storage. Observed peak memory was similar, with modest increases. The bounds apply per invocation and multiple scheduled processes multiply load.

### Index and retention assessment

EXPLAIN ANALYZE with buffers on the candidate selection, 75 rows maximum. After 100 deferred tombstones, fixtures added 5,000 and then 45,000 more due tombstones. At 5k / 50k due rows the product sweep used the existing reconcile_after and ID index in 0.116 / 0.116 ms. The empty primary queue used the state and delete-after index in 0.023 / 0.030 ms. The CMS sweep used its reconcile_after and ID index in 0.140 / 0.127 ms. Empty CMS cleanup scanned 241 / 2,286 shared hit blocks in 1.356 / 9.805 ms. That scan grows with history. At the measured scale it contributes little to scheduled runtime. Reassess a partial due-work index as CMS volume grows. No schema change was needed.

Schedule enough runs to cover incoming cleanup plus retained objects. With continuous contention at least 25 sweep slots per full batch are reserved when due, so 50,000 due tombstones can require 2,000 passes. The 24-hour delay is an eligibility floor. Monitor oldest due age by queue, claim expiry, provider failures and storage request volume. Keep evidence, references, pending work and immutable keys. Only a separately proven upper bound on late writes and a reviewed retention policy could justify purging tombstones.

## Verification

All test writes used disposable databases. The harness asserted empty PostgreSQL 18.6 instances on random loopback ports, replayed the 13 historical SQL files with checksum verification and recorded their migration history, then applied migration 14 and checked status on each current-schema clone. The invitation and onboarding suites use the existing guarded current-schema verification branch, including exact checksums and Prisma schema diff. Their historical guard remains for the earlier controllers. The G2-B rate-limit suite exercised the same application code on a separate clone at its pinned 13-migration baseline. Test delivery used only loopback sinks with synthetic credentials and addresses.

- Restricted-role media publishing passed 25 cases. The proxy barrier now waits for two distinct database claims because two requests may originate from one worker. It still checks separate processes, all 150 live reservations and all 150 completed rows, plus exactly 150 unique DELETE paths. Cases cover killed workers, stale lease rejection, referenced assets, storage failure, late writes and progress.
- Staff onboarding and activation passed 36 cases including revocation while the provider response was paused, code replacement, expiry, replay, scoped enrollment, process termination, activation rollback, MFA and session revocation. Governance passed 14 cases. CMS passed 14 including killed-worker recovery and live-object protection. Business rules passed 13.
- The supplemental timeout sink recorded the message ID but delayed confirmation beyond two seconds. Invitation retry honored backoff and reused the ID. The unconfirmed mailbox challenge was invalidated and immediate reissue was denied. The first scratch timeout harness had a duplicate local function name and stopped at transpilation. Renaming that helper allowed the test to run.
- Frozen installation, Prisma generation and validation, TypeScript with incremental output disabled, and ESLint with zero-warning allowance passed. Full and production pnpm audits exited 0 with zero advisories reported across dependency totals of 705 and 293. Coverage depends on the available advisory data.
- Invitation integration passed 29 checks including independent CLI processes, delayed revocation, expired lease recovery, actual provider confirmation followed by audit rollback and same-ID retry, expiration during finalization and bounded attempts. Both inventory suites passed 13 cases each. The integrated browser passed eight groups covering four roles, native login, product and CMS publication, stock, orders, settings, offers and session revocation. Onboarding and activation used service and HTTP integration checks.
- The distributed rate limiter passed seven groups including two-process thresholds, proxy validation, outage, reconnection and expiry. The production build completed in 13.2 seconds with read-only disposable database settings. A disposable dump and restore matched all 31 tables. Gitleaks 8.28.0 scanned all nine changed files with redaction. Git whitespace checks include the two new files.

## Preservation and cleanup

All 248 tested files matched the isolated copy. The read-only, repeatable-read development snapshot matched all 31 fingerprints including 11 populated tables. Aggregate SHA-256 `399b4206f5451fb0e628974e4901588773e61f9fd8d6fd14e00fa3481ea8fcbf`. All 14 migration files matched Git bytes and all 13 applied development checksums matched disk. Migration 14 remains unapplied on development. This task added no migrations.

The eight excluded changes matched their original hashes (next-env.d.ts, five G1 reports and both F deployment and acceptance documents). The temporary install, PostgreSQL and object-store containers, Redis and test-only image references were released. The runners and local evidence remain under `D:/g4b-0e20f8f4`. See before.log and after.log for timings, old.log and new.log for lock and recovery observations, lease.log and cms.log for workload plans, uncertain-fixed.log for timeout handling, g4b-results.json for suite outcomes, and pre.txt and post.txt for preservation. No production deployment or real mail was performed.

## Final publication checkpoint

Reviewed the nine approved paths against main at 0e20f8f4. The eight implementation and test files matched the isolated test snapshot. All ten retained suites passed. The acceptance barriers verified revocation during both mail flows. The restricted two-worker test required two claim IDs, 150 total DELETE requests and 150 distinct paths. The 65.40-second run verified renewal beyond the initial lease and 100 distinct completed deletes.

The checkpoint read-only snapshot matched the original 31-table aggregate and 13 applied migration checksums. All 14 SQL files matched the baseline byte for byte. All eight excluded files matched their original hashes. The disposable containers and temporary workspace were absent. Fresh full and production dependency audits reported zero advisories. Production readiness remains HOLD pending provider deduplication guarantees, queue capacity planning and operational validation.

## Exact changed paths

- `docs/audit/task-010-g4b-worker-reliability-remediation.md`
- `scripts/reconcile-content.ts`
- `scripts/reconcile-media.ts`
- `scripts/verify-invitations-integration.ts`
- `scripts/verify-media-publishing.ts`
- `scripts/verify-staff-onboarding.ts`
- `src/lib/invitation-delivery.ts`
- `src/lib/reconciliation.ts`
- `src/lib/staff-onboarding.ts`
