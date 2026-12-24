import { Star } from 'lucide-react'
import { cn } from '@/lib/utils'

export function RatingStars({ rating, size = 14, className }: { rating: number; size?: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-0.5', className)} role="img" aria-label={`Rated ${rating} out of 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          aria-hidden
          style={{ width: size, height: size }}
          className={cn(i < Math.round(rating) ? 'fill-gold text-gold' : 'text-muted-foreground/40')}
        />
      ))}
    </span>
  )
}
