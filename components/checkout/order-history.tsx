'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { orderApi } from '@/lib/payments/browser'
import { formatINR } from '@/lib/pricing'

type Summary = { id: string; status: string; total_paise: number; created_at: string }
export function OrderHistory() {
  const [orders, setOrders] = useState<Summary[] | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    orderApi<{ orders: Summary[] }>('/api/orders').then(result => { if (active) setOrders(result.orders) })
      .catch(e => { if (active) setError(e instanceof Error ? e.message : 'Unable to load orders.') })
    return () => { active = false }
  }, [])
  return <section className="mx-auto max-w-2xl space-y-6 px-4 py-16">
    <h1 className="font-serif text-4xl">Your orders</h1>
    {error && <p role="alert">{error} <Link href="/account?next=/orders" className="text-gold underline">Sign in</Link></p>}
    {!orders && !error && <p role="status">Loading your orders…</p>}
    {orders?.length === 0 && <p>You have no orders yet.</p>}
    <ul className="space-y-4">{orders?.map(order => <li key={order.id}>
      <Link href={`/order-confirmation?order=${order.id}`} className="flex flex-col gap-2 rounded-xl border border-border p-4 hover:border-gold">
        <span className="break-all text-sm">{order.id}</span>
        <span className="flex justify-between gap-4"><span>{order.status.replaceAll('_', ' ')}</span><span>{formatINR(order.total_paise / 100)}</span></span>
      </Link>
    </li>)}</ul>
    <p className="text-xs text-muted-foreground">Showing your 20 most recent orders.</p>
  </section>
}
