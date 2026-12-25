import type { Category, Product, ProductTag } from '../types.ts'

export type CategoryRow = { id: string; slug: string; name_en: string; name_ml: string; description: string; image_url: string }
export type VariantRow = {
  id: string; weight_label: string; packaging_label: string | null; mrp_paise: number | null
  selling_price_paise: number | null; is_active: boolean
  inventory: { quantity_on_hand: number } | { quantity_on_hand: number }[] | null
}
export type ProductRow = {
  id: string; slug: string; category_id: string; name_en: string; name_ml: string
  description_en: string | null; description_ml: string | null; short_description_en: string; short_description_ml: string
  spice_type: string; images: string[]; search_terms: string[]; tags: ProductTag[]
  ingredients: string; usage: string[]; storage: string; packaging: string; origin: string
  is_active: boolean; created_at: string; updated_at: string; product_variants: VariantRow[]
}

export function toCategory(row: CategoryRow): Category {
  return { id: row.slug, databaseId: row.id, name: row.name_en, nameMl: row.name_ml, description: row.description, image: row.image_url }
}

export function toProduct(row: ProductRow, categories: CategoryRow[]): Product {
  const category = categories.find((c) => c.id === row.category_id)
  if (!category) throw new Error('Product references an unavailable category.')
  return {
    id: row.id, slug: row.slug, category: category.slug, name: row.name_en, nameMl: row.name_ml,
    description: row.description_en ?? '', descriptionMl: row.description_ml ?? '',
    shortDescription: row.short_description_en, shortDescriptionMl: row.short_description_ml,
    spiceType: row.spice_type, images: row.images, searchTerms: row.search_terms, tags: row.tags,
    ingredients: row.ingredients, usage: row.usage, storage: row.storage, packaging: row.packaging, origin: row.origin,
    rating: 0, reviewCount: 0, soldCount: 0, createdAt: row.created_at, enabled: row.is_active,
    variants: row.product_variants.filter((v) => v.is_active).map((v) => {
      const inventory = Array.isArray(v.inventory) ? v.inventory[0] : v.inventory
      return {
        id: v.id, weight: v.weight_label, packaging: v.packaging_label ?? undefined,
        mrp: v.mrp_paise === null ? undefined : v.mrp_paise / 100,
        price: v.selling_price_paise === null ? undefined : v.selling_price_paise / 100,
        stock: inventory?.quantity_on_hand ?? 0,
      }
    }).sort((a, b) => a.weight.localeCompare(b.weight, 'en', { numeric: true })),
  }
}
