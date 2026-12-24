import type { Metadata } from 'next'
import Link from 'next/link'
import { CheckCircle2 } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { formatINR } from '@/lib/pricing'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Order Confirmed', robots: { index: false } }

export default async function OrderConfirmation({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams
  const id = /^DLK-\d{5}$/.test(sp.id ?? '') ? sp.id! : 'DLK-00000'
  const total = Number(sp.total) || 0
  const pay = sp.pay === 'cod' ? 'Cash on Delivery' : (sp.pay ?? 'upi').toUpperCase()

  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center gap-6 px-4 py-24 text-center">
      <CheckCircle2 className="size-16 text-gold" aria-hidden />
      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-gold">Nanni · Thank you</p>
      <h1 className="text-balance font-serif text-4xl md:text-5xl">Your order is placed</h1>
      <p className="text-pretty leading-relaxed text-muted-foreground">
        This is a preview order — no payment was taken. Once payments and email are connected, a confirmation will be sent to your inbox.
      </p>
      <dl className="grid w-full grid-cols-3 gap-4 rounded-2xl border border-border bg-card p-6 text-sm">
        <div><dt className="text-muted-foreground">Order ID</dt><dd className="mt-1 font-mono text-gold">{id}</dd></div>
        <div><dt className="text-muted-foreground">Total</dt><dd className="mt-1 font-semibold">{formatINR(total)}</dd></div>
        <div><dt className="text-muted-foreground">Payment</dt><dd className="mt-1">{pay}</dd></div>
      </dl>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/track-order" className={cn(buttonVariants({ variant: 'outline' }), 'h-11 px-6')}>Track order</Link>
        <Link href="/shop" className={cn(buttonVariants(), 'h-11 px-6')}>Continue shopping</Link>
      </div>
    </div>
  )
}
