import 'server-only'
import { cache } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createServerSupabase } from './supabase'
import { toCategory, toProduct, type CategoryRow, type ProductRow } from '@/lib/catalogue/adapter'
import { CATEGORY_COLUMNS, PRODUCT_COLUMNS } from '@/lib/catalogue/query'
import { diagnoseCatalogueQuery } from '@/lib/catalogue/diagnostics'

export async function readCatalogue(client: SupabaseClient, admin = false) {
  let query = client.from('products').select(PRODUCT_COLUMNS).order('created_at', { ascending: false })
  if (!admin) query = query.eq('is_active', true).eq('product_variants.is_active', true)
  const [categories, products] = await Promise.all([
    client.from('categories').select(CATEGORY_COLUMNS).order('name_en').returns<CategoryRow[]>(),
    query.returns<ProductRow[]>(),
  ])
  if (categories.error || products.error) {
    // Expected setup/outage failures are handled by the storefront's unavailable state.
    // Include HTTP status even when a network failure has no PostgREST error code.
    console.warn('Catalogue unavailable', {
      ...(categories.error ? { categories: diagnoseCatalogueQuery(categories) } : {}),
      ...(products.error ? { products: diagnoseCatalogueQuery(products) } : {}),
    })
    throw new Error('The catalogue is temporarily unavailable. Please try again shortly.')
  }
  return { categories: categories.data ?? [], products: products.data ?? [] }
}

export const getPublicCatalogue = cache(async () => {
  const data = await readCatalogue(createServerSupabase())
  return { products: data.products.map((p) => toProduct(p, data.categories)), categories: data.categories.map(toCategory) }
})
