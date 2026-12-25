import type { Metadata } from 'next'
import Link from 'next/link'
import { OrderStatus } from '@/components/checkout/order-status'

export const metadata: Metadata = { title: 'Order Status', robots: { index: false } }
export default async function OrderConfirmation({ searchParams }: { searchParams: Promise<{ order?: string | string[] }> }) {
  const { order } = await searchParams
  if (typeof order !== 'string' || !/^[0-9a-f-]{36}$/i.test(order)) return <section className="mx-auto max-w-xl space-y-6 px-4 py-24">
    <h1 className="font-serif text-4xl">Order status</h1>
    <p>Choose an order from your account to view its verified payment status.</p>
    <Link href="/orders" className="text-gold underline">Your orders</Link>
  </section>
  return <OrderStatus id={order} />
}
