import type { CategoryRow, ProductRow } from './adapter.ts'
import type { ProductInput } from './validation.ts'

// Existing project assets and neutral draft copy. No invented sourcing, prices, stock or claims.
export const PRODUCT_TEMPLATES = [
  { key: 'kurumulaku', name: 'Black Pepper (Kurumulaku)', nameMl: 'കുരുമുളക്', category: 'whole-spices', spiceType: 'Pepper',
    aliases: ['Black Pepper', 'Kurumulaku'], slugs: ['black-pepper-kurumulaku', 'kurumulaku-black-pepper'],
    short: 'Black pepper, also known as Kurumulaku.', description: 'Black pepper (Kurumulaku) is a familiar spice for everyday cooking. Choose a pack size to see pricing and availability.' },
  { key: 'elam', name: 'Cardamom (Elam)', nameMl: 'ഏലം', category: 'whole-spices', spiceType: 'Cardamom',
    aliases: ['Green Cardamom', 'Cardamom', 'Elam'], slugs: ['cardamom-elam', 'elam-green-cardamom'],
    short: 'Cardamom, also known as Elam.', description: 'Cardamom (Elam) is used in sweet and savoury cooking. Choose a pack size to see pricing and availability.' },
  { key: 'chukku', name: 'Dry Ginger (Chukku)', nameMl: 'ചുക്ക്', category: 'kerala-specialities', spiceType: 'Ginger',
    aliases: ['Dry Ginger', 'Chukku'], slugs: ['dry-ginger-chukku', 'chukku-dry-ginger'],
    short: 'Dry ginger, also known as Chukku.', description: 'Dry ginger (Chukku) is used in cooking and spiced drinks. Choose a pack size to see pricing and availability.' },
  { key: 'valan-puli', name: 'Tamarind (Valan Puli)', nameMl: 'വാളൻപുളി', category: 'kerala-specialities', spiceType: 'Souring agent',
    aliases: ['Valan Puli', 'Tamarind'], slugs: ['tamarind-valan-puli', 'valan-puli-tamarind'],
    short: 'Tamarind, also known as Valan Puli.', description: 'Tamarind (Valan Puli) adds sourness to cooking. Choose a pack size to see pricing and availability.' },
  { key: 'kudam-puli', name: 'Malabar Tamarind (Kudampuli)', nameMl: 'കുടംപുളി', category: 'kerala-specialities', spiceType: 'Souring agent',
    aliases: ['Malabar Tamarind', 'Kudampuli', 'Kudam Puli'], slugs: ['malabar-tamarind-kudampuli', 'kudam-puli-malabar-tamarind'],
    short: 'Malabar tamarind, also known as Kudampuli.', description: 'Malabar tamarind (Kudampuli) is a souring ingredient used in Kerala cooking. Choose a pack size to see pricing and availability.' },
] as const

export const PRODUCT_PHOTOS = [
  ...PRODUCT_TEMPLATES.map((p) => ({ label: p.name, src: `/images/products/${p.key}.png` })),
  ...[
    ['turmeric', 'Turmeric'], ['chilli-powder', 'Chilli Powder'], ['coriander', 'Coriander'], ['cloves', 'Cloves'],
    ['cinnamon', 'Cinnamon'], ['cumin', 'Cumin'], ['fennel', 'Fennel'], ['mustard', 'Mustard'], ['fenugreek', 'Fenugreek'],
    ['nutmeg', 'Nutmeg'], ['garam-masala', 'Garam Masala'], ['chicken-masala', 'Chicken Masala'],
    ['fish-masala', 'Fish Masala'], ['sambar-powder', 'Sambar Powder'], ['pepper-powder', 'Pepper Powder'], ['curry-leaves', 'Curry Leaves'],
  ].map(([key, label]) => ({ label, src: `/images/products/${key}.png` })),
]

export function slugFromName(name: string) {
  return name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 100).replace(/-$/, '')
}

const normalized = (value: string) => value.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

export function findProductTemplate(product: Pick<ProductInput, 'name_en' | 'name_ml' | 'slug'>) {
  const slugMatch = PRODUCT_TEMPLATES.find((p) => (p.slugs as readonly string[]).includes(product.slug))
  if (slugMatch) return slugMatch
  const name = normalized(product.name_en)
  // Prefer the specific "Malabar Tamarind" match over the more general "Tamarind".
  return PRODUCT_TEMPLATES.map((template) => ({ template, score: Math.max(0,
    ...[template.name, template.nameMl, ...template.aliases].map((alias) => {
      const term = normalized(alias)
      return (name && (` ${name} `).includes(` ${term} `)) || normalized(product.name_ml) === term ? term.length : 0
    })) })).filter((match) => match.score > 0).sort((a, b) => b.score - a.score)[0]?.template
}

export function inputFromProduct(row: ProductRow): ProductInput {
  return {
    slug: row.slug, category_id: row.category_id, name_en: row.name_en, name_ml: row.name_ml,
    description_en: row.description_en ?? '', description_ml: row.description_ml ?? '',
    short_description_en: row.short_description_en, short_description_ml: row.short_description_ml,
    spice_type: row.spice_type, images: [...row.images], search_terms: [...row.search_terms], tags: [...row.tags],
    ingredients: row.ingredients, usage: [...row.usage], storage: row.storage, packaging: row.packaging, origin: row.origin, is_active: row.is_active,
    variants: row.product_variants.map((v) => ({
      id: v.id, weight_label: v.weight_label, packaging_label: v.packaging_label ?? '', mrp_paise: v.mrp_paise,
      selling_price_paise: v.selling_price_paise, is_active: v.is_active,
      quantity_on_hand: (Array.isArray(v.inventory) ? v.inventory[0] : v.inventory)?.quantity_on_hand ?? 0,
    })),
  }
}

export function suggestProductDetails(input: ProductInput, categories: CategoryRow[]) {
  const product: ProductInput = { ...input, images: [...input.images], search_terms: [...input.search_terms] }
  const changed: string[] = []
  if (!product.slug.trim() && product.name_en.trim()) {
    product.slug = slugFromName(product.name_en)
    if (product.slug) changed.push('URL slug')
  }
  const template = findProductTemplate(product)
  if (template) {
    const defaults = { name_ml: template.nameMl, spice_type: template.spiceType, short_description_en: template.short, description_en: template.description }
    for (const key of Object.keys(defaults) as (keyof typeof defaults)[]) {
      if (!product[key].trim()) { product[key] = defaults[key]; changed.push(key) }
    }
    if (!product.category_id) {
      const category = categories.find((c) => c.slug === template.category)
      if (category) { product.category_id = category.id; changed.push('category') }
    }
    if (!product.images.length) { product.images = [`/images/products/${template.key}.png`]; changed.push('photo') }
    if (!product.search_terms.length) { product.search_terms = [...template.aliases, template.nameMl]; changed.push('search aliases') }
  }
  return { product, changed }
}
