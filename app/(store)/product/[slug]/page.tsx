import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ProductDetail } from '@/components/product/product-detail'
import { getPublicCatalogue } from '@/lib/server/catalogue'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const { products } = await getPublicCatalogue()
  const p = products.find((p) => p.slug === slug)
  if (!p) return { title: 'Product not found' }
  const title = p.localName ? `${p.localName} (${p.name}) – ${p.nameMl}` : `${p.name} – ${p.nameMl}`
  return {
    title,
    description: p.shortDescription,
    openGraph: { title, description: p.shortDescription, images: p.images.slice(0, 1) },
  }
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const { products } = await getPublicCatalogue()
  const product = products.find((p) => p.slug === slug)
  if (!product) notFound()

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    alternateName: [product.nameMl, product.localName].filter(Boolean),
    description: product.shortDescription,
    image: product.images,
    brand: { '@type': 'Brand', name: 'DLK Spices India' },
    offers: product.variants.filter((v) => typeof v.price === 'number' && typeof v.stock === 'number').map((v) => ({
      '@type': 'Offer',
      priceCurrency: 'INR',
      price: v.price,
      sku: `${product.id}-${v.weight}`,
      availability: v.stock! > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    })),
  }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <ProductDetail product={product} />
    </>
  )
}
