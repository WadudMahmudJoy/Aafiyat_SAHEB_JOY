# 010-G2-A · Dependency remediation and invitation delivery

18–19 December 2026 · baseline `2fc3d958f76dc9905eaf9513827fcd80a8ec3be7`

## Final acceptance review · 19 December 2026

**G2-A acceptance · PASS. Production readiness · HOLD.** The isolated Owner suite and verified manual cleanup closed both original acceptance blockers. Production release still depends on the outstanding G1 gates listed below.

### Publication checkpoint

The only item left in the task scratch root after manual cleanup was the ordinary `evidence` directory. All 18 retained files were present, nonempty and consistent with the previous inventory. JSON files parsed successfully. The review checked suite outcomes, migration and preservation records, the advisory inventory, browser results, scanner findings, worker interruption logs and Owner results. No separate signed evidence manifest was available.

The five implementation files matched the tested versions byte for byte. All 245 files recorded before the report was created matched the closing hashes. This includes the unchanged Owner bootstrap, MFA, authorization and test guards. The checkpoint retained the test results below and repeated the full and production pnpm audits. Both returned empty advisory maps across 703 and 291 coordinates respectively. Fresh read-only development checks matched the original aggregate across all 31 tables and verified all 13 finished migration checksums against disk and Git.

The six-file manifest below defines the entire publication scope. The five G1 reports and both earlier operational reports remain local. The pre-existing change to `next-env.d.ts` remains unstaged. No local evidence files, database snapshots, credentials or generated artifacts are included.

### Owner enrollment · PASS

The first run treated the fixed loopback guard as an obstacle to dynamic verification. A separate Linux network namespace supports the same local contract without any change to application policy. After a frozen install and Prisma generation, the fixture disconnected the Node container from the bridge and verified its only interface was loopback. PostgreSQL 18.6 shared that private namespace, with no port published, no external networks, no host bind mounts and only tmpfs storage for the database and working copy. Before replaying SQL, the harness checked both run labels, a unique cluster name, server version 180006 and an empty public schema. It matched all 13 SQL hashes against Git and the development ledger. The database name and port were local to that namespace. No host database connection was available to the test.

The unchanged `scripts/verify-owner-bootstrap.ts` ran with Node 24.14.0, react-server conditions and tsx. **21 passed, zero failed, zero skipped.** The test exercised actual `verifyLocalOwnerDatabase` and `auth.ts` checks, with no environment substitution after connection or policy exceptions.

- Provisioned one inactive synthetic Owner. Existing account collision, duplicate Owner creation, anonymous access, other identities, public signup, public enrollment and incorrect passwords were rejected.
- Concurrent setup produced one pending factor. Resume returned the same unverified factor only with the current password. Enrollment TOTP conferred no login proof. Verified factors could no longer be retrieved or replaced.
- Fresh password and TOTP login produced activation evidence. Missing or stale proof, a competing Owner and non-Owner requests failed. Concurrent activation had one winner. Old cookies and an outstanding challenge failed to grant access. The activated Owner received the expected permissions.
- The suite restored its eleven table fingerprints. Both run-owned containers and the downloaded Node image were removed. The noninteractive viewer rejection passed. The interactive Windows viewer timeout in G1 Q02 remains a separate unverified control.

### Fresh gates and focused review

| Gate | Final observation |
|---|---|
| Dependency audit | Full and production pnpm audits exited 0 with empty advisory maps. Eight HTTP 200 OSV responses covered all 703 coordinates without further pages or matches. |
| Governance | 12/12 passed on a separate PostgreSQL 18.6 clone, including real password/TOTP login, authorization cutoff, revocation and rollback. |
| Invitation worker | 28/28 passed on another clone, including actual worker process startup, sink delivery, competing claims, retry limits, expiry, configuration rejection and sanitized output. |
| Static and build | TypeScript with incremental output disabled and ESLint with zero warnings exited 0. Next production build exited 0 in 8.883 s with a migrated disposable database and read-only connection. Both staged and unstaged Git whitespace checks passed. |
| Preservation | The final pre/post snapshots matched each other and the original aggregate shown below across 31 tables. All 13 finished checksums matched Git and disk. All 245 non-report files matched their G2-A closing hashes, including the unrelated changes. Local HEAD and live main remained at the recorded commit. |

