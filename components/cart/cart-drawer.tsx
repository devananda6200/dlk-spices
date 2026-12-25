'use client'

import Link from 'next/link'
import { ShoppingBag } from 'lucide-react'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { buttonVariants } from '@/components/ui/button'
import { CartLine } from '@/components/cart/cart-line'
import { computeTotals, formatINR, FREE_SHIPPING_THRESHOLD } from '@/lib/pricing'
import { useStore } from '@/lib/store'
import { useCatalogue } from '@/lib/catalogue/context'
import { cn } from '@/lib/utils'

export function CartDrawer() {
  const { products } = useCatalogue()
  const { cart, cartOpen, setCartOpen, coupon } = useStore()
  const totals = computeTotals(cart, coupon, products)
  const remaining = FREE_SHIPPING_THRESHOLD - totals.subtotal

  return (
    <Sheet open={cartOpen} onOpenChange={setCartOpen}>
      <SheetContent side="right" className="w-full bg-background sm:max-w-md">
        <SheetHeader className="border-b border-border">
          <SheetTitle className="font-serif text-xl">Your Cart</SheetTitle>
          <SheetDescription>
            {totals.lines.length ? `${cart.reduce((s, i) => s + i.quantity, 0)} items` : 'Your cart is empty'}
          </SheetDescription>
        </SheetHeader>

        {totals.lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
            <span className="flex size-16 items-center justify-center rounded-full border border-gold/40">
              <ShoppingBag className="size-7 text-gold" />
            </span>
            <p className="text-muted-foreground">Nothing here yet. Start with a Kerala classic.</p>
            <Link href="/shop" onClick={() => setCartOpen(false)} className={cn(buttonVariants(), 'h-10 px-5')}>
              Shop Spices
            </Link>
          </div>
        ) : (
          <>
            <div className="px-4">
              {remaining > 0 ? (
                <p className="rounded-md bg-secondary px-3 py-2 text-xs text-muted-foreground">
                  Add <span className="text-gold">{formatINR(remaining)}</span> more for free standard shipping.
                </p>
              ) : (
                <p className="rounded-md bg-secondary px-3 py-2 text-xs text-gold">You&apos;ve unlocked free standard shipping.</p>
              )}
            </div>
            <ul className="flex flex-1 flex-col gap-4 overflow-y-auto px-4">
              {totals.lines.map((l) => (
                <CartLine key={`${l.product.id}-${l.variant.weight}`} line={l} compact />
              ))}
            </ul>
            <SheetFooter className="border-t border-border">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="text-lg font-semibold">{formatINR(totals.subtotal)}</span>
              </div>
              <p className="text-xs text-muted-foreground">Shipping and availability are checked at checkout.</p>
              <div className="grid grid-cols-2 gap-2">
                <Link href="/cart" onClick={() => setCartOpen(false)} className={cn(buttonVariants({ variant: 'outline' }), 'h-11')}>
                  View Cart
                </Link>
                <Link href="/checkout" onClick={() => setCartOpen(false)} className={cn(buttonVariants(), 'h-11')}>
                  Checkout
                </Link>
              </div>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
