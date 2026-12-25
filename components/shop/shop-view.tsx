'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useMemo, useState } from 'react'
import { SlidersHorizontal, X } from 'lucide-react'
import { ProductGrid } from '@/components/product/product-card'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { useCatalogue } from '@/lib/catalogue/context'
import { inStock, lowestPrice, maxDiscount, searchProducts } from '@/lib/catalogue/helpers'
import type { Category, CategoryId } from '@/lib/types'
import { cn } from '@/lib/utils'

const SORTS = [
  { id: 'featured', label: 'Featured' },
  { id: 'popular', label: 'Most popular' },
  { id: 'newest', label: 'Newest' },
  { id: 'price-asc', label: 'Price: Low to High' },
  { id: 'price-desc', label: 'Price: High to Low' },
  { id: 'rating', label: 'Top rated' },
] as const
const WEIGHTS = ['50g', '100g', '200g', '250g', '500g', '1kg']
const PRICE_BANDS = [
  { id: 'u100', label: 'Under ₹100', test: (n: number) => n < 100 },
  { id: '100-250', label: '₹100 – ₹250', test: (n: number) => n >= 100 && n <= 250 },
  { id: 'o250', label: 'Above ₹250', test: (n: number) => n > 250 },
]
const PAGE = 8

type Filters = {
  categories: CategoryId[]
  weights: string[]
  price: string | null
  rating: number
  inStockOnly: boolean
  offersOnly: boolean
}

function Check({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 py-1 text-sm">
      <input type="checkbox" checked={checked} onChange={onChange} className="size-4 accent-[var(--gold)]" />
      <span>{label}</span>
    </label>
  )
}

