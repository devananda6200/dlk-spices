export class ValidationError extends Error {}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
export const PRODUCT_TAGS = ['bestseller', 'new', 'trending', 'offer', 'kerala'] as const

export type VariantInput = {
  id?: string
  weight_label: string
  packaging_label: string
  mrp_paise: number | null
  selling_price_paise: number | null
  quantity_on_hand: number
  is_active: boolean
}

export type ProductInput = {
  slug: string
  category_id: string
  name_en: string
  name_ml: string
  description_en: string
  description_ml: string
  short_description_en: string
  short_description_ml: string
  spice_type: string
  search_terms: string[]
  images: string[]
  tags: string[]
  ingredients: string
  usage: string[]
  storage: string
  packaging: string
  origin: string
  is_active: boolean
  variants: VariantInput[]
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ValidationError('Expected an object.')
  return value as Record<string, unknown>
}

function text(value: unknown, label: string, max: number, required = false) {
  if (typeof value !== 'string') throw new ValidationError(`${label} must be text.`)
  const result = value.trim()
  if (result.length > max || (required && !result)) throw new ValidationError(`${label} must contain ${required ? '1' : '0'}–${max} characters.`)
  return result
}

function bool(value: unknown, label: string) {
  if (typeof value !== 'boolean') throw new ValidationError(`${label} must be true or false.`)
  return value
}

function list(value: unknown, label: string, maxItems: number, maxLength: number) {
  if (!Array.isArray(value) || value.length > maxItems) throw new ValidationError(`${label} must be a list of at most ${maxItems} items.`)
  return [...new Set(value.map((item) => text(item, label, maxLength, true)))]
}

function integer(value: unknown, label: string, max: number): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0 || value > max) throw new ValidationError(`${label} must be a whole number between 0 and ${max}.`)
  return value
}

export function isAllowedImage(value: string, supabaseUrl: string) {
  if (/^\/images\/[a-zA-Z0-9/_-]+\.(png|jpe?g|webp|avif)$/.test(value)) return !value.includes('//')
  try {
    const image = new URL(value)
    return image.protocol === 'https:' && image.origin === new URL(supabaseUrl).origin && !image.username && !image.password &&
      image.pathname.startsWith('/storage/v1/object/public/product-images/') && !image.search && !image.hash &&
      /\.(png|jpe?g|webp|avif)$/i.test(image.pathname)
  } catch { return false }
}

export function validateProductInput(input: unknown, supabaseUrl: string): ProductInput {
  const p = record(input)
  const slug = text(p.slug, 'Slug', 100, true)
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new ValidationError('Slug must use lowercase letters, numbers and single hyphens.')
  const categoryId = text(p.category_id, 'Category', 36, true)
  if (!UUID.test(categoryId)) throw new ValidationError('Select a valid category.')
  const images = list(p.images, 'Images', 8, 1000)
  if (images.some((image) => !isAllowedImage(image, supabaseUrl))) throw new ValidationError('Use local /images/ files or images in this project’s product-images bucket.')
  const tags = list(p.tags, 'Tags', 5, 20)
  if (tags.some((tag) => !(PRODUCT_TAGS as readonly string[]).includes(tag))) throw new ValidationError('Unknown product tag.')
  if (!Array.isArray(p.variants) || p.variants.length > 20) throw new ValidationError('A product can have at most 20 variants.')
  const weights = new Set<string>()
  const ids = new Set<string>()
  const variants = p.variants.map((input): VariantInput => {
    const v = record(input)
    const weight = text(v.weight_label, 'Weight', 30, true)
    if (weights.has(weight.toLowerCase())) throw new ValidationError('Variant weights must be unique.')
    weights.add(weight.toLowerCase())
    const id = v.id === undefined ? undefined : text(v.id, 'Variant ID', 36, true)
    if (id && (!UUID.test(id) || ids.has(id))) throw new ValidationError('Invalid or duplicate variant ID.')
    if (id) ids.add(id)
    const price = v.selling_price_paise === null ? null : integer(v.selling_price_paise, 'Selling price in paise', 100_000_000)
    const mrp = v.mrp_paise === null ? null : integer(v.mrp_paise, 'MRP in paise', 100_000_000)
    const active = bool(v.is_active, 'Variant active')
    if (active && (price === null || price === 0 || mrp === null)) throw new ValidationError('Active variants require a positive selling price and MRP.')
    if (price !== null && mrp !== null && price > mrp) throw new ValidationError('Selling price cannot exceed MRP.')
    return { ...(id ? { id } : {}), weight_label: weight, packaging_label: text(v.packaging_label, 'Variant packaging', 200),
      mrp_paise: mrp, selling_price_paise: price, quantity_on_hand: integer(v.quantity_on_hand, 'Stock', 1_000_000), is_active: active }
  })
  // Explicit fields prevent role, rating, IDs or arbitrary database columns being mass-assigned.
  return {
    slug, category_id: categoryId, images, tags, variants,
    name_en: text(p.name_en, 'English name', 200, true), name_ml: text(p.name_ml, 'Malayalam name', 200, true),
    description_en: text(p.description_en, 'Description', 10000), description_ml: text(p.description_ml, 'Malayalam description', 10000),
    short_description_en: text(p.short_description_en, 'Short description', 500), short_description_ml: text(p.short_description_ml, 'Malayalam short description', 500),
    spice_type: text(p.spice_type, 'Spice type', 100), search_terms: list(p.search_terms, 'Search terms', 30, 100),
    ingredients: text(p.ingredients, 'Ingredients', 2000), usage: list(p.usage, 'Usage', 20, 500),
    storage: text(p.storage, 'Storage', 2000), packaging: text(p.packaging, 'Packaging', 500), origin: text(p.origin, 'Origin', 200),
    is_active: bool(p.is_active, 'Published'),
  }
}
