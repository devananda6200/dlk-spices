import { apiError, HttpError, json } from '@/lib/http'
import { orderId } from '@/lib/payments/validation'
import { ownedOrder, paymentDatabase, requireCustomer } from '@/lib/server/payments'

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireCustomer(request)
    const id = orderId((await context.params).id)
    let order = await ownedOrder(id, user.id)
    const db = paymentDatabase()
    if (order.status === 'awaiting_payment' && Date.parse(order.expires_at) <= Date.now()) {
      const expired = await db.rpc('expire_checkout_orders')
      if (expired.error) throw new HttpError(503, 'Unable to update order status.')
      order = await ownedOrder(id, user.id)
    }
    const items = await db.from('order_items').select('product_id,name,weight,unit_price_paise,quantity').eq('order_id', id)
    if (items.error) throw new HttpError(503, 'Order details are temporarily unavailable.')
    return json({ order: { id: order.id, status: order.status, total: order.total_paise, subtotal: order.subtotal_paise,
      shipping: order.shipping_paise, currency: order.currency, createdAt: order.created_at, refunded: order.amount_refunded,
      expiresAt: order.expires_at, items: items.data } })
  } catch (error) { return apiError(error) }
}
