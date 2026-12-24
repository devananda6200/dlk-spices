import { Hero } from '@/components/home/hero'
import {
  BlogTeaser,
  CategoryGrid,
  Heritage,
  KeralaSpotlight,
  Newsletter,
  OfferBanner,
  ProductRail,
  Testimonials,
  WhyDlk,
} from '@/components/home/sections'
import { byTag, products } from '@/lib/data/products'

export default function HomePage() {
  const kerala = ['p-kurumulaku', 'p-elam', 'p-chukku', 'p-kudam-puli', 'p-valan-puli']
    .map((id) => products.find((p) => p.id === id)!)
  const newest = [...products].sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  return (
    <>
      <Hero />
      <CategoryGrid />
      <ProductRail
        eyebrow="Best Sellers"
        title="Kitchen favourites"
        description="The spices our customers reorder again and again."
        products={byTag('bestseller')}
        href="/shop?sort=popular"
        className="border-t border-border"
      />
      <KeralaSpotlight products={kerala} />
      <ProductRail eyebrow="New Arrivals" title="Fresh from the spice store" products={newest} href="/shop?sort=newest" />
      <OfferBanner />
      <WhyDlk />
      <Heritage />
      <ProductRail eyebrow="Trending" title="What India is cooking with" products={byTag('trending')} href="/shop?tag=trending" className="border-t border-border" />
      <Testimonials />
      <BlogTeaser />
      <Newsletter />
    </>
  )
}