function FilterPanel({ f, set, categories }: { f: Filters; set: (f: Filters) => void; categories: Category[] }) {
  const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v])
  return (
    <div className="flex flex-col gap-8">
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-2 font-serif text-lg text-gold">Category</legend>
        {categories.map((c) => (
          <Check key={c.id} checked={f.categories.includes(c.id)} onChange={() => set({ ...f, categories: toggle(f.categories, c.id) })} label={c.name} />
        ))}
      </fieldset>
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-2 font-serif text-lg text-gold">Price</legend>
        {PRICE_BANDS.map((b) => (
          <label key={b.id} className="flex cursor-pointer items-center gap-3 py-1 text-sm">
            <input type="radio" name="price" checked={f.price === b.id} onChange={() => set({ ...f, price: b.id })} className="size-4 accent-[var(--gold)]" />
            {b.label}
          </label>
        ))}
        {f.price && (
          <button type="button" onClick={() => set({ ...f, price: null })} className="w-fit text-xs text-gold hover:underline">
            Clear price
          </button>
        )}
      </fieldset>
      <fieldset>
        <legend className="mb-3 font-serif text-lg text-gold">Weight</legend>
        <div className="flex flex-wrap gap-2">
          {WEIGHTS.map((w) => (
            <button
              key={w}
              type="button"
              aria-pressed={f.weights.includes(w)}
              onClick={() => set({ ...f, weights: toggle(f.weights, w) })}
              className={cn('rounded-md border px-3 py-1.5 text-xs', f.weights.includes(w) ? 'border-gold bg-gold/10 text-gold' : 'border-border')}
            >
              {w}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-2 font-serif text-lg text-gold">Rating</legend>
        {[4.5, 4].map((r) => (
          <label key={r} className="flex cursor-pointer items-center gap-3 py-1 text-sm">
            <input type="radio" name="rating" checked={f.rating === r} onChange={() => set({ ...f, rating: r })} className="size-4 accent-[var(--gold)]" />
            {r}★ & above
          </label>
        ))}
      </fieldset>
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-2 font-serif text-lg text-gold">Availability</legend>
        <Check checked={f.inStockOnly} onChange={() => set({ ...f, inStockOnly: !f.inStockOnly })} label="In stock only" />
        <Check checked={f.offersOnly} onChange={() => set({ ...f, offersOnly: !f.offersOnly })} label="On offer" />
      </fieldset>
    </div>
  )
}

export function ShopView() {
  const { products, categories } = useCatalogue()
  const getCategory = (id: string) => categories.find((c) => c.id === id)
  const params = useSearchParams()
  const router = useRouter()
  const q = params.get('q') ?? ''
  const tag = params.get('tag')
  const categoryParam = params.get('category') as CategoryId | null
  const sort = (params.get('sort') as (typeof SORTS)[number]['id']) ?? 'featured'

  const [filters, setFilters] = useState<Filters>({
    categories: categoryParam ? [categoryParam] : [],
    weights: [],
    price: null,
    rating: 0,
    inStockOnly: false,
    offersOnly: tag === 'offer',
  })
  const [visible, setVisible] = useState(PAGE)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [lastKey, setLastKey] = useState(`${categoryParam}|${tag}`)

  // Keep filters in sync when navigating between category links.
  const key = `${categoryParam}|${tag}`
  if (key !== lastKey) {
    setLastKey(key)
    setFilters((f) => ({ ...f, categories: categoryParam ? [categoryParam] : [], offersOnly: tag === 'offer' }))
    setVisible(PAGE)
  }

  const results = useMemo(() => {
    let list = q ? searchProducts(products, q) : products.filter((p) => p.enabled)
    if (tag && tag !== 'offer') list = list.filter((p) => p.tags.includes(tag as never))
    if (filters.categories.length) list = list.filter((p) => filters.categories.includes(p.category))
    if (filters.weights.length) list = list.filter((p) => p.variants.some((v) => filters.weights.includes(v.weight)))
    if (filters.price) {
      const band = PRICE_BANDS.find((b) => b.id === filters.price)!
      list = list.filter((p) => {
        const price = lowestPrice(p)
        return price !== null && band.test(price)
      })
    }
    if (filters.rating) list = list.filter((p) => p.rating >= filters.rating)
    if (filters.inStockOnly) list = list.filter(inStock)
    if (filters.offersOnly) list = list.filter((p) => maxDiscount(p) >= 15 || p.tags.includes('offer'))
    const sorted = [...list]
    if (sort === 'popular') sorted.sort((a, b) => b.soldCount - a.soldCount)
    if (sort === 'newest') sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    if (sort === 'price-asc') sorted.sort((a, b) => (lowestPrice(a) ?? Number.POSITIVE_INFINITY) - (lowestPrice(b) ?? Number.POSITIVE_INFINITY))
    if (sort === 'price-desc') sorted.sort((a, b) => (lowestPrice(b) ?? Number.NEGATIVE_INFINITY) - (lowestPrice(a) ?? Number.NEGATIVE_INFINITY))
    if (sort === 'rating') sorted.sort((a, b) => b.rating - a.rating)
    return sorted
  }, [products, q, tag, filters, sort])

  const activeCount =
    filters.categories.length + filters.weights.length + (filters.price ? 1 : 0) + (filters.rating ? 1 : 0) + (filters.inStockOnly ? 1 : 0) + (filters.offersOnly ? 1 : 0)
  const heading = q ? `Results for “${q}”` : filters.categories.length === 1 ? getCategory(filters.categories[0])?.name ?? 'Shop' : 'All Spices'
  const headingMl = filters.categories.length === 1 && !q ? getCategory(filters.categories[0])?.nameMl : 'സുഗന്ധവ്യഞ്ജനങ്ങൾ'
  const reset = () => setFilters({ categories: [], weights: [], price: null, rating: 0, inStockOnly: false, offersOnly: false })

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-12">
      <div className="flex flex-col gap-2">
        <nav aria-label="Breadcrumb" className="text-xs text-muted-foreground">
          <a href="/" className="hover:text-gold">Home</a> / <span>Shop</span>
        </nav>
        <h1 className="font-serif text-4xl md:text-5xl">{heading}</h1>
        {headingMl && <p className="text-gold" lang="ml">{headingMl}</p>}
      </div>

      <div className="flex items-center justify-between gap-4 border-y border-border py-3">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {results.length} {results.length === 1 ? 'product' : 'products'}
        </p>
        <div className="flex items-center gap-2">
          <Button variant="outline" className="h-9 lg:hidden" onClick={() => setMobileOpen(true)}>
            <SlidersHorizontal />
            Filters{activeCount ? ` (${activeCount})` : ''}
          </Button>
          <label htmlFor="sort" className="sr-only">
            Sort by
          </label>
          <select
            id="sort"
            value={sort}
            onChange={(e) => {
              const p = new URLSearchParams(params.toString())
              p.set('sort', e.target.value)
              router.replace(`/shop?${p.toString()}`, { scroll: false })
            }}
            className="h-9 rounded-md border border-input bg-secondary px-3 text-sm"
          >
            {SORTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-10 lg:grid-cols-[240px_1fr]">
        <aside className="hidden lg:block" aria-label="Filters">
          <div className="sticky top-40 flex flex-col gap-6">
            <FilterPanel f={filters} set={setFilters} categories={categories} />
            {activeCount > 0 && (
              <Button variant="ghost" onClick={reset} className="w-fit text-gold">
                <X /> Clear all filters
              </Button>
            )}
          </div>
        </aside>

        <div className="flex flex-col gap-10">
          {results.length === 0 ? (
            <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-border py-20 text-center">
              <p className="font-serif text-2xl">No spices found</p>
              <p className="text-muted-foreground">Try removing a filter or searching another name.</p>
              <Button variant="outline" onClick={reset}>Clear filters</Button>
            </div>
          ) : (
            <ProductGrid products={results.slice(0, visible)} className="lg:grid-cols-3" />
          )}
          {visible < results.length && (
            <Button variant="outline" className="mx-auto h-11 border-gold/60 px-8 text-gold" onClick={() => setVisible((v) => v + PAGE)}>
              Load more ({results.length - visible} remaining)
            </Button>
          )}
        </div>
      </div>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="overflow-y-auto bg-background p-6">
          <SheetTitle className="font-serif text-2xl">Filters</SheetTitle>
          <FilterPanel f={filters} set={setFilters} categories={categories} />
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={reset}>Clear</Button>
            <Button onClick={() => setMobileOpen(false)}>Show {results.length}</Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