Reviewed the complete five-file implementation diff and the existing report. The six direct patch changes are aligned. The only override targets Prisma config 7.10.1. No audit exclusions or alternative package sources were added. The lock records the [Smithy custom logger redaction warning](https://github.com/aws/aws-sdk-js-v3/issues/8393) for the existing 3.37.0 package. `src/lib/media-storage.ts:4` supplies no custom logger. Reassess before enabling one. No claim about external instrumentation or historic deployments.

The worker uses the existing server-only service, bounded attempts, result-only logging, nonzero failure status and disconnect in finally. Tests use Node directly with fixed arguments, a temporary local sink file, synthetic credentials and output checks. No authentication or SQL policy changed. No new release blocker was identified in the reviewed diff. Earlier provider, operational, runtime patching and other G1 release gates remain open. No G2-B work was performed.

### Scratch disposition · PASS

Automatic execution policy blocked the original cleanup. Before manual removal, all 1,932 junctions resolved within the disposable application copy. The operator completed the inventory-guarded cleanup. The checkpoint independently confirmed the application copy, scan copy, compilation caches, helpers and temporary logs were gone. The evidence directory remains outside Git.

## Original G2-A run · 18 December 2026

The first run established the dependency and worker results below. The final review above records the later Owner and cleanup checks. The five referenced G1 reports are local historical records.

## Scope against G1

Read all five historical reports before editing. Security (`task-010-g1-security-audit.md`) S01 High concerns `package.json:15–40` and the lock. G1 linked 21 advisories to installed coordinates, including a vendor Critical on Windows, and observed Next SecurityFatalError on build and fresh servers. Functional (`task-010-g1-functional-audit.md`) F01 High affected `scripts/deliver-admin-invitations.ts:6–12`, `package.json:1–14` and the invocation in `docs/task-010-e2a-staff-invitations-verification.md:47`. The CLI stopped before processing any work. The roadmap (`task-010-g1-remediation-roadmap.md`) separates dependency fixes from worker recovery. This explicit G2-A request covers S01 package remediation and F01 only. No later workstream was started.

Performance (`task-010-g1-performance-audit.md`) P04 still applies. The worker holds a shared governance lock during local HTTP delivery. Cloud plan (`task-010-g1-cloud-architecture-plan.md`) and O02 still require production mail design and commissioning. S02 throttling, S05 Node and database patch baselines, Q01 historical controllers, Q02 native viewer, D01 migration checkout consistency, F02 percentage semantics and the rest of G1 retain their existing release gates.

## Advisory evidence

`pnpm audit --json` and `pnpm audit --prod --json` were run before and after with pnpm 11.1.2. The public registry returned structured data on all four runs. No ignored advisories, severity filters, force fixes or suppression settings. Exit 1 before and 0 after for each. Cross-checked every lock package name and version with [OSV querybatch](https://google.github.io/osv.dev/api/post-v1-querybatch/) twice, eight successful HTTP 200 batches per snapshot, no pagination left. Only npm coordinates were submitted. Both sources returned the same baseline ID/version pairs. Their upstream data can overlap.

| Scan | Coordinates before → after | Before Critical / High / Moderate / Low | After matching rows |
|---|---:|---:|---:|
| pnpm full | 703 → 703 | 1 / 6 / 14 / 2 | 0 |
| pnpm production | 293 → 291 | 1 / 6 / 12 / 2 | 0 |
| OSV full | 703 → 703 | 23 affected pairs, 22 GHSA IDs | 0 |

All 21 distinct G1 IDs reproduced. The current feed also reports [CVE-2026-137201](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) twice for different semver majors. Total 23 advisory rows, 22 distinct IDs, 10 affected package/version pairs, nine package names. No remaining Critical or High matches in either feed at this run. These results cannot rule out unknown defects, delayed advisories, bundled copies, OS packages or exposure in a separately assembled production image.

D denotes direct, T transitive, P+D present in the production-mode graph and reachable through development dependencies, Dev development only. Production inclusion can follow optional peers and does not establish request reachability. All entries concern Node on Windows and Linux except the three Windows-only cross-spawn issues. Floor is the scanner's patched range for that line. After gives the selected remediation and the result of both full scans. Final two rows are new since G1.

| Official advisory | Vendor | Package | Graph | Before | Floor | After | Exposure before upgrade |
|---|---|---|---|---|---|---|---|
| [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) | Critical | cross-spawn | T · P+D | 7.0.6 | >=7.1.0 | 7.1.2 · clear | Windows batch arguments · toolchain |
| [GHSA-m6qr-m48x-3xhh](https://github.com/advisories/GHSA-m6qr-m48x-3xhh) | High | cross-spawn | T · P+D | 7.0.6 | >=7.1.0 | 7.1.2 · clear | Windows argument quoting · tooling |
| [GHSA-w3gc-668g-rf8f](https://github.com/advisories/GHSA-w3gc-668g-rf8f) | High | cross-spawn | T · P+D | 7.0.6 | >=7.1.1 | 7.1.2 · clear | Windows command parsing · tooling |
| [GHSA-ggr8-5vv4-36mx](https://github.com/advisories/GHSA-ggr8-5vv4-36mx) | High | deepmerge-ts | T · P+D | 7.1.5 | >=8.0.0 | 8.0.2 · clear | Recursive merge · Prisma config, no user graph |
| [GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw) | High | effect | T · P+D | 3.20.0 | >=3.22.1 | 3.22.1 · clear | TemplateLiteral regex · config only |
| [GHSA-333x-w4r6-6crp](https://github.com/advisories/GHSA-333x-w4r6-6crp) | Low | fast-uri | T · P+D | 3.1.8 | >=3.1.9 | 3.1.9 · clear | Suffix scheme · schema tooling |
| [GHSA-w74x-v6f9-j3xg](https://github.com/advisories/GHSA-w74x-v6f9-j3xg) | Moderate | fast-uri | T · P+D | 3.1.8 | >=3.1.9 | 3.1.9 · clear | Encoded scheme · schema tooling |
| [GHSA-wjr9-j795-jxcr](https://github.com/advisories/GHSA-wjr9-j795-jxcr) | Moderate | fast-uri | T · P+D | 3.1.8 | >=3.1.9 | 3.1.9 · clear | Host canonicalization · schema tooling |
| [GHSA-xhq7-xmqj-769h](https://github.com/advisories/GHSA-xhq7-xmqj-769h) | Low | fast-uri | T · P+D | 3.1.8 | >=3.1.9 | 3.1.9 · clear | Path equivalence · schema tooling |
| [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4) | Moderate | minimatch | T · Dev | 10.2.6 | >=11.0.8 | 11.0.13 · clear | Escape mismatch · lint inputs |
| [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) | Moderate | minimatch | T · Dev | 10.2.6 | >=11.0.1 | 11.0.13 · clear | Glob expansion · lint input |
| [GHSA-3f6p-5ww8-9rcr](https://github.com/advisories/GHSA-3f6p-5ww8-9rcr) | High | mysql2 | T · P+D | 3.15.3 | >=3.22.0 | 3.24.4 · clear | MySQL authentication downgrade · PG only |
| [GHSA-rgwj-5xj2-c3m3](https://github.com/advisories/GHSA-rgwj-5xj2-c3m3) | Moderate | mysql2 | T · P+D | 3.15.3 | >=3.23.1 | 3.24.4 · clear | Compressed response inflation · PG only |
| [GHSA-7qx7-33qx-rqx2](https://github.com/advisories/GHSA-7qx7-33qx-rqx2) | Moderate | next | D · P+D | 16.4.3 | >=16.4.5 | 16.4.5 · clear | SVG filtering · optimizer surface |
| [GHSA-f3mh-rxg3-f5g2](https://github.com/advisories/GHSA-f3mh-rxg3-f5g2) | Moderate | next | D · P+D | 16.4.3 | >=16.4.5 | 16.4.5 · clear | HttpOnly header · no Edge routes |
| [GHSA-mfr8-8qww-v76h](https://github.com/advisories/GHSA-mfr8-8qww-v76h) | Moderate | next | D · P+D | 16.4.3 | >=16.4.5 | 16.4.5 · clear | Root params via unstable_cache · unused |
| [GHSA-pc58-hwjq-p385](https://github.com/advisories/GHSA-pc58-hwjq-p385) | Moderate | next | D · P+D | 16.4.3 | >=16.4.5 | 16.4.5 · clear | Response forwarding · no proxy handler found |
| [GHSA-rhh4-g77r-r9qj](https://github.com/advisories/GHSA-rhh4-g77r-r9qj) | Moderate | next | D · P+D | 16.4.3 | >=16.4.5 | 16.4.5 · clear | Binary cache arguments · unused |
| [GHSA-vc7v-qv4w-wrv8](https://github.com/advisories/GHSA-vc7v-qv4w-wrv8) | Moderate | next | D · P+D | 16.4.3 | >=16.4.5 | 16.4.5 · clear | Nested cache metadata · unused |
| [GHSA-vvgp-ww4w-46vf](https://github.com/advisories/GHSA-vvgp-ww4w-46vf) | Moderate | next | D · P+D | 16.4.3 | >=16.4.5 | 16.4.5 · clear | Fallback shells · Cache Components off |
| [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) | High | zod | D · P+D | 4.6.5 | >=4.6.6 | 4.6.7 · clear | Collection memory · reachable validator, bounded fields |
| [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) | Moderate | semver | T · P+D | 6.3.1 | >=6.3.2 | 6.3.2 · clear | Range parsing · dependency metadata |
| [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) | Moderate | semver | T · P+D | 7.8.5 | >=7.8.6 | 7.8.6 · clear | Range parsing · dependency metadata |

### Exposure and version choices

- **Windows Critical** [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) affects untrusted arguments passed through Windows batch execution. Windows development, this Windows Codex host and Windows CI can invoke affected tooling, including ESLint and Prisma via foreground-child. No request-to-spawn path or evidence of prior exploitation was established. Treat untrusted branches, command names and arguments as hostile. Use fixed executables and argument arrays, isolated runners, no secrets for untrusted jobs. Linux CI and Linux containers lack the affected Windows command interpreter path. Keep the patched graph there too. The combined 7.x floor is 7.1.1. [7.1.2](https://github.com/moxystudio/node-cross-spawn/releases/tag/v7.1.2) includes a PATH batch compatibility fix. No offensive command test was needed.
- **Framework** · Next and eslint-config-next 16.4.3 → [16.4.5](https://github.com/vercel/next.js/releases/tag/v16.4.5) together. React and React DOM stay 19.3.0 within framework peers. App source shows no Edge runtime selection, fetched-response proxy, use-cache functions or Cache Components opt-in. Custom media responses avoid direct reliance on the optimizer, but its framework endpoint must still be treated as exposed. No assumption of CDN protection.
- **Database** · Prisma CLI, client and adapter-pg 7.10.0 → [7.10.1](https://github.com/prisma/prisma/releases/tag/7.10.1) together. Upstream changes bring deepmerge-ts 8 and mysql2 3.24.4. PG 8.23.1 remains the only application driver. Neither MySQL protocol issue has a configured database path. Prisma config merges local data. fast-uri arrives through Ajv and Prisma development tools, with no observed app-controlled schema or access decision. Updated compatible 3.x.
- **Only override** · `@prisma/config@7.10.1>effect` in `pnpm-workspace.yaml`. The installed parent pins 3.20.0 exactly. [3.22.1](https://github.com/advisories/GHSA-7589-6fvf-x4pw) fixes the regex issue within major 3. Config code uses Either, Function and Schema structures with no observed vulnerable TemplateLiteral call. Confirmed actual resolution plus config load, generation, validation, migration metadata and database integration. Remove once upstream resolves a patched version and repeat these checks.
- **Validation** · direct Zod 4.6.5 → [4.6.7](https://github.com/colinhacks/zod/releases/tag/v4.6.7). The 4.6.6 direct-only trial left vulnerable 4.6.5 under Better Auth. Refreshing the transitive resolutions and matching the pin left one Zod version. The new collection checks reject oversized constrained input before element traversal where applicable. Email validation is reachable. No specific oversized constrained collection exploit was established.
- **Toolchain** · typescript-eslint 8.71.1 → 8.76.0 within the Next ESLint range permits the patched minimatch major through its upstream parser. No forced major under an incompatible parent. The separate 3.1.5 line had no feed match. Glob handling is principally a lint input risk. Both semver lines were patched in-major. Next/Babel and Sharp parse version metadata, with no application feature accepting arbitrary version ranges. No peer conflict observed.
- **Kept pinned** · Better Auth and auth CLI 1.7.7, AWS S3 SDK 3.1158.0, Sharp 0.35.5, TypeScript 6.0.3, tsx 4.23.15, dotenv 18.0.6 and remaining unaffected direct packages. Resolution warned about unsupported ESLint 9.39.5 and deprecated @smithy/core 3.37.0. Track maintenance separately. No matching advisory for those versions in these scans.


## Worker behavior and evidence

`pnpm worker:invitations` runs the original command from the project root.

```sh
node --conditions=react-server --import tsx scripts/deliver-admin-invitations.ts
```

This command can write to its configured database. Use only a designated isolated target for verification. It requires the full tool install including tsx and dotenv, DATABASE_URL, BETTER_AUTH_URL, BETTER_AUTH_SECRET and an independent canonical 32-byte base64 ADMIN_INVITATION_ENCRYPTION_KEY. Set ADMIN_INVITATION_DELIVERY to `local-sink` and ADMIN_INVITATION_MAIL_SINK_URL to `http://127.0.0.1:<port>/messages` in nonproduction only. No keys or production provider are included.

The original command failed with exit 1 under Node 24.14.0 and tsx 4.23.15. The package has no ESM type declaration. esbuild emitted CommonJS and rejected both top-level awaits at lines 8 and 12 before any service call. An earlier scratch invocation using a Windows drive path as an import specifier was invalid and was discarded. The documented invocation reproduced F01 independently. No change to package module type or server-only boundaries was necessary.

The new async entry point loads dotenv before dynamic imports. Prisma reads the connection URL at module initialization. The delivery service also reaches Better Auth via admin-invitations. Initialization failures now produce a generic unavailable message. The worker emits status only, processes up to 20 iterations, stops on idle or infrastructure/configuration failure, and retains exit 1 if any attempt failed even when a later poll is idle. Delivered, expired and cancelled outcomes can continue. SIGINT and SIGTERM request a stop after the current operation. The client disconnects in finally. Disabled delivery exits nonzero and retains the service's existing expiry sweep. No HTTP worker route was added.

`scripts/verify-invitations-integration.ts` now launches the actual Node entry point under the existing isolated database checks. Four new cases use a disposable dotenv file holding local sink settings, generated in-memory credentials, a loopback HTTP sink, bounded child lifetime and a strict status-only allowlist for both output streams. They check these outcomes.

- Missing DB configuration, malformed key, unsafe URL, production mode and disabled delivery each returned 1. Valid empty polling returned 0. Separate probes verified the pnpm alias and the generic exit 1 on an unreachable loopback database.
- Two concurrent processes gave one successful send, one attempt and two idle exits. Revoked and expired rows received no mail. Decryption matched the sent token. A successful send populated receipt hash and delivery time and cleared ciphertext.
- A 503 produced a failed attempt with ciphertext retained, a future retry and no immediate re-send. A simulated abandoned claim recovered. Five forced-due failed sends reached attempts_exhausted, erased ciphertext and stopped. The existing service cases also covered unconfirmed responses, unsafe receipt contents, audit failure after confirmation, live lease exclusion, expiry at finalization and idempotent receipt recovery. The invitation suite observed 20 HTTP attempts and eight distinct accepted keys across all cases.
- On a separate Linux Node 24.14.0 fixture with isolated PostgreSQL 18.6 and two encrypted jobs, SIGTERM during the HTTP request let the first job finish and left the second queued. SIGKILL during the next send left a durable claim. Another process exited idle during the lease. After a real 31-second wait a fresh process sent using the same idempotency key. Both rows ended delivered with no lease or ciphertext.
- The transport remains bounded to loopback with redirects rejected, two-second timeout and 4096-byte receipt cap. AES-256-GCM with invitation ID binding, independent key, verifier comparison, hashed receipt, 30-second lease and five-attempt limit are unchanged. Provider acceptance followed by a crash can produce another HTTP attempt. Stable identity permits deduplication at the sink. Exactly-once delivery by a future provider is unproven.

## Authentication and regression evidence

Reviewed the installed Better Auth 1.7.7 implementation after dependency resolution. In `dist/api/routes/sign-in.mjs:316,332,353` Zod email parsing, password verification and session creation remain in sequence. `sign-up.mjs:145` honors disableSignUp. In `dist/plugins/two-factor/index.mjs:288–289` the pending-login session is deleted and newSession cleared. `verify-two-factor.mjs:26–41` consumes the challenge, creates a fresh session and handles optional trust. The TOTP plugin still checks factor verification and rotates the enrollment session. The installed Better Auth Prisma adapter resolves model operations via `db[model]` at call time. PrismaPg starts a transaction on its client with BEGIN and exposes rollback. This matters for `src/lib/staff-enrollment-scope.ts`, which binds operation-time access to the activation transaction.

Reviewed `auth.ts`, `session-mfa-proof.ts` and the Owner capability against that behavior. Proof requires the same request context, a consumed challenge, current verified factor, a matching newly issued session and authorization cutoff. No production hooks changed. Six additional disposable probes covered disabled signup and endpoint denial, trust-cookie denial, password-only denial, trust flag refusal, consumed challenge replay, fresh proof, sign-out, isolation of the Owner capability and the worker alias. Owner sessions authenticated with password and TOTP in service and browser tests. The first fixture could only test denial of the local Owner enable/get-URI branch. The private namespace test above subsequently verified success. It intentionally requires an inactive Owner on `127.0.0.1:55432/aafiyat_dev`. An active synthetic Owner and a concurrent unscoped request were denied on the disposable target. No development enrollment, URL substitution, policy bypass or real secret-viewer test was attempted. Positive staff enrollment and activation did run.

### Observed gates

Fresh archived source with the five changed tracked files and exact migration bytes, no development dotenv. A separate local controller verified loopback, run IDs, database identity, version 180006, empty initial schema and tmpfs. It replayed the 13 SHA-checked SQL files in order, recorded each as applied only on the disposable template and checked Prisma status and ledger checksums. Separate clones per suite. Local signed S3 operations used a pinned SeaweedFS container. Inventory used a restricted database role. Other integration tests used fixture administrator access. They cannot certify production grants.

| Gate | Observed result |
|---|---|
| Install and graph | Fresh Windows and Linux `pnpm install --frozen-lockfile` passed. Workspace frozen install and Prisma generation passed. All 25 direct pins matched, all 703 lock entries carried SHA-512 integrity. 48 old coordinates replaced by 48 new, including platform binaries. |
| Quality | Prisma 7.10.1 validate and generate, `pnpm exec tsc --noEmit --incremental false` and `pnpm lint` with zero warnings passed. Next 16.4.5 production build passed on first attempt in 12.998 s with read-only disposable connection. No Next security-stop bypass. |
| Standalone | 15 exit 0. Admin catalogue and dashboard views, login form, business rules, CMS validation, inventory correction validation, inventory UI and validation, invitation security, media validation, onboarding security, order validation, orders UI and product draft and variant views. |
| Inventory | 13 receiving and 13 correction cases passed. Lock waits, ambiguous response and same-key recovery, conflicts, concurrent missing balances, correction versus receiving and atomic failures included. The timeout fixture deliberately recorded UNAVAILABLE before recovery. |
| Governance | 12 passed including native login, role and session revocation, cutoff against outstanding challenges, status changes, stale proof, competing mutations and atomic audit rollback. |
| Invitations | 28 passed including the four CLI groups, encrypted material, account claiming protections, duplicate and terminal transitions, access boundaries and statement-log checks. |
| Staff onboarding | 36 passed including one browser group. Mailbox proof and replay, scoped native TOTP, concurrent consumption, inactive password-only denial, session retirement, fresh role-specific login, expiry, revocation, rollback on audit failure and real process termination after TOTP verification. |
| Browser | Chromium staff journey passed five subgroups at 375 and 1440 px including lost-cookie resumption, invalid invitations and codes, activation, enrollment-session and invitation replay denial and sign-out. Seven integrated admin groups passed with four real password/TOTP sessions, category and product publication, invalid and valid image handling, stock and ledger, order acknowledgment and customer separation, CMS visibility, exact settings persistence and role revocation during an open workflow. No physical-device or production test. |
| Additional DB checks | Orders and media migration rollback probes passed with five and three table fingerprints restored. Disposable custom backup restored all 31 tables. BDT upper bound and scale, SKU and variant uniqueness and Sharp decode/encode passed. G1 F02 still reproduced, with 10,000 versus 100 for the two percentage preview helpers on identical 10,000/100 inputs. CMS reads still scaled to 104 SELECTs for 50 stories. Both remain out of scope. |

Warnings and recovery. The scratch pnpm alias probe used a fixed Windows command with shell execution and emitted DEP0190. Committed worker tests use Node directly without a shell. The staff run emitted the pg concurrent-query deprecation warning. Review before pg 9. The Linux frozen install succeeded but the first generation command failed with exit 1. The temporary runner had installed pnpm in a private prefix and invoked it by absolute path. Reproduced spawnSync pnpm ENOENT during its child dependency check. Adding that bin directory to the fixture PATH corrected it. A Windows diagnostic capture then failed to encode the CLI check mark in cp1252. With UTF-8 output the full run completed and the lock hash matched both before and after generation. No repository workaround.

### Verification boundaries

- Historical inventory, orders, media, business and CMS wrappers require migration counts 5/6/7/8/9 respectively and old commits ee8a287d or aedb3a0e, db907e71, 3cb1503b, 9397fdef and 9397fdef. The admin catalogue, orders, media, business and CMS children require 7 or 9, 6, 7, 8 or 9, and 9 ledger rows. No guards were changed. Use a separately reviewed 13-migration manifest, matching grants, isolated target assertions and preserved negative cases before claiming full legacy parity.
- The governance wrapper reads development and invokes migration deployment. Compatible children ran independently. Developer-only identity, MFA, recovery and Owner rehearsal harnesses that require the fixed development URL or empty data remain excluded. The G1 native Windows viewer timeout remains unresolved. No acceptance of that separate control is implied.
- Security checks used the pnpm and OSV feeds above, source inspection and an AST scan across 182 tracked TS/TSX/MJS files with zero parse errors. No unsafe raw Prisma calls or raw HTML sinks flagged under src. This is a pattern check, not dataflow analysis. No Semgrep, CodeQL, Trivy or OSV scanner executable on PATH. Gitleaks 8.28.0 checked all local refs and a clean copy of all 238 tracked plus eight untracked files. Both scans returned 1. The same historical prose match at `docs/task-010-d-marketing-cms-settings-verification.md:117` was reviewed and is not a credential. No new secret identified. No real email, cloud resources or external application traffic used.


## Preservation and exact manifest

Local branch `main`, HEAD and live GitHub `refs/heads/main` matched the expected commit before publication. The index was empty. Before, only next-env.d.ts was modified and seven documents were untracked. Raw SHA-256 of pnpm-lock.yaml changed from `18ba6d4897209493509a8606f1339efedf214d31dd488cea5d9b900921729d71` to `c8a1b278707354b5c57f0f62bdc1b13ea68fdfd10ad20e1e44374251d6c16662`. Local machine-readable audit evidence outside Git is in the retained evidence directory, including the four pnpm JSON reports, OSV matches, suite summary and preservation checks. These local files are not needed to run the application.

Guarded development snapshot used `127.0.0.1:55432/aafiyat_dev`, PostgreSQL 18.6, repeatable-read read-only transaction with identity and read-only checks, followed by rollback. The aggregate SHA-256 over ordered public table names, counts and hashes of sorted row JSON was identical before and after.

The aggregate is retained locally in `preservation.json`.

31 tables, 11 populated. Active Owner, products, variants and settings present both times. No private values recorded. All 13 finished ledger checksums matched Git and disk before and after. No migration changes, development writes, seeds, resets or permanent accounts. Five of 245 pre-existing file hashes changed, all in scope. All five G1 reports, both earlier local docs, next-env.d.ts and tsconfig.json were preserved byte-for-byte. Disposable databases, S3 storage, mail fixtures, run containers and test images added for this task were removed. Test processes ended. Original container IDs, volumes and image digests matched. Both unstaged and staged `git diff --check` exited 0. Windows line-ending conversion warnings only.

| G2-A file | Purpose |
|---|---|
| `package.json` | Six direct patch pins and supported worker script |
| `pnpm-lock.yaml` | Reproducible direct and transitive security resolution |
| `pnpm-workspace.yaml` | Single version-specific Prisma config override |
| `scripts/deliver-admin-invitations.ts` | Bounded startup, failure status and shutdown |
| `scripts/verify-invitations-integration.ts` | Four process regression groups |
| `docs/audit/task-010-g2a-dependency-remediation.md` | Final acceptance report |

Pre-publication working tree before the six approved paths were staged

```text
## main...origin/main
 M next-env.d.ts
 M package.json
 M pnpm-lock.yaml
 M pnpm-workspace.yaml
 M scripts/deliver-admin-invitations.ts
 M scripts/verify-invitations-integration.ts
?? docs/audit/task-010-g1-cloud-architecture-plan.md
?? docs/audit/task-010-g1-functional-audit.md
?? docs/audit/task-010-g1-performance-audit.md
?? docs/audit/task-010-g1-remediation-roadmap.md
?? docs/audit/task-010-g1-security-audit.md
?? docs/audit/task-010-g2a-dependency-remediation.md
?? docs/task-010-f-deployment-runbook.md
?? docs/task-010-f1-integrated-admin-acceptance.md
```
