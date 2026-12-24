'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Heart, ShoppingBag } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { RatingStars } from '@/components/product/rating-stars'
import { formatINR } from '@/lib/pricing'
import { useStore } from '@/lib/store'
import type { Product } from '@/lib/types'
import { cn } from '@/lib/utils'
import { supabase } from '@/lib/supabase'

export function ProductCard({ product, className }: { product: Product; className?: string }) {
  const router = useRouter()
  const { addToCart, toggleWishlist, isWishlisted, setCartOpen } = useStore()
  const firstAvailable = product.variants.find((v) => (v.stock ?? 0) > 0 && typeof v.price === 'number') ?? product.variants[0]
  const [weight, setWeight] = useState(firstAvailable?.weight ?? '')
  const variant = product.variants.find((v) => v.weight === weight) ?? firstAvailable
  const purchasable = !!variant && (variant.stock ?? 0) > 0 && typeof variant.price === 'number'
  const discount = variant && typeof variant.mrp === 'number' && typeof variant.price === 'number' && variant.mrp > 0 ? Math.round(((variant.mrp - variant.price) / variant.mrp) * 100) : 0
  const wished = isWishlisted(product.id)

  const add = async () => {
    if (!variant) return
    const { data } = await supabase.auth.getUser()
    if (!data.user) { router.push(`/account?next=${encodeURIComponent(window.location.pathname + window.location.search)}`); return }
    addToCart(product.id, variant.weight, 1)
    toast.success(`${product.name} (${variant.weight}) added to cart`)
  }

  return (
    <article
      className={cn(
        'group flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-all duration-300 hover:-translate-y-1 hover:border-gold/50',
        className,
      )}
    >
      <div className="relative aspect-square overflow-hidden bg-muted">
        <Link href={`/product/${product.slug}`} aria-label={`${product.name} — view details`}>
          <Image
            src={product.images[0] || '/placeholder.svg'}
            alt={`${product.name} (${product.nameMl})`}
            fill
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            className="object-cover transition-transform duration-700 group-hover:scale-105"
          />
        </Link>
        <div className="absolute left-3 top-3 flex flex-col gap-1.5">
          {discount > 0 && (
            <span className="rounded-sm bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">{discount}% off</span>
          )}
          {product.tags.includes('new') && (
            <span className="rounded-sm bg-gold px-2 py-0.5 text-xs font-semibold text-accent-foreground">New</span>
          )}
        </div>
        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-pressed={wished}
          aria-label={wished ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
          className="absolute right-3 top-3 flex size-9 items-center justify-center rounded-full bg-background/80 backdrop-blur transition-colors hover:bg-background"
        >
          <Heart className={cn('size-4', wished ? 'fill-primary text-primary' : 'text-foreground')} />
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex flex-col gap-0.5">
          <Link href={`/product/${product.slug}`} className="font-serif text-lg leading-snug hover:text-gold">
            {product.localName ? `${product.localName} · ${product.name}` : product.name}
          </Link>
          <p className="text-sm text-gold/90" lang="ml">
            {product.nameMl}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <RatingStars rating={product.rating} size={12} />
          <span>
            {product.rating} ({product.reviewCount})
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Weight">
          {product.variants.map((v) => (
            <button
              key={v.weight}
              type="button"
              role="radio"
              aria-checked={v.weight === weight}
              onClick={() => setWeight(v.weight)}
              className={cn(
                'rounded-md border px-2 py-1 text-xs transition-colors',
                v.weight === weight ? 'border-gold bg-gold/10 text-gold' : 'border-border text-muted-foreground hover:border-gold/50',
                ((v.stock ?? 0) === 0 || typeof v.price !== 'number') && 'line-through opacity-60',
              )}
            >
              {v.weight}
            </button>
          ))}
        </div>

        <div className="flex items-baseline gap-2">
          <span className="text-lg font-semibold">{variant && typeof variant.price === 'number' ? formatINR(variant.price) : 'Details pending'}</span>
          {discount > 0 && variant?.mrp !== undefined && <span className="text-sm text-muted-foreground line-through">{formatINR(variant.mrp)}</span>}
        </div>

        <div className="mt-auto grid grid-cols-2 gap-2">
          <Button variant="outline" className="h-10" onClick={add} disabled={!purchasable}>
            <ShoppingBag />
            {purchasable ? 'Add' : 'Unavailable'}
          </Button>
          <Button
            className="h-10"
            disabled={!purchasable}
            onClick={async () => {
              if (!variant) return
              const { data } = await supabase.auth.getUser()
              if (!data.user) { router.push(`/account?next=${encodeURIComponent(window.location.pathname + window.location.search)}`); return }
              addToCart(product.id, variant.weight, 1)
              setCartOpen(false)
              router.push('/checkout')
            }}
          >
            Buy Now
          </Button>
        </div>
      </div>
    </article>
  )
}

export function ProductGrid({ products, className }: { products: Product[]; className?: string }) {
  return (
    <div className={cn('grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4', className)}>
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  )
}

export function ProductCardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-card">
      <div className="aspect-square animate-pulse bg-muted" />
      <div className="flex flex-col gap-3 p-4">
        <div className="h-5 w-3/4 animate-pulse rounded bg-muted" />
        <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
        <div className="h-9 w-full animate-pulse rounded bg-muted" />
      </div>
    </div>
  )
}
