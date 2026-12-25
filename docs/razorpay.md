# Razorpay test setup

The app now supports authenticated Razorpay Standard Checkout, stored orders, stock reservations, payment verification, signed webhooks, manual status reconciliation and customer order history. Setup below is still required; no hosted database or Razorpay account is configured by editing this repository.

## 1. Create test API keys

Open [Razorpay Dashboard](https://dashboard.razorpay.com/), switch to **Test Mode**, then use **Account & Settings → Websites & API keys → Generate Key** (some dashboards label this API Keys). Save the **Key ID** (`rzp_test_...`) and **Key Secret** locally. Test keys can be generated without a hosted website. Do not share secrets in chat or put them in browser code.

Reference: [Razorpay API keys](https://razorpay.com/docs/payments/dashboard/account-settings/api-keys).

## 2. Apply the order migration

After all earlier catalogue migrations, run the entire unapplied file in the Supabase SQL editor:

`supabase/migrations/20261225140000_checkout_payments.sql`

Then apply `supabase/migrations/20261225160000_payment_security_hardening.sql`. This prevents available-stock edits from exceeding the inventory limit once pending reservations are included. If its preflight rejects existing stock, reconcile available and reserved quantities with the real inventory before retrying; do not delete order records to bypass it.

It creates `orders`, `order_items`, `payment_events`, owner-read policies and server-only functions. It does not delete existing products. Applying the migration itself does not change stock; a real test checkout reserves available stock in that database. Use a separate staging Supabase project if the catalogue is already serving customers.

The server calculates prices from published products and active variants in integer paise. Standard shipping is ₹60, free at ₹999 merchandise subtotal; express is ₹120. Prices are treated as the final configured item prices; no extra tax is added. The old example coupons and assumed 5% GST breakdown are disabled. Review actual shipping coverage, rates, tax treatment and delivery promises with the merchant before enabling live payments.

## 3. Configure server environment

Keep the existing public Supabase values in `.env.local`. Add/fill these entries without replacing the whole file:

```dotenv
SUPABASE_SECRET_KEY=your-supabase-server-secret
RAZORPAY_KEY_ID=rzp_test_your-key-id
RAZORPAY_KEY_SECRET=your-test-key-secret
RAZORPAY_WEBHOOK_SECRET=your-independent-random-webhook-secret
RAZORPAY_PAYMENTS_ENABLED=true
RAZORPAY_ALLOW_LIVE=false
```

Get the Supabase **secret key** (`sb_secret_...`) from **Supabase Settings → API Keys**. Unlike the public publishable key, this grants elevated database access. It stays in `server-only` order/payment code. Catalogue admin operations continue to use caller tokens and RLS. Retain this secret on the server for payments, even if owner-account provisioning is already complete.

Choose a separate random webhook secret of at least 20 characters. For example, generate one locally with `openssl rand -hex 32`; store its output in your password manager, `.env.local` and the Razorpay webhook configuration. The webhook secret is not the Razorpay API Key Secret.

Restart `pnpm dev` after changing server environment values. Checkout remains disabled unless explicitly enabled. Live-key order creation requires the additional `RAZORPAY_ALLOW_LIVE=true` gate. Disabling new checkout does not disable verification of existing payments.

## 4. Configure payment capture and webhooks

Set **automatic payment capture** in the Razorpay dashboard. The app never treats a merely authorized payment as paid and does not automatically capture payments through a second API call. See [Standard Checkout integration and capture](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps).

Create a webhook in **Test Mode** targeting:

```text
https://YOUR-STAGING-APP/api/razorpay/webhook
```

Use the same `RAZORPAY_WEBHOOK_SECRET` value and subscribe to:

- `payment.captured`
- `payment.authorized`
- `order.paid`
- `refund.processed`

Webhook delivery needs a publicly reachable HTTPS app endpoint. A local checkout and browser verification can be tested without deploying the app, but `localhost` itself cannot receive Razorpay webhooks. Use a staging deployment or a tunnel currently supported by Razorpay; common tunnel domains may be blocked. Consult [Razorpay webhook testing](https://razorpay.com/docs/webhooks/validate-test) rather than assuming any tunnel provider will work.

The route validates the signature against the bounded raw request body before parsing it, then fetches current payment state from Razorpay. It checks order binding, exact amount, currency and capture status. Database event IDs and payment IDs prevent repeated processing. Unrelated orders sharing the same Razorpay account are ignored. Failed deliveries can be retried; unsupported events return success without changing an order.

## 5. Schedule stock reservation expiration

Unpaid reservations last **15 minutes**. Expiration restores available stock exactly once. New checkouts and payment processing also release expired reservations, but schedule a job so idle stock is promptly returned.

Preferred: enable **Supabase Cron** in the dashboard and create a job running every minute with this SQL:

```sql
select public.expire_checkout_orders(500);
```

Use a trusted database job role such as the dashboard's postgres role. Browser/customer roles are deliberately denied execution. See [Supabase Cron setup](https://supabase.com/docs/guides/cron/quickstart).

Alternatively, an external scheduler can send **POST** requests every minute to `/api/internal/expire-orders` with `Authorization: Bearer YOUR_CRON_SECRET`. Set a separate server-only `CRON_SECRET` of at least 32 random characters in the app environment. The endpoint accepts POST only; schedulers that send GET need adaptation. Do not include the secret in URL query strings.

A payment captured after stock was released becomes `payment_review`, never an automatically fulfillable order. Review and refund it through the Razorpay dashboard or resolve it operationally; the app does not automatically issue refunds. Fully refunded orders show `refunded`; partial refunds show `payment_review`. Refunds do not automatically restock goods.

Inventory `quantity_on_hand` is now **available to sell**: reservations subtract from it and expiry adds it back. When editing stock in admin, do not overwrite it with gross shelf stock that includes units reserved for pending orders.

## 6. Test the full flow

1. Publish a product with an active, priced variant and real test stock. Sign in as a customer (Google or email).
2. Add it to the cart and open `/checkout`. Complete the address, choose shipping and pay using [Razorpay's test payment details](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps#test-integration).
3. Confirm Razorpay reports capture and `/order-confirmation?order=...` shows **Payment confirmed**. Check saved totals, lines and available stock in Supabase. The cart clears only when its contents still exactly match the paid order.
4. Cancel a modal and resume that same checkout. Try a failed payment. Neither should produce a paid order.
5. Close the browser after an attempted payment. Reopen `/orders`, choose the order, and click **Check payment with Razorpay**. This fetches authoritative gateway state, throttled to once per 30 seconds per order.
6. Verify real webhook delivery in Razorpay, retry the same event and confirm there is no second stock deduction or duplicate paid order. Test a dashboard refund and confirm its webhook updates the order.
7. Wait for an unpaid reservation to expire and confirm stock returns once. Simulate/inspect a late capture in staging: it must require review.
8. Verify a different customer's session cannot read the order or mark it paid, and price/quantity/currency tampering is rejected.

The backend limits checkout to 30 lines, 20 units per line and ₹500,000 total. Per-customer database limits allow at most 3 pending orders and 5 newly created orders per 10 minutes. Browser verification and manual reconciliation share a per-order gateway-check limit of once per 30 seconds; stored payment callbacks and processed webhook retries avoid unnecessary gateway calls. These limits do not replace deployment-level abuse protection. There is no guest checkout or cash on delivery in this phase.

## Operations and launch limits

Use the Supabase dashboard to monitor orders with `status = 'payment_review'` or long-lived `awaiting_payment`, and match order UUID receipts to the Razorpay dashboard. `/orders` exposes only the signed-in customer's most recent 20 orders. Shipping fulfilment, invoices, customer notifications, cancellation/refund APIs and an admin order-management UI remain separate work.

The current gateway account uses one API key pair and webhook secret at a time. Avoid switching account/key IDs with unresolved payments; reconcile them first. Secret rotation needs coordination with Razorpay's webhook retry window. Old-key orders cannot be checked using a different account's credentials.

Before live enablement: finish merchant activation and website approval, configure production HTTPS URLs and live webhooks, schedule expiration, verify actual shipping/tax/business rules, run `pnpm test:db` in an environment that permits local PostgreSQL sockets, complete hosted end-to-end tests, and add deployment-level rate limits/monitoring. The local standalone database tests do **not** verify RLS or concurrency. No real payment was performed by the coding agent.
