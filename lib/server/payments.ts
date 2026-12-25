import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { HttpError } from '@/lib/http'
import { createServerSupabase, getSupabaseConfig } from '@/lib/server/supabase'
import { razorpay, assertPaymentMatches, isCaptured, type GatewayPayment } from '@/lib/payments/razorpay'
import { authorizeCustomer } from '@/lib/auth/customer-access'
import { getPaymentConfig } from '@/lib/payments/config'

export function paymentConfig(creating = false) {
  return getPaymentConfig(process.env, creating)
}
export function paymentDatabase() {
  const secret = process.env.SUPABASE_SECRET_KEY
  if (!secret) throw new HttpError(503, 'The order backend is not configured yet.')
  const { url } = getSupabaseConfig()
  return createClient(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store', signal: init?.signal ?? AbortSignal.timeout(10000) }) },
  })
}

export async function requireCustomer(request: Request) {
  return authorizeCustomer(request, createServerSupabase)
}

export type StoredOrder = {
  id: string; user_id: string; status: string; total_paise: number; subtotal_paise: number; shipping_paise: number;
  currency: string; razorpay_order_id: string | null; razorpay_payment_id: string | null; payment_key_id: string;
  expires_at: string; created_at: string; amount_refunded: number;
}
export async function ownedOrder(id: string, userId: string): Promise<StoredOrder> {
  const result = await paymentDatabase().from('orders').select('*').eq('id', id).eq('user_id', userId).maybeSingle()
  if (result.error) throw new HttpError(503, 'Order status is temporarily unavailable.')
  if (!result.data) throw new HttpError(404, 'Order not found.')
  return result.data
}
export async function recordPayment(order: StoredOrder, payment: GatewayPayment, eventId: string | null = null) {
  const config = paymentConfig()
  if (order.payment_key_id !== config.keyId) throw new HttpError(503, 'The payment account has changed. Contact support to check this order.')
  assertPaymentMatches(payment, order)
  if (!isCaptured(payment)) return order.status
  const result = await paymentDatabase().rpc('record_checkout_payment', {
    p_order_id: order.id, p_provider_order: order.razorpay_order_id, p_payment_id: payment.id,
    p_amount: payment.amount, p_currency: payment.currency, p_refunded: payment.amount_refunded, p_event_id: eventId,
  })
  if (result.error) throw new HttpError(503, 'Payment received, but order confirmation is pending. Check order status shortly.')
  return result.data as string
}

export async function claimGatewayCheck(order: StoredOrder): Promise<boolean> {
  // Durable per-order throttle; concurrent requests cannot repeatedly call the gateway.
  const db = paymentDatabase()
  const claim = await db.from('orders').update({ last_checked_at: new Date().toISOString() })
    .eq('id', order.id).eq('user_id', order.user_id).lt('last_checked_at', new Date(Date.now() - 30000).toISOString()).select('id')
  if (claim.error) throw new HttpError(503, 'Unable to check payment status.')
  return !!claim.data?.length
}

export async function refreshOrder(order: StoredOrder) {
  if (!order.razorpay_order_id) return
  const config = paymentConfig()
  if (order.payment_key_id !== config.keyId) throw new HttpError(503, 'Contact support to check this order from a previous payment account.')
  if (!await claimGatewayCheck(order)) return
  const payments = await razorpay(config).getOrderPayments(order.razorpay_order_id)
  for (const payment of payments.items) if (isCaptured(payment)) await recordPayment(order, payment)
}
