# 010-G2-B · Distributed authentication rate limiting

19 December 2026 · `main` · baseline `a63df467a6b506163689f5b136d38f4adc415ddf`

**G2-B acceptance · PASS. Software gates · PASS. Production readiness · HOLD.**

G1 S02 identified independent login budgets on each application replica. Two production-mode Next.js processes now share one atomic limit in tests. Redis loss denies protected requests temporarily. Existing SQL checks remain authoritative for membership, session proof, invitation eligibility, redemption and activation. The final checkpoint confirmed cleanup and preservation of the local evidence.

## Scope and design decision

Reviewed the five G1 reports on security, performance, functionality, cloud architecture and remediation, plus the completed G2-A report. This change implements the application controls for S02. The G1 cloud plan separates coarse edge traffic controls from identity-aware application limits. The global onboarding ceiling remains in PostgreSQL. A fleet-wide edge traffic ceiling for password and TOTP traffic still requires deployment configuration and capacity testing. No paid or cloud service was enabled.

A dedicated private Redis-compatible primary gives all replicas one atomic decision per counter without adding writes to the application database on each login attempt. The only dependency delta is `@redis/client` 5.12.5 and its required `cluster-key-slot` 1.1.2. No override, session-store change, schema change or migration. Better Auth remains 1.7.7, Next.js 16.4.5 and Prisma 7.10.1.

### Integration boundaries

