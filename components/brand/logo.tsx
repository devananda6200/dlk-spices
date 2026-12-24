import Link from 'next/link'
import { cn } from '@/lib/utils'
import { BRAND } from '@/lib/brand'

/**
 * Wordmark placeholder. Replace the inner markup with the official
 * DLK Spices India logo file (e.g. <Image src="/brand/dlk-logo.png" />)
 * without distorting or recolouring it.
 */
export function Logo({ className, href = '/' }: { className?: string; href?: string }) {
  return (
    <Link href={href} className={cn('group flex items-center gap-3', className)} aria-label={`${BRAND.name} — home`}>
      <span className="flex size-11 items-center justify-center rounded-full border border-gold/60 bg-charcoal font-serif text-lg tracking-wider text-gold">
        DLK
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-serif text-lg tracking-[0.18em] text-foreground">DLK SPICES</span>
        <span className="text-[0.65rem] uppercase tracking-[0.32em] text-gold">{BRAND.tagline}</span>
      </span>
    </Link>
  )
}
