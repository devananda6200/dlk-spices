import { apiError, HttpError, json, readJson } from '@/lib/http'
import { orderId, validatePaymentResult } from '@/lib/payments/validation'
import { razorpay, validCheckoutSignature } from '@/lib/payments/razorpay'
import { claimGatewayCheck, ownedOrder, paymentConfig, recordPayment, requireCustomer } from '@/lib/server/payments'

export const runtime = 'nodejs'
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireCustomer(request)
    const order = await ownedOrder(orderId((await context.params).id), user.id)
    const result = validatePaymentResult(await readJson(request))
    const config = paymentConfig()
    if (!order.razorpay_order_id || order.payment_key_id !== config.keyId || result.providerOrderId !== order.razorpay_order_id
      || !validCheckoutSignature(order.razorpay_order_id, result.paymentId, result.signature, config.keySecret)) {
      throw new HttpError(400, 'Payment verification failed. Check your order status before paying again.')
    }
    if (order.razorpay_payment_id === result.paymentId || !await claimGatewayCheck(order)) {
      return json({ orderId: order.id, status: order.status }, order.status === 'awaiting_payment' ? 202 : 200)
    }
    const payment = await razorpay(config).getPayment(result.paymentId)
    if (payment.id !== result.paymentId) throw new HttpError(502, 'Unable to verify this payment.')
    const status = await recordPayment(order, payment)
    return json({ orderId: order.id, status }, status === 'awaiting_payment' ? 202 : 200)
  } catch (error) { return apiError(error) }
}
