import { createHmac, timingSafeEqual } from 'node:crypto'
import { HttpError } from '../http.ts'

export type GatewayOrder = { id: string; amount: number; currency: string; receipt: string; status: string }
export type GatewayPayment = { id: string; order_id: string; amount: number; currency: string; status: string; captured: boolean; amount_refunded: number }
export type GatewayConfig = { keyId: string; keySecret: string }

export function validSignature(body: string | Uint8Array, signature: string | null, secret: string): boolean {
  if (!secret || !signature || !/^[a-fA-F0-9]{64}$/.test(signature)) return false
  const expected = createHmac('sha256', secret).update(body).digest()
  return timingSafeEqual(expected, Buffer.from(signature, 'hex'))
}
export function validCheckoutSignature(orderId: string, paymentId: string, signature: string, secret: string) {
  return validSignature(`${orderId}|${paymentId}`, signature, secret)
}

/** Uses Razorpay's documented REST API. Never retry order creation after an uncertain timeout. */
export function razorpay(config: GatewayConfig, transport: typeof fetch = fetch) {
  async function call<T>(path: string, body?: unknown): Promise<T> {
    const response = await transport(`https://api.razorpay.com/v1/${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: `Basic ${Buffer.from(`${config.keyId}:${config.keySecret}`).toString('base64')}`, 'Content-Type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}),
      cache: 'no-store', signal: AbortSignal.timeout(12000), redirect: 'error',
    })
    if (!response.ok) throw new HttpError(502, 'Razorpay could not complete this request. Check order status before trying another payment.')
    return await response.json() as T
  }
  const providerId = (id: string, prefix: string) => {
    if (!new RegExp(`^${prefix}_[A-Za-z0-9]{1,80}$`).test(id)) throw new HttpError(400, 'Invalid payment reference.')
    return id
  }
  return {
    createOrder: (amount: number, receipt: string) => call<GatewayOrder>('orders', { amount, currency: 'INR', receipt, partial_payment: false }),
    getOrder: (id: string) => call<GatewayOrder>(`orders/${providerId(id, 'order')}`),
    getPayment: (id: string) => call<GatewayPayment>(`payments/${providerId(id, 'pay')}`),
    getOrderPayments: (id: string) => call<{ items: GatewayPayment[] }>(`orders/${providerId(id, 'order')}/payments`),
  }
}

export function assertPaymentMatches(payment: GatewayPayment, order: { razorpay_order_id: string | null; total_paise: number; currency: string }) {
  if (payment.order_id !== order.razorpay_order_id || payment.amount !== order.total_paise || payment.currency !== order.currency
    || !Number.isSafeInteger(payment.amount) || !Number.isSafeInteger(payment.amount_refunded)
    || payment.amount_refunded < 0 || payment.amount_refunded > payment.amount) throw new HttpError(409, 'Payment does not match this order. Contact support.')
}
export function isCaptured(payment: GatewayPayment) {
  return payment.captured === true && (payment.status === 'captured' || payment.status === 'refunded')
}
