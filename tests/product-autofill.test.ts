import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { PRODUCT_PHOTOS, PRODUCT_TEMPLATES, findProductTemplate, inputFromProduct, slugFromName, suggestProductDetails } from '../lib/catalogue/templates.ts'
import type { CategoryRow, ProductRow } from '../lib/catalogue/adapter.ts'
import { validateProductInput, type ProductInput } from '../lib/catalogue/validation.ts'

const categories: CategoryRow[] = [{ id: '10000000-0000-4000-8000-000000000001', slug: 'whole-spices', name_en: 'Whole Spices', name_ml: '', description: '', image_url: '' },
  { id: '10000000-0000-4000-8000-000000000002', slug: 'kerala-specialities', name_en: 'Kerala Specialities', name_ml: '', description: '', image_url: '' }]
function empty(name = 'Malabar Tamarind (Kudampuli)'): ProductInput {
  return { name_en: name, name_ml: '', slug: '', category_id: '', spice_type: '', description_en: '', description_ml: '', short_description_en: '', short_description_ml: '',
    images: [], search_terms: [], tags: [], ingredients: '', usage: [], storage: '', packaging: '', origin: '', is_active: false, variants: [] }
}

test('autofill identifies Malabar tamarind before the general tamarind match', () => {
  const suggested = suggestProductDetails(empty(), categories)
  assert.equal(suggested.product.images[0], '/images/products/kudam-puli.png')
  assert.equal(suggested.product.name_ml, 'കുടംപുളി')
  assert.equal(suggested.product.category_id, categories[1].id)
  assert.equal(findProductTemplate(empty('Tamarind (Valan Puli)'))?.key, 'valan-puli')
})

test('all five database seed slugs and legacy slugs have matching existing photos', () => {
  for (const template of PRODUCT_TEMPLATES) for (const slug of template.slugs) {
    const result = suggestProductDetails({ ...empty(template.name), slug }, categories)
    assert.equal(result.product.images[0], `/images/products/${template.key}.png`)
    assert.equal(validateProductInput(result.product, 'https://example.supabase.co').slug, slug)
  }
  for (const photo of PRODUCT_PHOTOS) assert.ok(existsSync(`public${photo.src}`), photo.src)
})

test('autofill preserves all existing content, photos, prices, stock and publishing settings', () => {
  const original = { ...empty(), name_ml: 'Custom name', slug: 'custom-url', category_id: categories[0].id, short_description_en: 'Verified copy', description_en: 'Custom description',
    spice_type: 'Custom type', images: ['/images/hero.png'], search_terms: ['Custom alias'], origin: 'Verified origin', ingredients: 'Verified ingredients',
    is_active: true, variants: [{ id: '20000000-0000-4000-8000-000000000001', weight_label: '100g', packaging_label: 'Verified pouch', mrp_paise: 6000, selling_price_paise: 4999, quantity_on_hand: 7, is_active: true }] }
  const result = suggestProductDetails(original, categories)
  assert.deepEqual(result.product, original)
  assert.deepEqual(result.changed, [])
})

test('autofill never invents variants, prices, stock, ingredients or origin', () => {
  const input = empty()
  const snapshot = structuredClone(input)
  const { product } = suggestProductDetails(input, categories)
  assert.deepEqual(product.variants, [])
  assert.equal(product.ingredients, '')
  assert.equal(product.origin, '')
  assert.equal(product.packaging, '')
  assert.equal(product.is_active, false)
  assert.deepEqual(input, snapshot)
})

test('unknown spices only get a URL slug; translations and photos are not guessed', () => {
  const { product, changed } = suggestProductDetails(empty('A New Spice'), categories)
  assert.equal(product.slug, 'a-new-spice')
  assert.equal(product.name_ml, '')
  assert.deepEqual(product.images, [])
  assert.deepEqual(changed, ['URL slug'])
})

test('URL slugs are normalized and bounded', () => {
  assert.equal(slugFromName('  Black Pepper (Kurumulaku)  '), 'black-pepper-kurumulaku')
  assert.equal(slugFromName('Spice & Herbs'), 'spice-herbs')
  assert.ok(slugFromName('Spice '.repeat(50)).length <= 100)
})

test('existing active and inactive variants retain IDs and exact prices when preparing autofill', () => {
  const base = empty()
  const { variants: _, ...fields } = base
  const row: ProductRow = { ...fields, id: 'owner-product', created_at: '2026-12-25T00:00:00Z', updated_at: '2026-12-25T00:00:00Z', tags: [],
    product_variants: [{ id: 'variant-id', weight_label: '100g', packaging_label: null, mrp_paise: 6000, selling_price_paise: 4999, is_active: false, inventory: { quantity_on_hand: 7 } }] }
  const result = inputFromProduct(row)
  assert.equal(result.variants[0].id, 'variant-id')
  assert.equal(result.variants[0].selling_price_paise, 4999)
  assert.equal(result.variants[0].quantity_on_hand, 7)
  assert.equal(result.variants[0].is_active, false)
})