- Checked the installed Better Auth `@better-auth/core/dist/types/init-options.d.mts` contract, `utils/ip.mjs` key formation, `better-auth/dist/api/rate-limiter/index.mjs` request handling, the two-factor plugin rules and the TOTP verification flow. The pinned version calls `rateLimit.customStorage.consume(key, rule)` in the request phase, using an IP, a separator and a normalized path. It expects `allowed` and `retryAfter` in seconds. The adapter preserves the supplied rule and groups unknown routes by rule to bound key cardinality. Recheck key formation, hook ordering and defaults at each Better Auth upgrade. See [Better Auth rate limits](https://www.better-auth.com/docs/concepts/rate-limit) and [IP options](https://better-auth.com/docs/reference/options).
- Direct `auth.api` calls do not pass through the HTTP rate limiter. The [before hooks](https://www.better-auth.com/docs/concepts/hooks) apply the password and Owner checks. The existing request-scoped proof plugin binds login TOTP to the account behind a signed, unexpired server challenge. Authenticated verification uses the current session user. Neither client JSON nor a supplied email selects the TOTP user.
- Staff services apply limits before invitation or activation transactions, including the internal scoped Better Auth calls. Activation resolves the actor first. A valid session alone still cannot authorize an inactive staff member. Local Owner bootstrap keeps the production refusal, loopback database identity, membership, current-session and credential checks. No new public enrollment endpoint, trusted-device exception or MFA proof path.
- The application does not configure `secondaryStorage`. Session rows, factors, authorization cutoffs, atomic rollback and session revocation retain the existing implementation. Existing server-side authorization reads do not require Redis. The native HTTP session and sign-out endpoints do require it. A store outage may delay logout and does not itself revoke existing sessions.

### Enforced budgets

| Scope | Limit | Identity and behavior |
| --- | --- | --- |
| Better Auth password and two-factor HTTP routes | 3 per 10 s per path | Verified network or shared fallback. Accepted attempts refresh the inactivity window. Public signup remains disabled. |
| Ordinary allowed Better Auth HTTP routes | 100 per 10 s per path | Same network policy. Other plugin-specific rules retain their supplied bounds. |
| Password | 8 per 60 s | Trimmed, lowercased email independent of account existence and source IP. |
| Login or existing-session TOTP | 6 per 60 s | Server-resolved user across sessions and challenges. Existing native challenge and factor protections still apply. |
| Controlled Owner setup and setup-key recovery | 8 per 60 s | One shared user budget after scoped authorization. |
| Staff start, request code, verify, provision, setup and activate | 15 per 10 s per operation and network | Additional 8 per 60 s per operation by invitation ID, well-formed attempt reference or authenticated user when available. A reference is not proof of access. |
| Staff progress and activation status | 40 per 10 s | Shared network status budget. |
| Durable onboarding ceiling | 30 starts, 30 code requests, 120 verifications, 20 provisions per minute | PostgreSQL counters across all users, serialized under the existing transaction lock. Separate invitation, mailbox and activation checks still apply. |

Counter keys use domain-separated HMAC-SHA256 under the existing auth secret with prefix `aafiyat:rate:v1:`. Redis receives opaque keys, numeric limits and counts, expiry and window mode. It receives no raw email, IP, credential, invitation secret or TOTP. The secret and store must be consistent across replicas. Secret rotation or Redis state loss starts fresh counters.

Each [Redis script](https://redis.io/docs/latest/develop/programmability/eval-intro/) checks the count and remaining lifetime, increments only when allowed and sets bounded expiry in the same execution. Identity and staff windows are fixed from first admission. Denials never refresh their own expiry. The dimensions are sequential. A successful network charge can remain when a later account check denies the request. Successes count too. Windows expire without an account unlock procedure. The limits do not replace existing business-level rejection responses.

HTTP denials use 429 with positive whole-second `Retry-After` rounded up, compatible `X-Retry-After` and private no-store responses. The native wrapper defaults to 10 seconds for a missing or invalid retry hint. Missing or invalid production Redis configuration, overload, bad counter state, transport errors and timeouts return generic 503 with a two-second retry hint. The [Node Redis client](https://redis.io/docs/latest/develop/clients/nodejs/produsage/) has an 800 ms connection timeout, a 1,500 ms deadline per Redis operation, at most 128 pending operations per client, no offline queue or automatic library retry, and a one-second cooldown before a fresh connection after errors. The operation deadline is not an end-to-end HTTP deadline. Timed-out operations can have been counted.

## Deployment requirements

1. Supply `AUTH_RATE_REDIS_URL` to each server process through a secret manager. Use an authenticated `rediss://` URL with a nonempty, URL-encoded password, a trusted certificate, one private writable endpoint and the same database for the fleet. Queries and fragments are disallowed. Keep environments isolated. Use TLS and a service supporting atomic Lua `EVAL` with `GET`, `PTTL`, `SET PX` and `INCR` for the rate prefix, plus required client connection commands. Verify ACLs, certificate validation and capacity with the selected provider. An HTTP-only cache endpoint is incompatible.
2. Use dedicated capacity and `noeviction`. Monitor memory, refused writes, connection count, failover, latency, 429 and 503 volume by route. Redact connection strings, cookies, proof headers, identities and request bodies. Exercise an outage, recovery and failover before rollout. A replica reading stale counters, a provider without scripting or key eviction would undermine consistency.
3. Configure an independent random 32-byte `AUTH_RATE_PROXY_TOKEN` encoded as 64 lowercase hexadecimal characters. Keep it distinct from `BETTER_AUTH_SECRET`. Require authenticated edge-to-origin TLS and restrict origin ingress. At the trusted final hop remove incoming `X-Aafiyat-Verified-IP`, `X-Aafiyat-Client-IP` and `X-Aafiyat-Proxy-Token`. Set the latter two to one verified client address and the shared proof. Derive the address only from an authenticated upstream or trusted peer. Never append a client chain or expose the token in responses or logs.
4. The auth route strips those headers and derives its own internal IP only after constant-time proof comparison and address validation. Better Auth uses only the internal header. Staff endpoints validate the same proof. Forwarded chains, arbitrary forwarding headers, malformed addresses, zone identifiers and missing or invalid proofs cannot choose buckets. IPv4-mapped addresses collapse to IPv4 and IPv6 groups by /64. Missing proof shares one fallback per operation or path. This can throttle unrelated users behind a misconfigured proxy or shared network. Test Bangladesh mobile carrier NAT, the actual proxy, token rotation, TLS redirects, sign-out and per-region latency before release.
5. Keep production `NODE_ENV=production`. An absent Redis URL in development or test retains native process-local limiting and the existing SQL controls only. Configured local tests may use `redis://127.0.0.1`. A configured store failure never switches to memory. Configure coarse edge request and body-size limits and protect the origin against high-cardinality traffic before parsing or session lookup. No live WAF, multi-region failover, real carrier or capacity test was performed.

## Verification and incident reconstruction

The resumed review checked the saved evidence against the current tree. It reused passing isolated runs and reran focused checks. The original mixed run failed staff browser acceptance. Its other passing results are listed separately from the corrected staff run.

| Check | Observed result |
| --- | --- |
| Isolated installation and database | Node 24.14.0, pnpm 11.1.2, clean frozen installs on Windows and Linux. Prisma generation and validation passed. Disposable PostgreSQL 18.6 used all 13 migrations. Independent empty-database deploy, SQL chain and ledger verification passed. A custom dump restored all 31 fixture tables. |
| Distributed route tests | `scripts/verify-auth-rate-limit.ts` passed 7 groups. Two independent Node processes shared Redis through a loopback relay. Twelve concurrent invalid TOTP requests yielded three 401s and nine 429s across absent, forged and malformed headers. Mapped IPv4 and rotating IPv6 addresses shared their expected thresholds. |
| Accounts and staff | Mixed-case login across nine IPs reached eight 401s then 429. A different account still proceeded. Attempt 16 was limited for both invitation starts and setup. The same invitation from different networks reached 429 on attempt nine. Recovery passed after the network and account windows. |
| Independent restart check | Two successive processes ran fresh synthetic password and TOTP challenges across seven source addresses. Three verifications succeeded before replacement, then three more succeeded. The seventh returned 429 with 58 seconds remaining. Exactly six sessions held MFA proof. A separate 31st onboarding start across different networks reached the SQL ceiling and returned 429 with 60 seconds remaining. |
| Outage | A stalled relay caused 503 on native and staff operations within the four-second assertion and both clients reconnected. Two production-mode Next servers shared an authenticated TLS Redis fixture. Eight concurrent same-IP TOTP probes produced three 401s and five 429s with 10-second retry hints. Missing configuration and plaintext Redis each returned 503. Pausing Redis produced 503 in 1.51 s with retry 2 and recovery passed after unpause. The TLS smoke used unauthenticated probes. Database-backed flows ran separately. |
| Owner and auth | 21/21 local Owner checks, zero skipped, and 19/19 auth route-handler checks. The fixture used an isolated Linux network namespace with only loopback, no published ports and its own identically named PostgreSQL database. Bootstrap, duplicate prevention, invalid and unauthorized enrollment, interrupted setup, concurrent activation, fresh MFA, revocation and permission restrictions passed. No Owner enrollment touched development. |
| Governance and invitation delivery | 12/12 governance and 28/28 invitation cases. Includes role and status changes, stale challenges, concurrent updates, revocation, encrypted delivery, two CLI processes, revoked and expired jobs, bounded retries and lease recovery. Local mail and object-storage fixtures only. |
| Staff | Corrected suite 36/36 including browser acceptance. Verified onboarding, mailbox proof, concurrent setup, activation rollback on failure or process interruption, replay denial, stale sessions and fresh role access. All five browser groups passed, including four workflow states at both 375 and 1440 px. |
| Integrated Chromium | 7/7 groups including four password/TOTP sessions, role separation, catalogue and real image publication, inventory receipt and correction, orders and customer access, marketing CMS, Owner settings and live governance revocation. Desktop emulation does not establish physical-device acceptance. |
| Other suites | All 15 standalone checks exited 0 across admin catalogue, dashboard, login form, business rules, CMS, inventory correction, inventory UI and validation, invitation security, media, onboarding, orders and product draft and variant views. |
| Build and analysis | Production build exited 0 in 11.15 s against a read-only disposable connection. The subsequent fixture-only wait changed no runtime code. Final `pnpm exec tsc --noEmit --incremental false` and `pnpm lint` passed. TypeScript AST parsing covered 184 files with zero parse diagnostics. No claim of exhaustive static security analysis. |
| Dependency checks | Fresh full and production `pnpm audit --json` checks exited 0 with no reported advisories across 705 and 293 dependencies respectively. The earlier OSV comparison of the same lockfile returned no matches across 705 npm coordinates and eight successful batches. Results depend on database coverage and time. |
| Secret and whitespace review | Gitleaks 8.28.0 history and file scans flagged the existing prose at `docs/task-010-d-marketing-cms-settings-verification.md:117` about same-key recovery. Manual review found no credential there. No new G2-B credential finding. Git working-tree and staged whitespace checks passed, plus a direct check of new files. |

### Why the staff browser timed out

The first integrated run exposed a request-construction problem. The Next.js request proxy triggered an Undici `TypeError` with the old constructor call. An isolated reproduction returned 500 for both password and TOTP. Rebuilding from the URL, headers, method, signal and original single-use body stream returned the expected 401 for invalid credentials. A separate TypeScript target error in the test was fixed using `BigInt(13)` without altering the project target.

The service fixture also sent enough independent starts from one loopback address to hit the new 15-request staff limit. Three 10.1-second pauses separate independent service groups. The original browser timeout then occurred while waiting for the authenticator setup button. The original run did not record its HTTP status.

A targeted copy replayed the pre-browser timing without the final pause. At browser handoff Redis held **3 of 3 password attempts with 6,449 ms remaining**. The first browser login returned **429 with Retry-After 1**. The next request crossed expiry and succeeded. That replay completed, demonstrating why the timeout depends on timing. It confirmed interference from earlier fixture logins. The precise status of the original timed-out request cannot be recovered.

The final fixture waits one additional 10.1-second window after creating the browser invitations when Redis is configured. Its recorded sequence was **401 for the wrong password, 200 for the correct password, then 200 and 200 for fresh password and TOTP login**. No counter reset, IP exemption, changed production threshold, skipped concurrency assertion or relaxed browser assertion was used.

### Reproducing the focused check

Use an empty disposable PostgreSQL 18.6 database on a random loopback port other than 55432. Verify its identity and apply only the committed chain there. Set `NODE_ENV=test`, `INVENTORY_TEST_RUN` to a fresh UUID, `INVENTORY_TEST_DATABASE` to `receive_verify_` followed by the UUID without hyphens, `DATABASE_URL` to that exact fixture and `INVENTORY_TEST_RESULTS` to a private temporary output file. Use `BETTER_AUTH_URL=http://127.0.0.1:3000`, independent random test secrets for Better Auth and the proxy, and a disposable loopback Redis on a high port. The focused relay expects a passwordless isolated local Redis endpoint. Never point the harness at persistent resources. After frozen install and Prisma generation run

```powershell
node --conditions=react-server --import tsx scripts/verify-auth-rate-limit.ts
```

The broader controllers, TLS test and interrupted-process probes are external local evidence. They are not new CI jobs. Historical baseline-bound controllers and their protection checks were left unchanged. No real mail, third-party load test or production deployment occurred.

## Preservation and Git status

- Read-only repeatable snapshots checked the loopback development database identity and transaction mode before hashing sorted row JSON and table counts, then rolled back. All 31 public tables, including 11 populated tables, matched. The aggregate SHA-256 was `399b4206f5451fb0e628974e4901588773e61f9fd8d6fd14e00fa3481ea8fcbf` both times. All 13 completed migration checksums matched disk, Git and the database ledger. No development writes.
- The preflight digest of 246 files was recovered using the saved G2-A byte hashes for the 10 intentionally edited existing paths and live bytes for the other 236. All 236 were preserved, including `tsconfig.json`, `next-env.d.ts` and the six earlier audit reports. The restored isolated source copy matched all 241 paths in its source manifest. Local verification records include `pre.txt`, `post.txt`, `verified-source.json`, `limit.json`, `second.json`, `g2b-results.json`, `controller3.log`, `diagnosis/run.log`, `more.log`, `production.log`, `owner2.log` and the scan results.
- Before staging, local `main`, `origin/main` and live GitHub main matched the baseline. The index was empty. The eight paths excluded from publication comprise modified `next-env.d.ts` and seven untracked documents, comprising the five G1 reports and `docs/task-010-f-deployment-runbook.md` and `docs/task-010-f1-integrated-admin-acceptance.md`. G2-A remains unchanged.

### Exact G2-B manifest before staging

```text
 M package.json
 M pnpm-lock.yaml
 M scripts/verify-staff-onboarding.ts
 M src/app/api/auth/[...all]/route.ts
 M src/app/api/staff/activation/route.ts
 M src/app/api/staff/onboarding/route.ts
 M src/lib/auth.ts
 M src/lib/session-mfa-proof.ts
 M src/lib/staff-activation.ts
 M src/lib/staff-onboarding.ts
?? docs/audit/task-010-g2b-distributed-rate-limiting.md
?? scripts/verify-auth-rate-limit.ts
?? src/lib/auth-rate-limit.ts
```

## Cleanup checkpoint

All disposable PostgreSQL, object store, Redis, TLS and Owner fixture containers were removed. The three task-only image references were verified against the pull records, checked for container use and removed without force. No active G2-B fixture or browser credential handoff file remains. No unrelated container was stopped.

The initial automated deletion was blocked by policy. The operator completed manual PowerShell cleanup after checking 1,939 internal links. On 19 December 2026 the publication review independently confirmed that all six designated directories were absent, including the app and scan copies, both TSX caches, the Node compile cache and the Python cache. The remaining evidence tree contained no reparse points. The original failure, diagnostic replay and corrected browser results remain available locally.

## Final acceptance checkpoint

All 241 paths in the retained verification manifest matched the working copy byte for byte. The previous isolated build, authentication, browser and regression results therefore remain applicable. The corrected 36-case staff run supersedes the failed staff portion of the mixed run. The publication review repeated the full and production dependency audits, with no advisories returned, and repeated the read-only database and migration checks. The table digest and all 13 migration checksums matched the original baseline. The working-tree whitespace check passed.

The local G2-B acceptance gates are closed. Production approval still requires the managed Redis and proxy configuration, edge traffic controls, capacity and failover verification described above. No G3 work was started.
