import { getProductById } from '@/lib/data/products'
import type { CartItem } from '@/lib/types'

export const formatINR = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)

export const FREE_SHIPPING_THRESHOLD = 999
export const GST_RATE = 0.05

/**
 * Preview-only coupons. Real coupon validation must happen on the server
 * (POST /api/coupons/validate) — never trust a client-side discount.
 */
export const PREVIEW_COUPONS: Record<string, { label: string; apply: (subtotal: number) => number }> = {
  DLK10: { label: '10% off', apply: (s) => Math.round(s * 0.1) },
  KERALA50: { label: '₹50 off above ₹499', apply: (s) => (s >= 499 ? 50 : 0) },
}

export const SHIPPING_METHODS = [
  { id: 'standard', label: 'Standard Delivery', eta: '4–7 business days', price: 60 },
  { id: 'express', label: 'Express Delivery', eta: '2–3 business days', price: 120 },
] as const
export type ShippingMethodId = (typeof SHIPPING_METHODS)[number]['id']

export function resolveLine(item: CartItem) {
  const product = getProductById(item.productId)
  const variant = product?.variants.find((v) => v.weight === item.weight)
  if (!product || !variant) return null
  if (typeof variant.price !== 'number' || typeof variant.mrp !== 'number') return null
  return { product, variant, lineTotal: variant.price * item.quantity, lineMrp: variant.mrp * item.quantity }
}

export function computeTotals(items: CartItem[], coupon: string | null, shipping: ShippingMethodId = 'standard') {
  const lines = items.map(resolveLine).filter((l): l is NonNullable<typeof l> => l !== null)
  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0)
  const mrpTotal = lines.reduce((s, l) => s + l.lineMrp, 0)
  const productSavings = mrpTotal - subtotal
  const couponDiscount = coupon && PREVIEW_COUPONS[coupon] ? PREVIEW_COUPONS[coupon].apply(subtotal) : 0
  const method = SHIPPING_METHODS.find((m) => m.id === shipping) ?? SHIPPING_METHODS[0]
  const shippingFee =
    subtotal === 0 ? 0 : method.id === 'standard' && subtotal - couponDiscount >= FREE_SHIPPING_THRESHOLD ? 0 : method.price
  const payable = Math.max(0, subtotal - couponDiscount + shippingFee)
  const taxIncluded = Math.round(payable - payable / (1 + GST_RATE))
  return { lines, subtotal, mrpTotal, productSavings, couponDiscount, shippingFee, taxIncluded, payable }
}
