'use client'

import { computeTotals, formatINR, type ShippingMethodId } from '@/lib/pricing'
import { useStore } from '@/lib/store'
import { useCatalogue } from '@/lib/catalogue/context'

export function OrderSummary({ shipping = 'standard', children }: { shipping?: ShippingMethodId; children?: React.ReactNode }) {
  const { products } = useCatalogue()
  const { cart } = useStore()
  const t = computeTotals(cart, null, products, shipping)
  const Row = ({ label, value, accent }: { label: string; value: string; accent?: boolean }) => (
    <div className="flex justify-between text-sm"><dt className="text-muted-foreground">{label}</dt><dd className={accent ? 'text-gold' : undefined}>{value}</dd></div>
  )
  return <div className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-6">
    <h2 className="font-serif text-2xl">Order summary</h2>
    <dl className="flex flex-col gap-2.5 border-t border-border pt-4">
      <Row label="MRP total" value={formatINR(t.mrpTotal)} />
      {t.productSavings > 0 && <Row label="Product discount" value={`− ${formatINR(t.productSavings)}`} accent />}
      <Row label="Shipping" value={t.shippingFee === 0 ? 'Free' : formatINR(t.shippingFee)} />
      <div className="flex justify-between border-t border-border pt-3"><dt className="font-medium">Total payable</dt><dd className="text-xl font-semibold">{formatINR(t.payable)}</dd></div>
    </dl>
    {t.productSavings > 0 && <p className="rounded-md bg-gold/10 px-3 py-2 text-center text-sm text-gold">You save {formatINR(t.productSavings)} on this order</p>}
    {children}
    <p className="text-xs text-muted-foreground">The server checks current prices and availability before opening payment.</p>
  </div>
}
