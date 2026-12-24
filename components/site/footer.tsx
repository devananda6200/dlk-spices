import Link from 'next/link'
import { Mail, MapPin } from 'lucide-react'
import { Logo } from '@/components/brand/logo'

const columns = [
  {
    title: 'Shop',
    links: [
      ['/shop', 'All Spices'],
      ['/shop?category=whole-spices', 'Whole Spices'],
      ['/shop?category=spice-powders', 'Spice Powders'],
      ['/shop?category=curry-masalas', 'Masala Blends'],
      ['/shop?category=kerala-specialities', 'Kerala Specialities'],
    ],
  },
  {
    title: 'Help',
    links: [
      ['/track-order', 'Track Order'],
      ['/faq', 'FAQ'],
      ['/policies/shipping', 'Shipping Policy'],
      ['/policies/returns', 'Return & Refund'],
      ['/contact', 'Contact Us'],
    ],
  },
  {
    title: 'Company',
    links: [
      ['/about', 'About DLK'],
      ['/blog', 'Spice Knowledge Centre'],
      ['/policies/privacy', 'Privacy Policy'],
      ['/policies/terms', 'Terms & Conditions'],
      ['/admin', 'Admin'],
    ],
  },
]

export function Footer() {
  return (
    <footer className="kerala-lattice border-t border-border bg-charcoal">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 md:grid-cols-2 lg:grid-cols-5">
        <div className="flex flex-col gap-5 lg:col-span-2">
          <Logo />
          <p className="max-w-sm text-pretty text-sm leading-relaxed text-muted-foreground">
            Bringing the rich aroma, tradition and flavour of Kerala&apos;s finest spices to your kitchen. A promise of legacy in every pack.
          </p>
          <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
            <li className="flex items-center gap-2">
              <MapPin className="size-4 text-gold" aria-hidden /> Kerala, India
            </li>
            <li className="flex items-center gap-2">
              <Mail className="size-4 text-gold" aria-hidden /> hello@dlkspices.in
            </li>
          </ul>
        </div>
        {columns.map((col) => (
          <nav key={col.title} aria-label={col.title} className="flex flex-col gap-4">
            <h3 className="font-serif text-lg text-gold">{col.title}</h3>
            <ul className="flex flex-col gap-2.5 text-sm">
              {col.links.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="text-muted-foreground hover:text-foreground">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-muted-foreground md:flex-row">
          <p>© {new Date().getFullYear()} DLK Spices India. All rights reserved.</p>
          <p>Prices in INR, inclusive of applicable GST.</p>
        </div>
      </div>
    </footer>
  )
}
