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
import { getPublicCatalogue } from '@/lib/server/catalogue'

export default async function HomePage() {
  const { products, categories } = await getPublicCatalogue().catch(() => ({ products: [], categories: [] }))
  const byTag = (tag: string) => products.filter((p) => p.tags.some((t) => t === tag))
  const kerala = products.filter((p) => p.tags.includes('kerala') || p.category === 'kerala-specialities')
  const newest = [...products].sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  return (
    <>
      <Hero />
      <CategoryGrid categories={categories} />
      {products.length === 0 && <p className="mx-auto max-w-7xl px-4 py-8 text-muted-foreground">Our catalogue is being prepared. Please check back soon.</p>}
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
