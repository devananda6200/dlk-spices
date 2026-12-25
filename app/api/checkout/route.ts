import { apiError, HttpError, json, readJson } from '@/lib/http'
import { validateCheckout } from '@/lib/payments/validation'
import { razorpay } from '@/lib/payments/razorpay'
import { ownedOrder, paymentConfig, paymentDatabase, requireCustomer } from '@/lib/server/payments'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  try {
    const user = await requireCustomer(request)
    const config = paymentConfig(true)
    const input = validateCheckout(await readJson(request))
    const { requestId, ...payload } = input
    const db = paymentDatabase()
    const prepared = await db.rpc('prepare_checkout', { p_user_id: user.id, p_request_id: requestId, p_payload: payload, p_key_id: config.keyId })
    if (prepared.error) {
      const messages: Record<string, string> = {
        checkout_stock_unavailable: 'Some items are no longer available in the requested quantity. Refresh your cart.',
        checkout_price_changed: 'Prices changed. Refresh your cart and review the total before paying.',
        checkout_rate_limit: 'Too many checkout attempts. Check your recent orders or wait 10 minutes.',
      }
      const message = messages[prepared.error.message]
      if (message) throw new HttpError(prepared.error.message === 'checkout_rate_limit' ? 429 : 409, message)
      throw new HttpError(503, 'Checkout could not be prepared. Check the payment database migration and try again.')
    }
    const order = await ownedOrder(prepared.data.id, user.id)
    if (order.status !== 'awaiting_payment' || Date.parse(order.expires_at) <= Date.now()) {
      return json({ error: 'This checkout is no longer payable. Check its order status.', orderId: order.id }, 409)
    }
    if (!order.razorpay_order_id) {
      if (!prepared.data.created) return json({ error: 'This order is still being prepared. Check order status before starting again.', orderId: order.id }, 409)
      try {
        const remote = await razorpay(config).createOrder(order.total_paise, order.id)
        if (!/^order_[A-Za-z0-9]{1,80}$/.test(remote.id) || remote.amount !== order.total_paise || remote.currency !== 'INR' || remote.receipt !== order.id) throw new Error('Gateway order mismatch')
        const attached = await db.from('orders').update({ razorpay_order_id: remote.id }).eq('id', order.id)
          .is('razorpay_order_id', null).eq('status', 'awaiting_payment').gt('expires_at', new Date().toISOString()).select('id')
        if (attached.error || attached.data?.length !== 1) throw new Error('Order attachment failed')
        order.razorpay_order_id = remote.id
      } catch {
        // An order-creation timeout is ambiguous: never retry the provider POST automatically.
        return json({ error: 'Payment could not be opened. Check this order before starting another checkout. Unpaid stock reservations expire after 15 minutes.', orderId: order.id }, 503)
      }
    }
    return json({ orderId: order.id, providerOrderId: order.razorpay_order_id, amount: order.total_paise,
      currency: order.currency, keyId: config.keyId, expiresAt: order.expires_at })
  } catch (error) { return apiError(error) }
}
