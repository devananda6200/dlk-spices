import { HttpError } from '../http.ts'
import { UUID } from '../catalogue/validation.ts'

export type CheckoutInput = {
  requestId: string
  items: { productId: string; weight: string; quantity: number }[]
  shipping: 'standard' | 'express'
  expectedTotal: number
  address: { name: string; phone: string; email: string; address: string; landmark: string; city: string; pincode: string; state: string }
}
const object = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new HttpError(400, 'Invalid checkout information.')
  return value as Record<string, unknown>
}
function text(value: unknown, label: string, min: number, max: number) {
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max || /[\u0000-\u001f\u007f]/.test(value)) {
    throw new HttpError(400, `Check ${label}.`)
  }
  return value.trim()
}
export function orderId(value: unknown): string {
  if (typeof value !== 'string' || !UUID.test(value)) throw new HttpError(400, 'Invalid order reference.')
  return value.toLowerCase()
}
export function validateCheckout(value: unknown): CheckoutInput {
  const input = object(value)
  const requestId = orderId(input.requestId)
  if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 30) throw new HttpError(400, 'Choose between 1 and 30 different items.')
  const seen = new Set<string>()
  const items = input.items.map(value => {
    const item = object(value)
    const productId = orderId(item.productId)
    const weight = text(item.weight, 'pack size', 1, 30)
    if (!Number.isInteger(item.quantity) || (item.quantity as number) < 1 || (item.quantity as number) > 20) throw new HttpError(400, 'Quantity must be between 1 and 20.')
    const key = `${productId}:${weight}`
    if (seen.has(key)) throw new HttpError(400, 'Combine duplicate cart items before paying.')
    seen.add(key)
    return { productId, weight, quantity: item.quantity as number }
  }).sort((a, b) => a.productId.localeCompare(b.productId) || a.weight.localeCompare(b.weight))
  if (input.shipping !== 'standard' && input.shipping !== 'express') throw new HttpError(400, 'Choose a shipping method.')
  if (!Number.isSafeInteger(input.expectedTotal) || (input.expectedTotal as number) < 100 || (input.expectedTotal as number) > 50000000) throw new HttpError(400, 'Invalid order amount.')
  if (input.coupon) throw new HttpError(400, 'Coupons are not enabled. Remove the preview coupon before checkout.')
  const a = object(input.address)
  const address = {
    name: text(a.name, 'full name', 2, 120), phone: text(a.phone, 'mobile number', 10, 20).replace(/[\s()-]/g, '').replace(/^(?:\+91|91)(?=\d{10}$)/, ''),
    email: text(a.email, 'email', 3, 254).toLowerCase(), address: text(a.address, 'street address', 5, 300),
    landmark: text(a.landmark ?? '', 'landmark', 0, 150), city: text(a.city, 'city', 2, 100),
    pincode: text(a.pincode, 'PIN code', 6, 6), state: text(a.state, 'state', 2, 80),
  }
  if (!/^[6-9]\d{9}$/.test(address.phone) || !/^[1-9]\d{5}$/.test(address.pincode)
    || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address.email)) throw new HttpError(400, 'Check your email, Indian mobile number and PIN code.')
  return { requestId, items, shipping: input.shipping, expectedTotal: input.expectedTotal as number, address }
}

export function validatePaymentResult(value: unknown) {
  const input = object(value)
  if (typeof input.razorpay_payment_id !== 'string' || !/^pay_[A-Za-z0-9]{1,80}$/.test(input.razorpay_payment_id)
    || typeof input.razorpay_order_id !== 'string' || !/^order_[A-Za-z0-9]{1,80}$/.test(input.razorpay_order_id)
    || typeof input.razorpay_signature !== 'string' || !/^[a-fA-F0-9]{64}$/.test(input.razorpay_signature)) throw new HttpError(400, 'Invalid payment response.')
  return { paymentId: input.razorpay_payment_id, providerOrderId: input.razorpay_order_id, signature: input.razorpay_signature }
}
