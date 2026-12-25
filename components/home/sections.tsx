import Image from 'next/image'
import Link from 'next/link'
import { Award, Leaf, Lock, PackageCheck, Quote, Truck, Wind } from 'lucide-react'
import { SectionHeading } from '@/components/site/section-heading'
import { ProductCard } from '@/components/product/product-card'
import { RatingStars } from '@/components/product/rating-stars'
import { buttonVariants } from '@/components/ui/button'
import { homepageReviews, blogPosts } from '@/lib/data/content'
import type { Category, Product } from '@/lib/types'
import { cn } from '@/lib/utils'
import { NewsletterForm } from '@/components/home/newsletter-form'

export function CategoryGrid({ categories }: { categories: Category[] }) {
  return (
    <section className="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-20">
      <SectionHeading eyebrow="Shop by category" title="From the spice gardens of Kerala" href="/shop" linkLabel="Shop all spices" />
      <ul className="grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-7">
        {categories.map((c) => (
          <li key={c.id}>
            <Link href={`/shop?category=${c.id}`} className="group flex flex-col items-center gap-3 text-center">
              <span className="relative aspect-square w-full overflow-hidden rounded-full border border-gold/30 transition-colors group-hover:border-gold">
                <Image src={c.image || '/placeholder.svg'} alt="" fill sizes="(min-width: 1024px) 14vw, 45vw" className="object-cover transition-transform duration-700 group-hover:scale-110" />
              </span>
              <span className="text-sm font-medium group-hover:text-gold">{c.name}</span>
              <span className="-mt-2 text-xs text-muted-foreground" lang="ml">
                {c.nameMl}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function ProductRail({
  eyebrow,
  title,
  description,
  products,
  href,
  className,
}: {
  eyebrow: string
  title: string
  description?: string
  products: Product[]
  href: string
  className?: string
}) {
  if (!products.length) return null
  return (
    <section className={cn('py-20', className)}>
      <div className="mx-auto flex max-w-7xl flex-col gap-10 px-4">
        <SectionHeading eyebrow={eyebrow} title={title} description={description} href={href} />
        <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
          {products.slice(0, 4).map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </div>
    </section>
  )
}

export function KeralaSpotlight({ products }: { products: Product[] }) {
  if (!products.length) return null
  return (
    <section className="kerala-lattice border-y border-border bg-charcoal py-20">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 lg:grid-cols-5">
        <div className="flex flex-col justify-center gap-6 lg:col-span-2">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-gold">Kerala Specialities</p>
          <h2 className="text-balance font-serif text-4xl leading-tight md:text-5xl">The flavours that define a Kerala kitchen</h2>
          <p className="text-pretty leading-relaxed text-muted-foreground">
            Smoky kudampuli for meen curry, tangy valan puli for sambar, warming chukku for kaapi, and the twin treasures of the Malabar
            coast — kurumulaku and elam.
          </p>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            {products.map((p) => (
              <div key={p.id} className="flex flex-col rounded-lg border border-border bg-background/40 px-3 py-2">
                <dt className="font-serif text-gold" lang="ml">
                  {p.nameMl}
                </dt>
                <dd className="text-muted-foreground">
                  {p.localName} · {p.name}
                </dd>
              </div>
            ))}
          </dl>
          <Link href="/shop?category=kerala-specialities" className={cn(buttonVariants(), 'h-11 w-fit px-6')}>
            Explore Kerala Specialities
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:col-span-3">
          {products.slice(0, 4).map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </div>
    </section>
  )
}

const reasons = [
  { icon: Award, title: 'Premium quality selection', text: 'Every batch is chosen for colour, aroma and freshness.' },
  { icon: Leaf, title: 'Authentic Indian flavour', text: 'Kerala classics alongside everyday Indian essentials.' },
  { icon: PackageCheck, title: 'Hygienic packaging', text: 'Food-grade, resealable pouches packed with care.' },
  { icon: Wind, title: 'Fresh aroma', text: 'Packed to lock in the essential oils that carry flavour.' },
  { icon: Lock, title: 'Secure checkout', text: 'Trusted payment partners for UPI, cards and net banking.' },
  { icon: Truck, title: 'Reliable delivery', text: 'Carefully packed and shipped across India.' },
]

export function WhyDlk() {
  return (
    <section className="theme-ivory py-20">
      <div className="mx-auto flex max-w-7xl flex-col gap-12 px-4">
        <SectionHeading eyebrow="Why DLK" title="A promise of legacy in every pack" align="center" />
        <ul className="grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {reasons.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-full border border-copper/50 text-copper">
                <Icon className="size-5" aria-hidden />
              </span>
              <div className="flex flex-col gap-1">
                <h3 className="font-serif text-xl">{title}</h3>
                <p className="leading-relaxed text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export function Heritage() {
  return (
    <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-24 lg:grid-cols-2">
      <div className="relative">
        <div className="relative aspect-[4/5] overflow-hidden rounded-2xl">
          <Image src="/images/heritage-plantation.png" alt="Spice plantation in the misty hills of Kerala" fill sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
        </div>
        <div className="absolute -bottom-8 -right-4 hidden aspect-square w-48 overflow-hidden rounded-xl border-4 border-background md:block">
          <Image src="/images/heritage-market.png" alt="Traditional Kerala spice market" fill sizes="192px" className="object-cover" />
        </div>
      </div>
      <div className="flex flex-col gap-6">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-gold">Our Heritage</p>
        <h2 className="text-balance font-serif text-4xl leading-tight md:text-5xl">Where the spice route began</h2>
        <p className="text-pretty text-lg leading-relaxed text-foreground/85">
          For centuries the hills and harbours of Kerala sent pepper, cardamom and ginger across oceans. DLK Spices India carries that
          story forward — bringing the rich aroma, tradition and flavour of Kerala&apos;s finest spices to your kitchen.
        </p>
        <p className="text-pretty leading-relaxed text-muted-foreground">
          We believe a spice should taste of where it comes from. That is our promise of legacy: honest spices, carefully packed, with the
          familiar names you grew up with.
        </p>
        <Link href="/about" className={cn(buttonVariants({ variant: 'outline' }), 'h-11 w-fit border-gold/60 px-6 text-gold hover:bg-gold/10')}>
          Read our story
        </Link>
      </div>
    </section>
  )
}

export function OfferBanner() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-10">
      <div className="kerala-lattice flex flex-col items-start gap-6 rounded-2xl border border-gold/40 bg-primary p-8 text-primary-foreground md:flex-row md:items-center md:justify-between md:p-12">
        <div className="flex flex-col gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-gold">Festive Offer</p>
          <h2 className="text-balance font-serif text-3xl md:text-4xl">10% off your first order</h2>
          <p className="text-primary-foreground/80">
            Use code <span className="rounded bg-charcoal px-2 py-0.5 font-mono text-gold">DLK10</span> at checkout. Preview offer — final
            terms set by DLK.
          </p>
        </div>
        <Link href="/shop?tag=offer" className={cn(buttonVariants({ variant: 'secondary' }), 'h-12 px-8 text-base')}>
          Shop Offers
        </Link>
      </div>
    </section>
  )
}

export function Testimonials() {
  return (
    <section className="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-20">
      <SectionHeading eyebrow="Customer stories" title="Loved in kitchens across India" align="center" />
      <ul className="grid gap-5 md:grid-cols-3">
        {homepageReviews.map((r) => (
          <li key={r.author} className="flex flex-col gap-4 rounded-xl border border-border bg-card p-6">
            <Quote className="size-6 text-copper" aria-hidden />
            <p className="flex-1 text-pretty leading-relaxed">{r.text}</p>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">{r.author}</p>
                <p className="text-xs text-muted-foreground">{r.city}</p>
              </div>
              <RatingStars rating={r.rating} />
            </div>
          </li>
        ))}
      </ul>
      <p className="text-center text-xs text-muted-foreground">Sample reviews shown for preview.</p>
    </section>
  )
}

export function BlogTeaser() {
  return (
    <section className="theme-ivory py-20">
      <div className="mx-auto flex max-w-7xl flex-col gap-10 px-4">
        <SectionHeading eyebrow="Spice Knowledge Centre" title="Recipes, stories and kitchen wisdom" href="/blog" linkLabel="Read the journal" />
        <ul className="grid gap-6 md:grid-cols-3">
          {blogPosts.slice(0, 3).map((p) => (
            <li key={p.slug}>
              <Link href={`/blog/${p.slug}`} className="group flex flex-col gap-4">
                <span className="relative aspect-[4/3] overflow-hidden rounded-xl">
                  <Image src={p.image || '/placeholder.svg'} alt="" fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
                </span>
                <span className="text-xs uppercase tracking-widest text-copper">{p.category}</span>
                <span className="font-serif text-2xl leading-snug group-hover:underline">{p.title}</span>
                <span className="leading-relaxed text-muted-foreground">{p.excerpt}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export function Newsletter() {
  return (
    <section className="mx-auto max-w-3xl px-4 py-20 text-center">
      <div className="flex flex-col items-center gap-5">
        <div className="gold-rule w-24" />
        <h2 className="text-balance font-serif text-3xl md:text-4xl">Join the DLK family</h2>
        <p className="text-pretty leading-relaxed text-muted-foreground">
          Seasonal recipes, new Kerala specialities and members-only offers. No spam — unsubscribe anytime.
        </p>
        <NewsletterForm />
      </div>
    </section>
  )
}
