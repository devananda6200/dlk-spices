# DLK Spices India

Next.js App Router storefront with Supabase Auth and a database-backed catalogue.

## Development

Use Node.js 24+ and pnpm. Copy `.env.example` to `.env.local` if you have not already configured the project, then fill in the public Supabase URL and publishable key.

```sh
pnpm install
pnpm dev
```

`pnpm build` requires network access to Google Fonts, used by the existing root layout.

If the catalogue is unavailable, run `pnpm diagnose:supabase` from the project directory. This read-only check tests the exact catalogue columns and relationships and distinguishes connectivity failures, invalid project settings, missing migrations and permission errors. It never prints your API key or product records. An empty, successful product query means the catalogue is connected but no products are published yet.

## Google sign-in (one-time dashboard setup)

`/account` offers **Continue with Google** alongside email/password login and signup. Google uses Supabase Auth and the same browser session as the rest of the app. No new database migration or application environment variable is needed. Configure the provider before testing the button:

1. Open [Google Auth Platform](https://console.cloud.google.com/auth/overview), select/create a project, and configure the app branding, audience and consent screen. While the Google app is in Testing, add your intended test accounts under Audience.
2. Under **Clients**, create an OAuth client with application type **Web application**. Add `http://localhost:3000` to **Authorized JavaScript origins**. If Next runs on port 3001, add `http://localhost:3001` too. Add your actual HTTPS storefront origin for production.
3. Add this **Authorized redirect URI** in Google (this is the hosted Supabase callback, including when Next runs locally):

   ```text
   https://eiurlxvjcozuqvfgaxwn.supabase.co/auth/v1/callback
   ```

   If using another Supabase project or a custom Auth domain, copy its callback URL from that project's Google provider settings instead.
4. In **Supabase → Authentication → Sign In / Providers → Google**, enable Google and save the Google OAuth **Client ID** and **Client Secret** from step 2. These credentials belong in Supabase's provider settings; never add the secret to `NEXT_PUBLIC_*` variables or commit it.
5. In **Supabase → Authentication → URL Configuration**, set **Site URL** to your app origin (`http://localhost:3000` during development; your HTTPS domain in production). Add these exact **Redirect URLs**:

   ```text
   http://localhost:3000/auth/callback
   http://localhost:3001/auth/callback
   ```

   Add `https://YOUR-STOREFRONT-DOMAIN/auth/callback` for production, replacing the placeholder with your domain. Only retain origins you actually use. The app always sends a fixed `/auth/callback` URL; production wildcard allowlists are unnecessary. This callback is also used for new email signup confirmations.
6. Run `pnpm dev`, visit `/account`, and choose **Continue with Google**. Complete consent and confirm your email appears on the account page. Refresh to check session persistence, then sign out. Also test cancelling consent and starting at `/account?next=/shop`; successful sign-in should return to `/shop`.

The browser client uses PKCE. `/auth/callback` explicitly exchanges the single-use code through the SDK (which checks the stored verifier), then verifies the resulting user with Supabase. It removes callback parameters from the address bar, omits auth routes from analytics, and only allows local return paths. Start and complete the flow in the same browser/device; browser storage must be available. Starting another sign-in before the first finishes can invalidate the earlier code. Email confirmation links for new signups likewise need the browser where signup started.

Google sign-in may create a customer account according to your Supabase signup settings; it never grants admin membership. Existing staff access still requires a row in `catalogue_admins`. Keep password login enabled if you use the separately provisioned owner account. The app does not request offline Google access or extra Google API permissions.

If Google reports `redirect_uri_mismatch`, check the Google redirect URI in step 3. If Supabase reports that the provider is disabled, complete step 4. If users return to the homepage instead of `/auth/callback`, check the exact origin/port allowlist in step 5. If exchange fails, retry from `/account` in the same browser with storage enabled. If email confirmation redirects to the wrong page, check custom email templates use Supabase's confirmation URL / configured redirect URL rather than hardcoding the site root.

References: [Supabase Google provider setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-google), [redirect allowlists](https://supabase.com/docs/guides/auth/redirect-urls), [PKCE requirements](https://supabase.com/docs/guides/auth/sessions/pkce-flow).

## Razorpay checkout

Razorpay checkout, stored customer orders, stock reservations, verified payment capture, signed webhooks and order history are implemented. Checkout remains disabled until server credentials, the database migration and `RAZORPAY_PAYMENTS_ENABLED=true` are configured. Start with test-mode keys; a hosted website is not required to generate them.

Follow [the complete Razorpay setup guide](docs/razorpay.md). Apply `supabase/migrations/20261225140000_checkout_payments.sql` after the earlier migrations. Existing products are preserved. This phase requires a server-only `SUPABASE_SECRET_KEY` for order processing; the public publishable key alone cannot record payments. No secret belongs in a `NEXT_PUBLIC_*` variable.

`/checkout` opens Razorpay only after the server checks the cart, snapshots prices and reserves stock. `/orders` and `/order-confirmation?order=...` load verified, owner-scoped order records. A URL parameter or browser callback is never proof of payment. Example coupons and the unverified GST breakdown have been removed from checkout; merchant pricing, shipping coverage and tax treatment need review before live enablement.

## Phase 1: catalogue and admin

The storefront, product pages, search, recommendations and cart estimates now use the Supabase catalogue. There is no fallback to the old product fixture. A database outage shows an unavailable state instead of invented products or prices.

`/admin` lets authorized staff create/edit products, manage English/Malayalam content, assign collections, configure weights/prices/stock, and publish or unpublish products. Essentials, photos and pricing are visible first; optional descriptions, search settings, ingredients and sourcing information are in expandable sections. New product URL slugs are generated from the English name.

### Restore existing photos and autofill missing details

Refresh `/admin` and choose **Autofill missing details** to update the existing five known spices with their matching project photos, basic draft descriptions, spice types and missing search aliases. It fills only empty fields and preserves existing images, copy, prices, stock, variant IDs and publishing settings. Each save checks the product version; failures are reported individually. Review the resulting copy before launch.

The same suggestions are prefilled when editing one of those products; saving the product persists them. For a new recognized spice, enter its name and click **Fill missing details for this spice**. Unknown products get an automatic URL slug, but translations, images and product claims are not guessed. Prices, stock, offered pack sizes, ingredients, packaging and origin always need real business information.

**Product photos** includes an existing-photo library, previews, cover selection, removal and file upload. Library photos are served from `public/images/products` and work immediately without any Storage setup. Use **+ 100g / 250g / 500g / Custom size** to add the actual pack sizes offered, then configure prices, stock and activation.

### Enable photo uploads (one-time Supabase setup)

1. In Supabase **Storage**, create a bucket named `product-images`, configured as **public**, with a **4 MB** file-size limit and allowed MIME types `image/png`, `image/jpeg`, `image/webp`. This bucket serves catalogue photos publicly.
2. Apply `supabase/migrations/20261225120000_product_image_policies.sql` once, after the catalogue migrations. It adds Storage policies and does not modify or delete any products.
3. In `/admin`, click **Upload photos**, choose files, then save the product. Uploading stores the image; saving attaches it to the product.

Uploads use the signed-in admin's bearer token, with database membership enforced by Storage RLS. The server also checks file size and image signatures, assigns immutable generated filenames and refuses SVG/HTML and mismatched file types. No secret/service-role key is needed. The first photo is the storefront cover; removing a photo from a product does not delete the underlying asset, which may be shared. Uploaded files that are never saved to a product can remain unused in the bucket; lifecycle cleanup is future work.

References: [Storage access control](https://supabase.com/docs/guides/storage/security/access-control), [bucket restrictions](https://supabase.com/docs/guides/storage/buckets/creating-buckets).

### Apply the database migrations

Use Supabase migrations tooling, your SQL editor, or the connected Supabase plugin. Apply **only unapplied files**, in order:

1. `supabase/migrations/20261207174500_catalogue_localisation.sql`
2. `supabase/migrations/20261207180000_catalogue_policy_performance.sql`
3. `supabase/migrations/20261225100000_secure_catalogue.sql`
4. `supabase/migrations/20261225120000_product_image_policies.sql` (for file uploads)
5. `supabase/migrations/20261225140000_checkout_payments.sql` (for Razorpay orders)
6. `supabase/migrations/20261225160000_payment_security_hardening.sql` (reservation-capacity guard)

Apply each file transactionally. Do not rerun an already applied migration. The latest migration deliberately rejects existing duplicate variant weights or invalid active prices; reconcile such records before applying it rather than removing the constraints.

The initial five products remain inactive until an admin configures and publishes them. The old mock catalogue is not imported automatically: its prices, ratings and stock are unverified sample data.

### Create the fixed owner account

After applying the migrations, add a Supabase **secret key** (`sb_secret_...`) from Settings → API Keys to your ignored `.env.local`:

```dotenv
SUPABASE_SECRET_KEY=your-secret-key
SUPABASE_ADMIN_EMAIL=admin@dlkspices.in
```

Then run:

```sh
pnpm admin:bootstrap
```

This local command creates the fixed owner login with a new randomly generated strong password, confirms the email, and adds the account to `catalogue_admins`. It prints the password once after successful setup; save it in your password manager. Use an email address you control if you want email-based recovery. Sign in at `/account?next=/admin`.

Normal customer signups never get admin access. The command refuses to run when an admin already exists; it does not reset passwords or promote a pre-existing customer with the same email. If saving membership fails, it attempts to remove only the new account it just created. If a network interruption leaves the result uncertain, check Auth Users and membership in Supabase before retrying. Retain `SUPABASE_SECRET_KEY` in the server environment when using the order/payment backend; remove it after setup only if payments are not being used. The web catalogue APIs continue to use the publishable key and RLS.

This follows the [Supabase admin user creation API](https://supabase.com/docs/reference/javascript/auth-admin-createuser); the secret key stays in server-side code and never reaches the browser.

### Alternative: grant an existing account admin membership

1. Sign up through `/account` and confirm the account if required by your Supabase Auth settings.
2. In the **Supabase SQL editor**, replace the example email and run:

```sql
insert into public.catalogue_admins(user_id)
select id from auth.users where lower(email) = lower('your-admin-email@example.com')
on conflict (user_id) do nothing
returning user_id;
```

3. Sign in and open `/admin`.

A signup cannot promote itself. Existing `app_metadata.role` claims from the old policies no longer confer catalogue access; add intended administrators to `catalogue_admins` explicitly. To revoke access, delete their membership using a trusted database connection. This takes effect on subsequent operations without waiting for a token refresh.

### API and permissions

- `GET /api/catalogue`: published products and active variants only.
- `GET /api/admin/catalogue`: full catalogue, including drafts; requires a verified Supabase bearer token and database membership.
- `POST /api/admin/catalogue`: validated, atomic product/variant/inventory save, with a version check against `updated_at`.
- `POST /api/admin/catalogue/autofill`: fill empty draft fields for recognized products; existing values and publication state are preserved. Reports per-product failures.
- `POST /api/admin/images`: bounded binary PNG/JPEG/WebP upload for verified catalogue admins; stores files through the caller-scoped Storage API.
- Catalogue APIs use the publishable key plus the caller's token, so database RLS still applies. No service-role key is required or used by these endpoints.
- Admin membership is not writable by application roles. Audit records cannot be changed or deleted by application roles. Products/variants are unpublished or deactivated instead of hard-deleted.
- Admin APIs do not accept cookies as authentication and do not enable CORS. Bearer verification and RLS protect every request; hiding the admin UI is not treated as authorization.
- API responses are not cached, request bodies are limited to 64 KiB, editable fields are explicitly selected, and database constraints protect stock/prices. Prices are stored as integer paise; frontend rupee values are display estimates.

Browser sessions currently use the existing Supabase client's browser storage. Cookie-based SSR sessions, admin MFA, durable abuse controls and a complete script CSP remain launch work; this phase is not a production security certification.

## Security review

See [the security review](docs/security-review.md) for verified findings, local fixes, the pending Next.js security update and hosted checks that remain unverified. Apply the new reservation-capacity migration after the checkout migration; code fixes do not automatically update Supabase.

## Verification

```sh
pnpm typecheck
pnpm test
pnpm test:db
pnpm build
```

The unit tests cover authorization, validation, integer price conversion, live catalogue mapping/search, body limits, tampered browser storage, safe autofill and image signatures. `test:db` requires local PostgreSQL tools (`initdb`, `pg_ctl`, `psql`, `postgres`) and Python 3. It creates an isolated temporary database, supplies minimal Supabase Auth and Storage metadata harnesses, runs every migration, and tests real RLS, membership revocation, variant ownership, atomic rollback, audit permissions, image-upload policies and stale edits. It never connects to your hosted project. Bucket configuration and actual file transfer still require an integration check against hosted Storage.

In a sandbox that prohibits Unix sockets, `pnpm test:db:logic` uses PostgreSQL's standalone mode to verify migrations and transactional write logic. Standalone PostgreSQL bypasses database permissions, so **this command does not verify RLS**. Run the full `test:db` suite outside that restriction before deploying. Hosted Auth behavior and REST relation shapes still need an integration check against the actual Supabase project.

## Next phases

1. Complete customer profiles, addresses, authentication recovery, persistent carts/wishlists and admin MFA.
2. Complete hosted Razorpay test transactions, webhook delivery tests, concurrent stock-allocation tests and full database RLS checks. See [payment setup and launch requirements](docs/razorpay.md).
3. Add admin order management, fulfilment, operational reconciliation jobs and refund/cancellation workflows.
4. Shipping, notifications, cancellations/refunds, support pages, real reviews and newsletter persistence.
5. Category management, image lifecycle cleanup, hosting configuration, rate limits, monitoring, backups, dependency review, payment reconciliation jobs and end-to-end launch tests.

Checkout is gated by explicit server configuration and test/live settings. Shipping promises and other marketing content still require merchant review before launch. The order backend is implemented, but hosted payment configuration and integration testing have not been performed by the coding agent.

References: [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [verified user lookup](https://supabase.com/docs/reference/javascript/auth-getuser), [Razorpay Standard Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps), [Razorpay webhooks](https://razorpay.com/docs/webhooks).
