'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Clock, Search, X } from 'lucide-react'
import { matchesProductSearch, products } from '@/lib/data/products'
import { formatINR } from '@/lib/pricing'
import { useStore } from '@/lib/store'
import { lowestPrice } from '@/lib/data/products'

export function searchProducts(q: string) {
  const term = q.trim().toLowerCase()
  if (!term) return []
  return products.filter((p) => matchesProductSearch(p, term) || [p.spiceType, p.category].some((f) => f.toLowerCase().includes(term)))
}

export function SearchBox({ onNavigate, autoFocus }: { onNavigate?: () => void; autoFocus?: boolean }) {
  const router = useRouter()
  const { searchHistory, addSearch, clearSearchHistory } = useStore()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const results = useMemo(() => searchProducts(query).slice(0, 6), [query])
  const popular = ['Kurumulaku', 'Elam', 'Kudampuli', 'Chukku', 'Garam Masala']

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const submit = (term: string) => {
    if (!term.trim()) return
    addSearch(term)
    setOpen(false)
    onNavigate?.()
    router.push(`/shop?q=${encodeURIComponent(term.trim())}`)
  }

  return (
    <div ref={ref} className="relative w-full">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          submit(query)
        }}
        className="flex h-10 items-center gap-2 rounded-full border border-input bg-secondary px-4 focus-within:border-gold"
      >
        <Search className="size-4 text-muted-foreground" aria-hidden />
        <label htmlFor="site-search" className="sr-only">
          Search spices
        </label>
        <input
          id="site-search"
          autoFocus={autoFocus}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
          placeholder="Search kurumulaku, elam, masala…"
          autoComplete="off"
          className="h-full w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
        {query && (
          <button type="button" onClick={() => setQuery('')} aria-label="Clear search">
            <X className="size-4 text-muted-foreground" />
          </button>
        )}
      </form>

      {open && (
        <div className="absolute left-0 right-0 top-12 z-50 flex flex-col gap-4 rounded-xl border border-border bg-popover p-4 shadow-2xl">
          {query ? (
            results.length ? (
              <ul className="flex flex-col gap-1" aria-label="Suggestions">
                {results.map((p) => (
                  <li key={p.id}>
                    <Link
                      href={`/product/${p.slug}`}
                      onClick={() => {
                        addSearch(query)
                        setOpen(false)
                        onNavigate?.()
                      }}
                      className="flex items-center gap-3 rounded-lg p-2 hover:bg-secondary"
                    >
                      <Image src={p.images[0] || '/placeholder.svg'} alt="" width={44} height={44} className="rounded-md object-cover" />
                      <span className="flex flex-1 flex-col">
                        <span className="text-sm">{p.localName ? `${p.localName} · ${p.name}` : p.name}</span>
                        <span className="text-xs text-gold" lang="ml">
                          {p.nameMl}
                        </span>
                      </span>
                      <span className="text-sm text-muted-foreground">{lowestPrice(p) === null ? 'Details pending' : `from ${formatINR(lowestPrice(p)!)}`}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No spices match “{query}”. Try another name in English or Malayalam.</p>
            )
          ) : (
            <>
              {searchHistory.length > 0 && (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs uppercase tracking-widest text-muted-foreground">Recent searches</p>
                    <button type="button" onClick={clearSearchHistory} className="text-xs text-gold hover:underline">
                      Clear
                    </button>
                  </div>
                  <ul className="flex flex-col">
                    {searchHistory.map((t) => (
                      <li key={t}>
                        <button
                          type="button"
                          onClick={() => submit(t)}
                          className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-secondary"
                        >
                          <Clock className="size-3.5 text-muted-foreground" />
                          {t}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="flex flex-col gap-2">
                <p className="text-xs uppercase tracking-widest text-muted-foreground">Popular</p>
                <div className="flex flex-wrap gap-2">
                  {popular.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => submit(t)}
                      className="rounded-full border border-border px-3 py-1 text-xs hover:border-gold hover:text-gold"
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
