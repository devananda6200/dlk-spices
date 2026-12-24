'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { ChevronDown, Heart, PackageCheck, Share2, ShieldCheck, ShoppingBag, Truck } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { RatingStars } from '@/components/product/rating-stars'
import { QuantityStepper } from '@/components/cart/cart-line'
import { ProductCard } from '@/components/product/product-card'
import { formatINR } from '@/lib/pricing'
import { getCategory, questions, reviewsFor } from '@/lib/data/content'
import { getProductById, products } from '@/lib/data/products'
import { useStore } from '@/lib/store'
import type { Product } from '@/lib/types'
import { cn } from '@/lib/utils'
import { supabase } from '@/lib/supabase'

function Gallery({ product }: { product: Product }) {
  const images = product.images.length ? product.images : ['/placeholder.svg']
  const [active, setActive] = useState(0)
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null)
  return (
    <div className="flex flex-col gap-3">
      <div
        className="relative aspect-square cursor-zoom-in overflow-hidden rounded-2xl border border-border bg-muted"
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 })
        }}
        onMouseLeave={() => setZoom(null)}
      >
        <Image
          src={images[active] || '/placeholder.svg'}
          alt={`${product.name} (${product.nameMl})`}
          fill
          priority
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="object-cover transition-transform duration-200"
          style={zoom ? { transform: 'scale(1.8)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
        />
      </div>
      {images.length > 1 && (
        <div className="flex gap-3">
          {images.map((src, i) => (
            <button
              key={src + i}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Show image ${i + 1}`}
              aria-current={i === active}
              className={cn('relative size-20 overflow-hidden rounded-lg border-2', i === active ? 'border-gold' : 'border-transparent')}
            >
              <Image src={src || '/placeholder.svg'} alt="" fill sizes="80px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function Disclosure({ title, children, defaultOpen }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  return (
    <details open={defaultOpen} className="group border-b border-border py-4">
      <summary className="flex cursor-pointer list-none items-center justify-between font-serif text-lg">
        {title}
        <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="pt-3 leading-relaxed text-muted-foreground">{children}</div>
    </details>
  )
}

function Reviews({ product }: { product: Product }) {
  const all = reviewsFor(product.id)
  const [sort, setSort] = useState<'recent' | 'helpful' | 'high' | 'low'>('helpful')
  const [stars, setStars] = useState(0)
  const list = all
    .filter((r) => !stars || r.rating === stars)
    .sort((a, b) =>
      sort === 'recent' ? b.date.localeCompare(a.date) : sort === 'high' ? b.rating - a.rating : sort === 'low' ? a.rating - b.rating : b.helpful - a.helpful,
    )
  const dist = [5, 4, 3, 2, 1].map((s) => ({ s, n: all.filter((r) => r.rating === s).length }))

  return (
    <section aria-labelledby="reviews" className="grid gap-10 lg:grid-cols-[280px_1fr]">
      <div className="flex flex-col gap-4">
        <h2 id="reviews" className="font-serif text-3xl">Customer reviews</h2>
        <div className="flex items-center gap-3">
          <span className="font-serif text-5xl text-gold">{product.rating}</span>
          <div className="flex flex-col gap-1">
            <RatingStars rating={product.rating} />
            <span className="text-xs text-muted-foreground">{product.reviewCount} ratings</span>
          </div>
        </div>
        <ul className="flex flex-col gap-1.5">
          {dist.map(({ s, n }) => (
            <li key={s}>
              <button
                type="button"
                onClick={() => setStars(stars === s ? 0 : s)}
                aria-pressed={stars === s}
                className={cn('flex w-full items-center gap-2 text-xs', stars === s && 'text-gold')}
              >
                <span className="w-6">{s}★</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-secondary">
                  <span className="block h-full bg-gold" style={{ width: `${(n / all.length) * 100}%` }} />
                </span>
                <span className="w-4 text-right">{n}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground">Sample reviews for preview. “Verified purchase” badges appear only for real orders once the backend is live.</p>
      </div>
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-end gap-2">
          <label htmlFor="review-sort" className="text-sm text-muted-foreground">Sort</label>
          <select id="review-sort" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="h-9 rounded-md border border-input bg-secondary px-3 text-sm">
            <option value="helpful">Most helpful</option>
            <option value="recent">Most recent</option>
            <option value="high">Highest rating</option>
            <option value="low">Lowest rating</option>
          </select>
        </div>
        <ul className="flex flex-col gap-4">
          {list.map((r) => (
            <li key={r.id} className="flex flex-col gap-2 rounded-xl border border-border bg-card p-5">
              <div className="flex items-center justify-between">
                <RatingStars rating={r.rating} size={12} />
                <time className="text-xs text-muted-foreground" dateTime={r.date}>
                  {new Date(r.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                </time>
              </div>
              <h3 className="font-medium">{r.title}</h3>
              <p className="leading-relaxed text-muted-foreground">{r.body}</p>
              {r.photos && (
                <div className="flex gap-2">
                  {r.photos.map((p) => (
                    <Image key={p} src={p || '/placeholder.svg'} alt="Customer photo" width={72} height={72} className="rounded-md object-cover" />
                  ))}
                </div>
              )}
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  {r.author}
                  {r.verifiedPurchase && <span className="ml-2 text-gold">Verified purchase</span>}
                </span>
                <span>{r.helpful} found this helpful</span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export function ProductDetail({ product }: { product: Product }) {
  const router = useRouter()
  const { addToCart, toggleWishlist, isWishlisted, addRecent, recent, setCartOpen } = useStore()
  const firstAvailable = product.variants.find((v) => (v.stock ?? 0) > 0 && typeof v.price === 'number') ?? product.variants[0]
  const [weight, setWeight] = useState(firstAvailable?.weight ?? '')
  const [qty, setQty] = useState(1)
  const variant = product.variants.find((v) => v.weight === weight) ?? firstAvailable
  const purchasable = !!variant && (variant.stock ?? 0) > 0 && typeof variant.price === 'number'
  const discount = variant && typeof variant.mrp === 'number' && typeof variant.price === 'number' && variant.mrp > 0 ? Math.round(((variant.mrp - variant.price) / variant.mrp) * 100) : 0
  const wished = isWishlisted(product.id)
  const category = getCategory(product.category)

  useEffect(() => {
    addRecent(product.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.id])

  const related = products.filter((p) => p.category === product.category && p.id !== product.id).slice(0, 4)
  const fillers = products.filter((p) => p.id !== product.id && !related.includes(p)).slice(0, 4 - related.length)
  const recentlyViewed = recent.filter((id) => id !== product.id).map(getProductById).filter((p): p is Product => !!p).slice(0, 4)

  const share = async () => {
    const url = window.location.href
    try {
      if (navigator.share) await navigator.share({ title: product.name, url })
      else {
        await navigator.clipboard.writeText(url)
        toast.success('Link copied')
      }
    } catch {
      // user cancelled
    }
  }

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-20 px-4 py-10">
      <div className="flex flex-col gap-6">
        <nav aria-label="Breadcrumb" className="text-xs text-muted-foreground">
          <Link href="/" className="hover:text-gold">Home</Link> / <Link href="/shop" className="hover:text-gold">Shop</Link> /{' '}
          <Link href={`/shop?category=${product.category}`} className="hover:text-gold">{category?.name}</Link> /{' '}
          <span className="text-foreground">{product.name}</span>
        </nav>

        <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
          <Gallery product={product} />

          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-gold">{product.spiceType}</p>
              <h1 className="text-balance font-serif text-4xl leading-tight md:text-5xl">
                {product.localName ? `${product.localName} · ${product.name}` : product.name}
              </h1>
              <p className="font-serif text-2xl text-gold" lang="ml">{product.nameMl}</p>
              <a href="#reviews" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-gold">
                <RatingStars rating={product.rating} />
                {product.rating} · {product.reviewCount} reviews
              </a>
            </div>

            <div className="flex items-baseline gap-3">
              <span className="text-3xl font-semibold">{variant && typeof variant.price === 'number' ? formatINR(variant.price) : 'Details pending'}</span>
              {discount > 0 && (
                <>
                  <span className="text-lg text-muted-foreground line-through">{formatINR(variant!.mrp!)}</span>
                  <span className="rounded-sm bg-primary px-2 py-0.5 text-sm font-semibold text-primary-foreground">{discount}% off</span>
                </>
              )}
            </div>
            {variant && typeof variant.price === 'number' && <p className="-mt-4 text-xs text-muted-foreground">MRP inclusive of all taxes</p>}

            {product.shortDescription && <p className="text-pretty leading-relaxed text-foreground/85">{product.shortDescription}</p>}

            {product.variants.length > 0 && <fieldset className="flex flex-col gap-3">
              <legend className="mb-3 text-sm font-medium">Weight: <span className="text-gold">{variant?.weight}</span></legend>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((v) => (
                  <button
                    key={v.weight}
                    type="button"
                    aria-pressed={v.weight === weight}
                    onClick={() => setWeight(v.weight)}
                    className={cn(
                      'flex min-w-20 flex-col items-center rounded-lg border px-4 py-2 text-sm transition-colors',
                      v.weight === weight ? 'border-gold bg-gold/10' : 'border-border hover:border-gold/50',
                      ((v.stock ?? 0) === 0 || typeof v.price !== 'number') && 'opacity-50',
                    )}
                  >
                    <span className="font-medium">{v.weight}</span>
                    <span className="text-xs text-muted-foreground">{typeof v.price === 'number' ? ((v.stock ?? 0) === 0 ? 'Sold out' : formatINR(v.price)) : 'Details pending'}</span>
                  </button>
                ))}
              </div>
              <p className={cn('text-sm', purchasable ? 'text-gold' : 'text-muted-foreground')} aria-live="polite">
                {purchasable ? 'In stock' : 'Variants, prices and availability will be confirmed by DLK.'}
              </p>
            </fieldset>}

            <div className="flex flex-wrap items-center gap-3">
              <QuantityStepper value={qty} onChange={(n) => setQty(Math.max(1, Math.min(20, n)))} label={product.name} />
              <Button
                variant="outline"
                className="h-11 flex-1 border-gold/60 px-6"
              disabled={!purchasable}
                onClick={async () => {
                  if (!variant) return
                  const { data } = await supabase.auth.getUser()
                  if (!data.user) { router.push(`/account?next=${encodeURIComponent(window.location.pathname)}`); return }
                  addToCart(product.id, variant.weight, qty)
                  toast.success(`${qty} × ${product.name} (${variant.weight}) added`)
                  setCartOpen(true)
                }}
              >
                <ShoppingBag /> Add to Cart
              </Button>
              <Button
                className="h-11 flex-1 px-6"
                disabled={!purchasable}
                onClick={async () => {
                  if (!variant) return
                  const { data } = await supabase.auth.getUser()
                  if (!data.user) { router.push(`/account?next=${encodeURIComponent(window.location.pathname)}`); return }
                  addToCart(product.id, variant.weight, qty)
                  router.push('/checkout')
                }}
              >
                Buy Now
              </Button>
            </div>
            <div className="flex gap-4 text-sm">
              <button type="button" onClick={() => toggleWishlist(product.id)} aria-pressed={wished} className="flex items-center gap-2 hover:text-gold">
                <Heart className={cn('size-4', wished && 'fill-primary text-primary')} /> {wished ? 'Wishlisted' : 'Add to wishlist'}
              </button>
              <button type="button" onClick={share} className="flex items-center gap-2 hover:text-gold">
                <Share2 className="size-4" /> Share
              </button>
            </div>

            <ul className="grid grid-cols-3 gap-3 rounded-xl border border-border p-4 text-center text-xs text-muted-foreground">
              <li className="flex flex-col items-center gap-1.5"><Truck className="size-5 text-gold" aria-hidden />Free shipping above ₹999</li>
              <li className="flex flex-col items-center gap-1.5"><PackageCheck className="size-5 text-gold" aria-hidden />Hygienically packed</li>
              <li className="flex flex-col items-center gap-1.5"><ShieldCheck className="size-5 text-gold" aria-hidden />Secure payments</li>
            </ul>

            <div>
              {product.description && <Disclosure title="Description" defaultOpen>
                <p>{product.description}</p>
                {product.descriptionMl && <p className="mt-2" lang="ml">{product.descriptionMl}</p>}
              </Disclosure>}
              {product.ingredients && <Disclosure title="Ingredients">
                <p>{product.ingredients}</p>
              </Disclosure>}
              {product.usage?.length ? <Disclosure title="How to use">
                <ul className="flex list-disc flex-col gap-1 pl-5">
                  {product.usage.map((u) => <li key={u}>{u}</li>)}
                </ul>
              </Disclosure> : null}
              {(product.storage || product.packaging || product.origin) && <Disclosure title="Storage & packaging">
                {product.storage && <p>{product.storage}</p>}
                {product.packaging && <p className="mt-2">{product.packaging}</p>}
                {product.origin && <p className="mt-2">Origin: {product.origin}</p>}
              </Disclosure>}
              {product.nutrition && (
                <Disclosure title="Nutritional information">
                  <table className="w-full text-sm">
                    <tbody>
                      {product.nutrition.map((n) => (
                        <tr key={n.label} className="border-b border-border">
                          <th scope="row" className="py-1.5 text-left font-normal">{n.label}</th>
                          <td className="py-1.5 text-right">{n.value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Disclosure>
              )}
            </div>
          </div>
        </div>
      </div>

      <Reviews product={product} />

      <section aria-labelledby="qa" className="flex flex-col gap-6">
        <h2 id="qa" className="font-serif text-3xl">Questions & answers</h2>
        <ul className="grid gap-4 md:grid-cols-3">
          {questions.map((q) => (
            <li key={q.q} className="flex flex-col gap-2 rounded-xl border border-border p-5">
              <p className="font-medium">Q: {q.q}</p>
              <p className="text-sm leading-relaxed text-muted-foreground">A: {q.a}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="related" className="flex flex-col gap-8">
        <h2 id="related" className="font-serif text-3xl">You may also like</h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-4">
          {[...related, ...fillers].map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      </section>

      {recentlyViewed.length > 0 && (
        <section aria-labelledby="recent" className="flex flex-col gap-8">
          <h2 id="recent" className="font-serif text-3xl">Recently viewed</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-4">
            {recentlyViewed.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}
    </div>
  )
}
