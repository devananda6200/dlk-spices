'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { Heart, Menu, Search, ShoppingBag, User, ShieldCheck, Leaf, Sparkles } from 'lucide-react'
import { Logo } from '@/components/brand/logo'
import { SearchBox } from '@/components/site/search-box'
import { useStore } from '@/lib/store'
import { cn } from '@/lib/utils'

export const NAV = [
  { href: '/', label: 'Home' },
  { href: '/shop', label: 'Shop All' },
  { href: '/shop?category=whole-spices', label: 'Whole Spices' },
  { href: '/shop?category=spice-powders', label: 'Spice Powders' },
  { href: '/shop?category=curry-masalas', label: 'Masala Blends' },
  { href: '/shop?category=kerala-specialities', label: 'Kerala Specialities' },
  { href: '/about', label: 'About Us' },
  { href: '/contact', label: 'Contact' },
]

function AnnouncementBar() {
  const items = [
    { icon: Sparkles, text: 'Premium Indian Spices' },
    { icon: Leaf, text: 'Authentic Kerala Flavours' },
    { icon: ShieldCheck, text: 'Secure Shopping' },
  ]
  return (
    <div className="announcement-strip border-b border-border bg-charcoal" aria-label="Store highlights">
      <div className="announcement-track">
        {[0, 1].map((copy) => <ul key={copy} aria-hidden={copy === 1} className="announcement-group text-xs text-muted-foreground">
          {items.map(({ icon: Icon, text }) => <li key={text} className="flex shrink-0 items-center gap-2"><Icon className="size-3.5 text-gold" aria-hidden />{text}</li>)}
        </ul>)}
      </div>
    </div>
  )
}

function IconLink({ href, label, children, badge }: { href: string; label: string; children: React.ReactNode; badge?: number }) {
  return (
    <Link href={href} aria-label={label} className="relative flex size-10 items-center justify-center rounded-full hover:bg-secondary">
      {children}
      {!!badge && (
        <span className="absolute -right-0.5 -top-0.5 flex min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[0.65rem] font-semibold text-primary-foreground">
          {badge}
        </span>
      )}
    </Link>
  )
}

export function Header() {
  const pathname = usePathname()
  const { cartCount, wishlist, setCartOpen, hydrated } = useStore()
  const [searchOpen, setSearchOpen] = useState(false)

  return (
    <header className="sticky top-0 z-40">
      <AnnouncementBar />
      <div className="border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3">
          <details className="mobile-menu lg:hidden">
            <summary aria-label="Open menu" className="flex size-10 cursor-pointer list-none items-center justify-center rounded-full hover:bg-secondary"><Menu className="size-5" /></summary>
            <nav aria-label="Mobile navigation" className="absolute left-0 top-full z-50 max-h-[75vh] w-full overflow-y-auto border-b border-border bg-background px-6 py-4 shadow-xl">
              <ul>{NAV.map((item) => <li key={item.href}><a href={item.href} className="block border-b border-border py-3 font-serif text-lg hover:text-gold">{item.label}</a></li>)}</ul>
            </nav>
          </details>
          <Logo />
          <div className="ml-auto hidden w-full max-w-sm md:block">
            <SearchBox />
          </div>
          <div className="ml-auto flex items-center gap-1 md:ml-2">
            <button
              type="button"
              onClick={() => setSearchOpen((s) => !s)}
              aria-label="Search"
              aria-expanded={searchOpen}
              className="flex size-10 items-center justify-center rounded-full hover:bg-secondary md:hidden"
            >
              <Search className="size-5" />
            </button>
            <IconLink href="/account" label="Account">
              <User className="size-5" />
            </IconLink>
            <IconLink href="/account/wishlist" label={`Wishlist, ${wishlist.length} items`} badge={hydrated ? wishlist.length : 0}>
              <Heart className="size-5" />
            </IconLink>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Open cart, ${cartCount} items`}
              className="relative flex size-10 items-center justify-center rounded-full hover:bg-secondary"
            >
              <ShoppingBag className="size-5" />
              {hydrated && cartCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[0.65rem] font-semibold text-primary-foreground">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
        {searchOpen && (
          <div className="px-4 pb-3 md:hidden">
            <SearchBox autoFocus onNavigate={() => setSearchOpen(false)} />
          </div>
        )}
        <nav aria-label="Main" className="hidden border-t border-border lg:block">
          <ul className="mx-auto flex max-w-7xl items-center justify-center gap-8 px-4">
            {NAV.map((item) => {
              const active = item.href === pathname
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={cn(
                      'relative block py-3 text-sm tracking-wide transition-colors hover:text-gold',
                      active ? 'text-gold' : 'text-foreground/85',
                    )}
                  >
                    {item.label}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
      </div>

    </header>
  )
}
