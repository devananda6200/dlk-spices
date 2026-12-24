'use client'

import { useState } from 'react'
import { Tag, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { computeTotals, formatINR, type ShippingMethodId } from '@/lib/pricing'
import { useStore } from '@/lib/store'

export function CouponForm() {
  const { coupon, applyCoupon, removeCoupon } = useStore()
  const [code, setCode] = useState('')
  const [error, setError] = useState('')

  if (coupon)
    return (
      <div className="flex items-center justify-between rounded-md border border-gold/50 bg-gold/10 px-3 py-2 text-sm">
        <span className="flex items-center gap-2 text-gold"><Tag className="size-4" /> {coupon} applied</span>
        <button type="button" onClick={removeCoupon} aria-label="Remove coupon"><X className="size-4" /></button>
      </div>
    )

  return (
    <form
      className="flex flex-col gap-1.5"
      onSubmit={(e) => {
        e.preventDefault()
        setError(applyCoupon(code) ? '' : 'This coupon code is not valid.')
      }}
    >
      <label htmlFor="coupon" className="text-sm">Coupon code</label>
      <div className="flex gap-2">
        <input
          id="coupon"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="e.g. DLK10"
          aria-invalid={!!error}
          aria-describedby="coupon-error"
          className="h-10 flex-1 rounded-md border border-input bg-secondary px-3 text-sm uppercase outline-none focus:border-gold"
        />
        <Button type="submit" variant="outline" className="h-10">Apply</Button>
      </div>
      <p id="coupon-error" role="alert" className="text-xs text-destructive">{error}</p>
    </form>
  )
}

export function OrderSummary({ shipping = 'standard', children }: { shipping?: ShippingMethodId; children?: React.ReactNode }) {
  const { cart, coupon } = useStore()
  const t = computeTotals(cart, coupon, shipping)
  const Row = ({ label, value, accent }: { label: string; value: string; accent?: boolean }) => (
    <div className="flex justify-between text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={accent ? 'text-gold' : undefined}>{value}</dd>
    </div>
  )
  return (
    <div className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-6">
      <h2 className="font-serif text-2xl">Order summary</h2>
      <CouponForm />
      <dl className="flex flex-col gap-2.5 border-t border-border pt-4">
        <Row label="MRP total" value={formatINR(t.mrpTotal)} />
        {t.productSavings > 0 && <Row label="Product discount" value={`− ${formatINR(t.productSavings)}`} accent />}
        {t.couponDiscount > 0 && <Row label={`Coupon (${coupon})`} value={`− ${formatINR(t.couponDiscount)}`} accent />}
        <Row label="Shipping" value={t.shippingFee === 0 ? 'Free' : formatINR(t.shippingFee)} />
        <Row label="GST (included)" value={formatINR(t.taxIncluded)} />
        <div className="flex justify-between border-t border-border pt-3">
          <dt className="font-medium">Total payable</dt>
          <dd className="text-xl font-semibold">{formatINR(t.payable)}</dd>
        </div>
      </dl>
      {t.productSavings + t.couponDiscount > 0 && (
        <p className="rounded-md bg-gold/10 px-3 py-2 text-center text-sm text-gold">
          You save {formatINR(t.productSavings + t.couponDiscount)} on this order
        </p>
      )}
      {children}
      <p className="text-xs text-muted-foreground">Final prices, stock and coupons are re-verified securely at payment.</p>
    </div>
  )
}
