# Security review — 25 December 2026

## Scope and result

Reviewed the local Next.js project, customer/admin authentication boundaries, catalogue and Storage policies, checkout/order ownership, Razorpay verification/webhooks, input parsing, browser rendering, secret handling and configuration. Local fixes were made; no hosted database migration, dashboard setting or deployment was changed.

This was a source review with local regression tests, not a penetration test of a deployed site. No public storefront URL was provided. Supabase could not be reached from this environment. Do not treat the untested hosted policies or provider settings as verified.

The highest-priority remaining action is the Next.js dependency update. Other open production controls are admin MFA, a complete script CSP, deployment-level rate limiting and hosted RLS/payment integration checks.

## Findings and changes

| ID | Priority / severity | Finding | Status |
|---|---|---|---|
| SEC-01 | High update priority; confirmed applicable advisory is Moderate | Installed Next.js 16.4.6 falls in published affected ranges. This app uses `next/font/google` with Turbopack, matching the font-fetch advisory's configuration. Exploitation additionally requires interception with a compromised trusted CA; no deployed runtime takeover was demonstrated. | **Open:** upgrade to the recommended patched 16.5.2. Registry access prevented installing it here; manifest and lockfile were left consistent at the installed version. |
| SEC-02 | Medium, availability | An available-stock edit to the existing maximum while reservations are pending can make their release violate `inventory_max_quantity`. Since preparation and payment recording call expiration, that configuration can interrupt checkout and payment confirmation broadly. Requires a staff/database stock edit; this is not an anonymous stock-write bypass. | **Fixed in a new migration, not yet applied to hosted Supabase.** A regression failed on the previous schema and passes with the fix. |
| SEC-03 | Medium, conditional resource abuse | Replaying an authentic browser payment callback or an already processed signed webhook previously caused unnecessary gateway requests before database deduplication. This did not allow changing the amount or collecting payment twice. | **Mitigated locally:** browser verification shares the durable 30-second per-order gateway-check throttle; already recorded payment callbacks reuse stored state. Signed webhook retries check the processed-event ledger before contacting Razorpay. Deployment-level request limiting remains open. |
| SEC-04 | Medium, application resource limits | Body readers limited bytes but had no application deadline or explicit disconnect handling. Waiting for stream cancellation could also delay rejection of oversized input indefinitely. Platform timeouts may provide additional protection, but were not verified. | **Fixed locally:** 15-second total body-read deadline, 60 seconds for authenticated image uploads, abort handling, early declared-size rejection and cancellation that cannot block rejection. Signature format is rejected before reading an invalid webhook body. |
| SEC-05 | Medium, hardening gap | Catalogue authorization checks membership but does not enforce Supabase MFA assurance (`aal2`). A valid single-factor admin session can edit products and stock. | **Open:** implement staff MFA enrollment/challenge/recovery and enforce assurance in both API authorization and database/Storage policies. Enabling a dashboard MFA option alone does not add this enforcement. |
| SEC-06 | Medium, defense-in-depth gap | CSP sets base/object/frame/form restrictions but has no `script-src` or `default-src`. Browser sessions use JavaScript-readable Supabase storage, increasing the impact of any future XSS. No direct XSS was found in the reviewed rendering paths; product JSON-LD escapes `<` and ordinary text is React-escaped. | **Open:** implement and browser-test nonce-based script CSP with Next.js, Razorpay and analytics. Do not assume the current partial CSP blocks injected scripts. |
| SEC-07 | Medium, deployment-dependent | Checkout creation has per-customer database limits and gateway reconciliation is per-order throttled, but most API request paths have no shared application request budget. Auth signup/login call Supabase directly; Supabase's configured Auth limits/CAPTCHA and any hosting WAF were not inspectable. Multiple accounts can also consume stock reservations. | **Open:** verify Supabase Auth limits, add CAPTCHA/abuse controls as appropriate, and configure trusted-ingress IP/request budgets and monitoring. An in-memory limiter or trusting arbitrary forwarded-IP headers is insufficient across instances. |
| SEC-08 | Low, local hardening | `.env.local` was readable by other local users (0644). Only public Supabase settings were configured during the review, so this is not evidence of leaked payment secrets. | **Fixed in this workspace:** permissions changed to 0600. Production secret injection and file permissions still need deployment review. |
| SEC-09 | Low, headers | Application configuration exposed the framework header and did not set HSTS itself. The hosting platform may already supply HSTS. | **Hardened locally:** disabled `X-Powered-By`; production responses now request HSTS for one year, without subdomain/preload directives. HTTPS termination/redirect behavior still needs verification on the deployed origin. |

### SEC-01 dependency applicability

