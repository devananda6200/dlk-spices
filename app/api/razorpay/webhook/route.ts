import { apiError, HttpError, json, readBoundedBody } from '@/lib/http'
import { orderId } from '@/lib/payments/validation'
import { razorpay, validSignature } from '@/lib/payments/razorpay'
import { paymentConfig, paymentDatabase, recordPayment, type StoredOrder } from '@/lib/server/payments'

export const runtime = 'nodejs'
export async function POST(request: Request) {
  try {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET
    if (!secret || secret.length < 20) throw new HttpError(503, 'Webhook verification is not configured.')
    const signature = request.headers.get('x-razorpay-signature')
    if (!signature || !/^[a-fA-F0-9]{64}$/.test(signature)) throw new HttpError(400, 'Invalid webhook signature.')
    const raw = await readBoundedBody(request, 262144)
    if (!validSignature(raw, signature, secret)) throw new HttpError(400, 'Invalid webhook signature.')
    let event
    try { event = JSON.parse(new TextDecoder().decode(raw)) } catch { throw new HttpError(400, 'Invalid webhook JSON.') }
    const supported = ['payment.captured', 'payment.authorized', 'order.paid', 'refund.processed']
    if (!supported.includes(event?.event)) return json({ received: true })
    const eventId = request.headers.get('x-razorpay-event-id')
    if (!eventId || !/^[A-Za-z0-9_-]{1,150}$/.test(eventId)) throw new HttpError(400, 'Missing webhook event reference.')
    const paymentId = event.payload?.payment?.entity?.id ?? event.payload?.refund?.entity?.payment_id
    if (typeof paymentId !== 'string') throw new HttpError(400, 'Missing payment reference.')
    const db = paymentDatabase()
    const previous = await db.from('payment_events').select('payment_id').eq('event_id', eventId).maybeSingle()
    if (previous.error) throw new HttpError(503, 'Webhook state is unavailable.')
    if (previous.data) {
      if (previous.data.payment_id !== paymentId) throw new HttpError(400, 'Webhook event reference does not match its payment.')
      return json({ received: true })
    }
    const config = paymentConfig()
    const gateway = razorpay(config)
    // Fetch current gateway state: delayed/out-of-order events must not downgrade payment state.
    const payment = await gateway.getPayment(paymentId)
    if (payment.id !== paymentId) throw new HttpError(502, 'Unable to retrieve payment.')
    let found = await db.from('orders').select('*').eq('razorpay_order_id', payment.order_id).maybeSingle()
    if (found.error) throw new HttpError(503, 'Order lookup is unavailable.')
    if (!found.data) {
      // Recover a provider order whose create response/DB attachment was interrupted.
      const remote = await gateway.getOrder(payment.order_id)
      let id: string
      try { id = orderId(remote.receipt) } catch { return json({ received: true }) }
      const local = await db.from('orders').select('*').eq('id', id).maybeSingle()
      if (local.error) throw new HttpError(503, 'Order lookup is unavailable.')
      if (!local.data) return json({ received: true }) // Another integration sharing the Razorpay account.
      if (remote.id !== payment.order_id || remote.amount !== local.data.total_paise || remote.currency !== local.data.currency
        || local.data.payment_key_id !== config.keyId) throw new HttpError(409, 'Gateway order mismatch.')
      const linked = await db.from('orders').update({ razorpay_order_id: remote.id }).eq('id', id).is('razorpay_order_id', null).select('*').maybeSingle()
      if (linked.error) throw new HttpError(503, 'Order recovery is pending.')
      found = linked.data ? linked : await db.from('orders').select('*').eq('id', id).maybeSingle()
    }
    if (!found.data) throw new HttpError(503, 'Order recovery is pending.')
    await recordPayment(found.data as StoredOrder, payment, eventId)
    return json({ received: true })
  } catch (error) { return apiError(error) }
}
