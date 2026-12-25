import type { Metadata } from 'next'
import { OrderHistory } from '@/components/checkout/order-history'

export const metadata: Metadata = { title: 'Your orders', robots: { index: false } }
export default function OrdersPage() { return <OrderHistory /> }
