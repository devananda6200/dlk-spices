import type { Product } from '../types.ts'

export function matchesProductSearch(product: Product, query: string) {
  const term = query.trim().toLocaleLowerCase()
  if (!term) return false
  return [product.name, product.nameMl, product.localName ?? '', ...(product.searchTerms ?? [])]
    .filter((name) => name.trim().length > 0)
    .some((name) => name.toLocaleLowerCase().includes(term) || term.includes(name.toLocaleLowerCase()))
}

export function searchProducts(products: Product[], query: string) {
  const term = query.trim().toLocaleLowerCase()
  return term ? products.filter((p) => matchesProductSearch(p, term) || [p.spiceType, p.category].some((s) => s.toLocaleLowerCase().includes(term))) : []
}

export function recommendProductsForQuery(products: Product[], query: string) {
  const identified = products.find((p) => matchesProductSearch(p, query))
  if (!identified) return []
  return [identified, ...products.filter((p) => p.id !== identified.id && p.category === identified.category)].slice(0, 4)
}

export function lowestPrice(product: Product) {
  const prices = product.variants.flatMap((v) => typeof v.price === 'number' ? [v.price] : [])
  return prices.length ? Math.min(...prices) : null
}

export const maxDiscount = (p: Product) => Math.max(0, ...p.variants.map((v) =>
  typeof v.mrp === 'number' && typeof v.price === 'number' && v.mrp > 0 ? Math.round((v.mrp - v.price) / v.mrp * 100) : 0))
export const inStock = (p: Product) => p.variants.some((v) => (v.stock ?? 0) > 0 && typeof v.price === 'number')
export const totalStock = (p: Product) => p.variants.reduce((sum, v) => sum + (v.stock ?? 0), 0)
