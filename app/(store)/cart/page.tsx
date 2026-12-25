'use client'

import Link from 'next/link'
import { ShoppingBag } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { CartLine } from '@/components/cart/cart-line'
import { OrderSummary } from '@/components/cart/order-summary'
import { computeTotals } from '@/lib/pricing'
import { useStore } from '@/lib/store'
import { useCatalogue } from '@/lib/catalogue/context'
import { cn } from '@/lib/utils'

export default function CartPage() {
  const { products } = useCatalogue()
  const { cart, coupon, hydrated } = useStore()
  const { lines } = computeTotals(cart, coupon, products)

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-12">
      <h1 className="font-serif text-4xl md:text-5xl">Your Cart</h1>
      {!hydrated ? (
        <div className="h-40 animate-pulse rounded-xl bg-muted" />
      ) : lines.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border py-20 text-center">
          <ShoppingBag className="size-10 text-gold" aria-hidden />
          <p className="font-serif text-2xl">Your cart is empty</p>
          <Link href="/shop" className={cn(buttonVariants(), 'h-11 px-6')}>Continue shopping</Link>
        </div>
      ) : (
        <div className="grid gap-10 lg:grid-cols-[1fr_380px]">
          <ul className="flex flex-col gap-6">
            {lines.map((l) => <CartLine key={`${l.product.id}-${l.variant.weight}`} line={l} />)}
          </ul>
          <div className="lg:sticky lg:top-40 lg:self-start">
            <OrderSummary>
              <Link href="/checkout" className={cn(buttonVariants(), 'h-12 text-base')}>Proceed to Checkout</Link>
              <Link href="/shop" className="text-center text-sm text-gold hover:underline">Continue shopping</Link>
            </OrderSummary>
          </div>
        </div>
      )}
    </div>
  )
}
