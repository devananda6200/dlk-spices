import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ShopView } from '@/components/shop/shop-view'
import { ProductCardSkeleton } from '@/components/product/product-card'

export const metadata: Metadata = {
  title: 'Shop Kerala Spices',
  description: 'Shop whole spices, spice powders, curry masalas and Kerala specialities from DLK Spices India.',
}

export default function ShopPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-5 px-4 py-24 md:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </div>
      }
    >
      <ShopView />
    </Suspense>
  )
}
