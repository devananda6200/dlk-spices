import type { CartItem } from './types.ts'

type StoredState = { cart: CartItem[]; wishlist: string[]; recent: string[]; searchHistory: string[]; coupon: string | null }
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const ids = (value: unknown, max: number) => Array.isArray(value)
  ? [...new Set(value.filter((x): x is string => typeof x === 'string' && uuid.test(x)))].slice(0, max) : []

export function parseStoredState(value: unknown): StoredState {
  const data = value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
  const cart: CartItem[] = []
  const seen = new Set<string>()
  if (Array.isArray(data.cart)) for (const item of data.cart.slice(0, 100)) {
    if (!item || typeof item !== 'object') continue
    const { productId, weight, quantity } = item
    if (typeof productId !== 'string' || !uuid.test(productId) || typeof weight !== 'string' || !weight.trim() || weight.length > 30 || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) continue
    const key = `${productId}:${weight}`
    if (seen.has(key)) continue
    seen.add(key)
    cart.push({ productId, weight, quantity })
  }
  return {
    cart, wishlist: ids(data.wishlist, 100), recent: ids(data.recent, 12),
    searchHistory: Array.isArray(data.searchHistory) ? data.searchHistory.filter((s): s is string => typeof s === 'string' && !!s.trim() && s.length <= 100).slice(0, 6) : [],
    coupon: null,
  }
}