The official [December 2026 Next.js release](https://nextjs.org/blog/december-2026-security-release) recommends 16.5.2. The [font-fetch advisory GHSA-ccxq-p9j9-rxm5](https://github.com/vercel/next.js/security/advisories/GHSA-ccxq-p9j9-rxm5) includes 16.4.6 and specifically covers this project's Google Font/Turbopack combination. Its severity and interception prerequisites are described above.

Other advisories in that release have prerequisites that were not established here: custom `distDir` is absent; image optimization is disabled; route handlers return bounded JSON rather than unbounded streaming producers; no Server Actions or authorization based solely on Proxy were found. Links generally use application-relative route prefixes. The installed version still warrants patching; this report does not claim every listed advisory is exploitable in this app.

On a machine with registry access:

```sh
pnpm add next@16.5.2
pnpm audit --prod
pnpm typecheck
pnpm test
pnpm test:db
pnpm build
```

Commit the regenerated lockfile together with the dependency change after validation. The attempted package audit failed to reach the registry advisory endpoint; transitive dependencies have **not** received a completed advisory scan.

### SEC-02 migration

Apply only the new unapplied file, after the checkout migration:

`supabase/migrations/20261225160000_payment_security_hardening.sql`

It adds a reservation-aware inventory-capacity guard and changes expiration to remove a hold before restoring its stock in the same transaction. It preserves products, orders and stock quantities. Its preflight rejects an already inconsistent available-plus-reserved total; reconcile those quantities with real inventory before retrying instead of deleting order records or disabling constraints.

The regression checks rejecting an unsafe stock edit, allowing a valid capacity edit, releasing all three outstanding reservations to exactly the maximum, and not releasing them again. It is included in both the normal security suite and the standalone logic suite. Concurrent hosted behavior still needs integration testing; standalone PostgreSQL does not prove concurrency or RLS correctness.

## Reviewed protections

- Customer/admin APIs use bearer tokens verified through Supabase Auth, not editable user metadata, browser email claims or ambient cookies. Admin membership is checked separately.
- Orders are fetched with both order ID and the verified customer's ID. RLS policies also restrict owner reads; customer roles cannot write orders or execute payment functions in the migrations.
- Checkout loads active products/prices from the database, validates quantities, compares the displayed expected total, and snapshots integer paise totals. Client-supplied prices/status/ownership are discarded.
- Payment verification binds the original stored provider order ID, checks the standard Razorpay signature and fetches capture state. Webhooks verify bounded raw-body signatures before JSON processing. Amount, currency and order binding are checked before recording a payment.
- Repeated events/payment recording do not deduct inventory twice; refunds do not downgrade to paid when an older event arrives. Late captures after stock release require manual review.
- Image uploads require catalogue membership, bounded size, approved MIME/signature combinations and generated filenames. This is signature validation, not full image decoding/re-encoding. Hosted bucket restrictions remain unverified.
- JSON-LD escapes script-closing markup; other reviewed dynamic content uses React text rendering. Return navigation is restricted to local routes.
- Secret access is in server-only payment code. `.env.local` is ignored by Git; simple source/tracked-file pattern checks found no private-key material, Supabase secret-like literal or Razorpay live-key-like literal. No tracked environment-file path was found in the inspected Git history. These checks are not a comprehensive historical secret scan.
- The public Supabase publishable key is intended to appear in the browser. Its presence is not a credential leak; actual authorization relies on Auth and RLS.

## Hosted configuration still to verify

1. All migrations actually applied, including removal of legacy metadata-based policies. Inspect deployed RLS and grants with real customer/admin sessions. Direct Supabase access bypasses Next.js endpoint guards, so database policies are essential.
2. Google OAuth origins/redirect allowlists restricted to used domains; production app URLs use HTTPS; no arbitrary production wildcards. Review Supabase password policy, verification settings and Auth rate limits. References: [Supabase MFA](https://supabase.com/docs/guides/auth/auth-mfa), [Auth limits](https://supabase.com/docs/guides/auth/rate-limits).
3. `product-images` is intentionally public, contains no customer/private files, enforces 4 MB and approved MIME types, and has no extra public-write policy.
4. Razorpay test/live environment separation, auto-capture, webhook secret/delivery/retries, duplicate event handling, refund events, and operational monitoring. No real payment or hosted webhook delivery was tested.
5. Reservation cleanup scheduled and healthy. New checkout/payment processing also performs cleanup, but that does not verify the background scheduler.
6. HTTPS, production headers, hosting secret storage, access to logs, trusted proxy configuration and WAF/request limits. Do not expose `next dev` as a production server.

Only public Supabase settings were configured in this workspace during the review. Razorpay keys, the server Supabase secret, webhook secret and payment enablement were absent. Checkout therefore remains disabled here; this is an incomplete configuration, not evidence of unauthorized payment access. Production environment values were not inspected.

## Validation and limits

- `pnpm test`: **72 tests passed**, including body deadlines, disconnect/cancellation behavior, authentication boundaries, payment matching and prior regression tests.
- `pnpm typecheck`: passed after the changes.
- `pnpm test:db:logic`: passed with all migrations and stock-capacity regressions. This uses standalone PostgreSQL and **does not verify RLS**.
- `pnpm test:db`: blocked because the sandbox prohibits PostgreSQL Unix sockets. Full permission tests remain necessary outside this environment.
- `pnpm diagnose:supabase`: failed with connection errors. This does not establish missing migrations, invalid credentials or faulty hosted permissions.
- `pnpm audit --prod --json`: failed to reach the registry advisory endpoint. A bounded attempt to install patched Next.js timed out; no dependency update was applied.
- `pnpm build`: blocked fetching the existing Google Fonts. Production bundle/browser behavior and the newly configured headers were not integration-tested.

Fixes in repository files are not changes to deployed services. Upgrade Next.js, apply the new migration and complete the outstanding hosted checks before accepting live payments.
