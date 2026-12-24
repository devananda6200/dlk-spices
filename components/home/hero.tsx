import Image from 'next/image'
import Link from 'next/link'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { BRAND } from '@/lib/brand'

export function Hero() {
  return (
    <section className="relative isolate overflow-hidden">
      <Image
        src="/images/hero.png"
        alt="Kerala spices — black pepper, cardamom and cinnamon — arranged in brass bowls on dark wood"
        fill
        priority
        sizes="100vw"
        className="-z-10 object-cover"
      />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-background via-background/85 to-background/20" />
      <div className="mx-auto flex min-h-[78vh] max-w-7xl flex-col justify-center gap-8 px-4 py-20">
        <p className="animate-rise text-xs font-semibold uppercase tracking-[0.4em] text-gold">{BRAND.name} · {BRAND.tagline}</p>
        <h1 className="animate-rise max-w-3xl text-balance font-serif text-5xl leading-[1.05] [animation-delay:120ms] md:text-7xl">
          Pure Spices.
          <br />
          Rich Heritage.
          <br />
          <span className="text-gold">Unforgettable Flavour.</span>
        </h1>
        <p className="animate-rise max-w-xl text-pretty text-lg leading-relaxed text-foreground/80 [animation-delay:240ms]">
          Wholesalers and Exporters of quality Spices, Spice oils and Essential oils.
        </p>
        <div className="animate-rise flex flex-wrap gap-3 [animation-delay:360ms]">
          <Link href="/shop" className={cn(buttonVariants(), 'h-12 px-8 text-base')}>
            Shop Now
          </Link>
          <Link href="/shop?category=kerala-specialities" className={cn(buttonVariants({ variant: 'outline' }), 'h-12 border-gold/60 px-8 text-base text-gold hover:bg-gold/10')}>
            Explore Kerala Spices
          </Link>
        </div>
        <ul className="animate-rise flex flex-wrap gap-x-8 gap-y-2 text-sm text-muted-foreground [animation-delay:480ms]" lang="ml">
          <li>കുരുമുളക്</li>
          <li>ഏലം</li>
          <li>ചുക്ക്</li>
          <li>കുടംപുളി</li>
          <li>വാളൻ പുളി</li>
        </ul>
      </div>
    </section>
  )
}
