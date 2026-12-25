'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { orderApi } from '@/lib/payments/browser'
import { formatINR } from '@/lib/pricing'
import { useStore } from '@/lib/store'

type OrderDetails = {
  id: string; status: string; total: number; subtotal: number; shipping: number; currency: string;
  refunded: number; createdAt: string; expiresAt: string;
  items: { product_id: string; name: string; weight: string; quantity: number; unit_price_paise: number }[]
}
const statuses: Record<string, { title: string; message: string }> = {
  awaiting_payment: { title: 'Payment confirmation pending', message: 'We have not confirmed a captured payment yet. If you attempted payment, check again before paying again.' },
  paid: { title: 'Payment confirmed', message: 'Your payment has been captured and your order is confirmed.' },
  expired: { title: 'Checkout expired', message: 'The stock reservation has been released. If money was debited, check payment status before starting another checkout.' },
  payment_review: { title: 'Payment needs review', message: 'A payment was received, but this order needs manual review. Please contact us with your order reference. Do not pay again.' },
  refunded: { title: 'Payment refunded', message: 'Razorpay reports a full refund for this order. Bank processing times may vary.' },
}

export function OrderStatus({ id }: { id: string }) {
  const [order, setOrder] = useState<OrderDetails | null>(null)
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)
  const { cart, hydrated, clearCart } = useStore()
  const cleared = useRef(false)
  const path = `/api/orders/${encodeURIComponent(id)}`
  const load = useCallback(async () => {
    const result = await orderApi<{ order: OrderDetails }>(path)
    setOrder(result.order)
  }, [path])

  useEffect(() => {
    let active = true
    async function initialLoad() {
      try {
        const result = await orderApi<{ order: OrderDetails }>(path)
        if (active) { setOrder(result.order); setError('') }
      } catch (e) { if (active) setError(e instanceof Error ? e.message : 'Unable to load order.') }
    }
    void initialLoad()
    const interval = window.setInterval(() => { if (active && document.visibilityState === 'visible') void initialLoad() }, 10000)
    return () => { active = false; window.clearInterval(interval) }
  }, [path])

  useEffect(() => {
    if (cleared.current || !hydrated || order?.status !== 'paid') return
    // Preserve any items added since checkout instead of blindly clearing browser storage.
    if (cart.length === order.items.length && cart.every(item => order.items.some(line => line.product_id === item.productId && line.weight === item.weight && line.quantity === item.quantity))) {
      cleared.current = true
      clearCart()
    }
  }, [order, cart, hydrated, clearCart])

  async function checkPayment() {
    setChecking(true)
    setError('')
    try { await orderApi(`${path}/refresh`, 'POST'); await load() }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to check payment.') }
    finally { setChecking(false) }
  }
  const status = order ? statuses[order.status] : null
  return <section className="mx-auto max-w-2xl space-y-6 px-4 py-16">
    <h1 className="font-serif text-4xl">{status?.title ?? 'Order status'}</h1>
    {status && <p className="text-muted-foreground" role="status">{status.message}</p>}
    {!order && !error && <p role="status">Loading your order…</p>}
    {error && <p role="alert">{error}</p>}
    {order && <>
      <p className="break-all text-sm text-muted-foreground">Order reference: {order.id}</p>
      <ul className="divide-y divide-border rounded-xl border border-border px-4">
        {order.items.map(item => <li key={`${item.product_id}:${item.weight}`} className="flex justify-between gap-4 py-4">
          <span>{item.name} · {item.weight} × {item.quantity}</span><span>{formatINR(item.unit_price_paise * item.quantity / 100)}</span>
        </li>)}
      </ul>
      <div className="flex justify-between"><span>Shipping</span><span>{formatINR(order.shipping / 100)}</span></div>
      <div className="flex justify-between text-xl font-medium"><span>Order total</span><span>{formatINR(order.total / 100)}</span></div>
      {order.refunded > 0 && <p>Refunded: {formatINR(order.refunded / 100)}</p>}
      <button disabled={checking} onClick={checkPayment} className="min-h-11 rounded bg-primary px-5 py-3 text-primary-foreground disabled:opacity-50">{checking ? 'Checking Razorpay…' : 'Check payment with Razorpay'}</button>
      <p className="text-xs text-muted-foreground">Gateway checks are limited to once every 30 seconds per order.</p>
    </>}
    <div className="flex flex-wrap gap-6">
      <Link href={`/account?next=${encodeURIComponent(`/order-confirmation?order=${id}`)}`} className="text-gold underline">Sign in</Link>
      <Link href="/orders" className="text-gold underline">Your orders</Link>
      <Link href="/contact" className="text-gold underline">Contact us</Link>
      <Link href="/shop" className="text-gold underline">Continue shopping</Link>
    </div>
  </section>
}
