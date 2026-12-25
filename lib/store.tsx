'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState } from 'react'
import type { CartItem } from '@/lib/types'
import { PREVIEW_COUPONS } from '@/lib/pricing'
import { parseStoredState } from '@/lib/cart-storage'

/**
 * Client store for cart, wishlist, recently viewed and search history.
 * Persisted locally for the frontend preview. When the backend is ready,
 * swap the persistence effect for calls to /api/cart and /api/wishlist.
 */

type State = {
  cart: CartItem[]
  wishlist: string[]
  recent: string[]
  searchHistory: string[]
  coupon: string | null
}

type Action =
  | { type: 'hydrate'; state: State }
  | { type: 'add'; productId: string; weight: string; quantity: number }
  | { type: 'remove'; productId: string; weight: string }
  | { type: 'qty'; productId: string; weight: string; quantity: number }
  | { type: 'weight'; productId: string; from: string; to: string }
  | { type: 'clear' }
  | { type: 'wish'; productId: string }
  | { type: 'recent'; productId: string }
  | { type: 'search'; term: string }
  | { type: 'clearSearch' }
  | { type: 'coupon'; code: string | null }

const MAX_QTY = 20
const initial: State = { cart: [], wishlist: [], recent: [], searchHistory: [], coupon: null }
const same = (a: CartItem, id: string, w: string) => a.productId === id && a.weight === w
const clampQty = (n: number) => Math.max(1, Math.min(MAX_QTY, Math.floor(n)))

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'hydrate':
      return action.state
    case 'add': {
      const existing = state.cart.find((i) => same(i, action.productId, action.weight))
      const cart = existing
        ? state.cart.map((i) => (i === existing ? { ...i, quantity: clampQty(i.quantity + action.quantity) } : i))
        : [...state.cart, { productId: action.productId, weight: action.weight, quantity: clampQty(action.quantity) }]
      return { ...state, cart }
    }
    case 'remove':
      return { ...state, cart: state.cart.filter((i) => !same(i, action.productId, action.weight)) }
    case 'qty':
      return {
        ...state,
        cart: state.cart.map((i) => (same(i, action.productId, action.weight) ? { ...i, quantity: clampQty(action.quantity) } : i)),
      }
    case 'weight': {
      const moving = state.cart.find((i) => same(i, action.productId, action.from))
      if (!moving) return state
      const rest = state.cart.filter((i) => i !== moving)
      const target = rest.find((i) => same(i, action.productId, action.to))
      const cart = target
        ? rest.map((i) => (i === target ? { ...i, quantity: clampQty(i.quantity + moving.quantity) } : i))
        : state.cart.map((i) => (i === moving ? { ...i, weight: action.to } : i))
      return { ...state, cart }
    }
    case 'clear':
      return { ...state, cart: [], coupon: null }
    case 'wish':
      return {
        ...state,
        wishlist: state.wishlist.includes(action.productId)
          ? state.wishlist.filter((x) => x !== action.productId)
          : [...state.wishlist, action.productId],
      }
    case 'recent':
      return { ...state, recent: [action.productId, ...state.recent.filter((x) => x !== action.productId)].slice(0, 12) }
    case 'search': {
      const term = action.term.trim()
      if (!term) return state
      return { ...state, searchHistory: [term, ...state.searchHistory.filter((t) => t.toLowerCase() !== term.toLowerCase())].slice(0, 6) }
    }
    case 'clearSearch':
      return { ...state, searchHistory: [] }
    case 'coupon':
      return { ...state, coupon: action.code }
  }
}

type Store = State & {
  hydrated: boolean
  cartCount: number
  cartOpen: boolean
  setCartOpen: (open: boolean) => void
  addToCart: (productId: string, weight: string, quantity?: number) => void
  removeFromCart: (productId: string, weight: string) => void
  updateQuantity: (productId: string, weight: string, quantity: number) => void
  changeWeight: (productId: string, from: string, to: string) => void
  clearCart: () => void
  toggleWishlist: (productId: string) => void
  isWishlisted: (productId: string) => boolean
  addRecent: (productId: string) => void
  addSearch: (term: string) => void
  clearSearchHistory: () => void
  applyCoupon: (code: string) => boolean
  removeCoupon: () => void
}

const StoreContext = createContext<Store | null>(null)
const KEY = 'dlk-store-v1'

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initial)
  const [hydrated, setHydrated] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(KEY)
      if (raw) dispatch({ type: 'hydrate', state: parseStoredState(JSON.parse(raw)) })
    } catch {
      // ignore corrupted storage
    }
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (hydrated) {
      try { window.localStorage.setItem(KEY, JSON.stringify(state)) }
      catch { /* Storage may be disabled or full; the cart still works in memory. */ }
    }
  }, [state, hydrated])

  const isWishlisted = useCallback((id: string) => state.wishlist.includes(id), [state.wishlist])

  const value = useMemo<Store>(
    () => ({
      ...state,
      hydrated,
      cartCount: state.cart.reduce((s, i) => s + i.quantity, 0),
      cartOpen,
      setCartOpen,
      addToCart: (productId, weight, quantity = 1) => dispatch({ type: 'add', productId, weight, quantity }),
      removeFromCart: (productId, weight) => dispatch({ type: 'remove', productId, weight }),
      updateQuantity: (productId, weight, quantity) => dispatch({ type: 'qty', productId, weight, quantity }),
      changeWeight: (productId, from, to) => dispatch({ type: 'weight', productId, from, to }),
      clearCart: () => dispatch({ type: 'clear' }),
      toggleWishlist: (productId) => dispatch({ type: 'wish', productId }),
      isWishlisted,
      addRecent: (productId) => dispatch({ type: 'recent', productId }),
      addSearch: (term) => dispatch({ type: 'search', term }),
      clearSearchHistory: () => dispatch({ type: 'clearSearch' }),
      applyCoupon: (code) => {
        const normalized = code.trim().toUpperCase()
        if (!PREVIEW_COUPONS[normalized]) return false
        dispatch({ type: 'coupon', code: normalized })
        return true
      },
      removeCoupon: () => dispatch({ type: 'coupon', code: null }),
    }),
    [state, hydrated, cartOpen, isWishlisted],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used within StoreProvider')
  return ctx
}
