'use client'

import Image from 'next/image'
import Link from 'next/link'
import { Minus, Plus, Trash2 } from 'lucide-react'
import { formatINR, type resolveLine } from '@/lib/pricing'
import { useStore } from '@/lib/store'
import { cn } from '@/lib/utils'

type Line = NonNullable<ReturnType<typeof resolveLine>>

export function QuantityStepper({
  value,
  onChange,
  max = 20,
  label,
}: {
  value: number
  onChange: (n: number) => void
  max?: number
  label: string
}) {
  return (
    <div className="flex h-9 items-center rounded-md border border-input" role="group" aria-label={`Quantity for ${label}`}>
      <button type="button" onClick={() => onChange(value - 1)} disabled={value <= 1} aria-label="Decrease quantity" className="flex size-9 items-center justify-center disabled:opacity-40">
        <Minus className="size-3.5" />
      </button>
      <span className="w-8 text-center text-sm tabular-nums" aria-live="polite">
        {value}
      </span>
      <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="Increase quantity" className="flex size-9 items-center justify-center disabled:opacity-40">
        <Plus className="size-3.5" />
      </button>
    </div>
  )
}

export function CartLine({ line, compact }: { line: Line; compact?: boolean }) {
  const { removeFromCart, updateQuantity, changeWeight, cart } = useStore()
  const { product, variant } = line
  const quantity = cart.find((i) => i.productId === product.id && i.weight === variant.weight)?.quantity ?? 1

  return (
    <li className={cn('flex gap-4', !compact && 'border-b border-border pb-6')}>
      <Link href={`/product/${product.slug}`} className="relative size-20 shrink-0 overflow-hidden rounded-lg bg-muted sm:size-24">
        <Image src={product.images[0] || '/placeholder.svg'} alt={product.name} fill sizes="96px" className="object-cover" />
      </Link>
      <div className="flex flex-1 flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <Link href={`/product/${product.slug}`} className="font-serif leading-snug hover:text-gold">
              {product.localName ? `${product.localName} · ${product.name}` : product.name}
            </Link>
            <p className="text-xs text-gold" lang="ml">
              {product.nameMl}
            </p>
          </div>
          <button
            type="button"
            onClick={() => removeFromCart(product.id, variant.weight)}
            aria-label={`Remove ${product.name} ${variant.weight}`}
            className="text-muted-foreground hover:text-destructive"
          >
            <Trash2 className="size-4" />
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="sr-only" htmlFor={`w-${product.id}-${variant.weight}`}>
            Weight
          </label>
          <select
            id={`w-${product.id}-${variant.weight}`}
            value={variant.weight}
            onChange={(e) => changeWeight(product.id, variant.weight, e.target.value)}
            className="h-9 rounded-md border border-input bg-secondary px-2 text-sm"
          >
            {product.variants.map((v) => (
              <option key={v.weight} value={v.weight} disabled={(v.stock ?? 0) === 0 || typeof v.price !== 'number'}>
                {v.weight} — {typeof v.price === 'number' ? formatINR(v.price) : 'details pending'}
                {(v.stock ?? 0) === 0 ? ' (sold out)' : ''}
              </option>
            ))}
          </select>
          <QuantityStepper value={quantity} onChange={(n) => updateQuantity(product.id, variant.weight, n)} label={product.name} />
        </div>
        <div className="flex items-baseline gap-2">
          <span className="font-semibold">{formatINR(line.lineTotal)}</span>
          {line.lineMrp > line.lineTotal && <span className="text-xs text-muted-foreground line-through">{formatINR(line.lineMrp)}</span>}
        </div>
      </div>
    </li>
  )
}
