import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validateProductInput, isAllowedImage, ValidationError } from '../lib/catalogue/validation.ts'
import { toProduct, type ProductRow, type CategoryRow } from '../lib/catalogue/adapter.ts'
import { rupeesToPaise } from '../lib/catalogue/money.ts'
import { searchProducts, recommendProductsForQuery } from '../lib/catalogue/helpers.ts'
import { parseStoredState } from '../lib/cart-storage.ts'

const url = 'https://example.supabase.co'
const categoryId = '10000000-0000-4000-8000-000000000001'
const productId = '20000000-0000-4000-8000-000000000001'
const category: CategoryRow = { id: categoryId, slug: 'whole-spices', name_en: 'Whole Spices', name_ml: 'മുഴു സുഗന്ധവ്യഞ്ജനങ്ങൾ', description: '', image_url: '/images/hero.png' }
const valid = () => ({
  slug: 'black-pepper', category_id: categoryId, name_en: 'Black Pepper', name_ml: 'കുരുമുളക്',
  description_en: '', description_ml: '', short_description_en: '', short_description_ml: '', spice_type: 'Pepper',
  images: ['/images/products/kurumulaku.png'], search_terms: ['Kurumulaku'], tags: ['kerala'],
  ingredients: '', usage: [], storage: '', packaging: '', origin: '', is_active: false,
  variants: [{ weight_label: '100g', packaging_label: '', mrp_paise: 6000 as number | null, selling_price_paise: 4999 as number | null, quantity_on_hand: 4, is_active: true }],
})

test('valid product prices remain integer paise and extra privileged fields are discarded', () => {
  const parsed = validateProductInput({ ...valid(), role: 'admin', rating: 5, id: 'injected' }, url)
  assert.equal(parsed.variants[0].selling_price_paise, 4999)
  assert.equal(Object.hasOwn(parsed, 'role'), false)
  assert.equal(Object.hasOwn(parsed, 'rating'), false)
  assert.equal(Object.hasOwn(parsed, 'id'), false)
})

for (const [label, change] of Object.entries({
  'negative price': { selling_price_paise: -1 }, 'fractional paise': { selling_price_paise: 49.99 },
  'string price': { selling_price_paise: '4999' }, 'price above MRP': { selling_price_paise: 6001 },
  'zero active price': { selling_price_paise: 0 }, 'missing active price': { selling_price_paise: null },
  'missing active MRP': { mrp_paise: null }, 'negative stock': { quantity_on_hand: -1 },
  'fractional stock': { quantity_on_hand: 0.5 }, 'oversized stock': { quantity_on_hand: 1_000_001 },
  'string availability': { is_active: 'true' },
})) test(`rejects ${label}`, () => {
  const input = valid()
  assert.throws(() => validateProductInput({ ...input, variants: [{ ...input.variants[0], ...change }] }, url), ValidationError)
})

test('rejects malformed identity, oversized descriptions, unknown tags and duplicate weights', () => {
  for (const change of [{ slug: '../admin' }, { category_id: 'p-local-id' }, { name_en: '' }, { description_en: 'x'.repeat(10001) }, { tags: ['admin'] }]) {
    assert.throws(() => validateProductInput({ ...valid(), ...change }, url), ValidationError)
  }
  const input = valid()
  assert.throws(() => validateProductInput({ ...input, variants: [input.variants[0], { ...input.variants[0], weight_label: '100G' }] }, url), ValidationError)
})

test('unconfigured draft variants can omit prices', () => {
  const input = valid()
  input.variants[0] = { ...input.variants[0], is_active: false, mrp_paise: null, selling_price_paise: null }
  assert.equal(validateProductInput(input, url).variants[0].selling_price_paise, null)
})

test('image URLs reject external hosts, scripts, SVG and protocol-relative URLs', () => {
  assert.equal(isAllowedImage('/images/products/pepper.png', url), true)
  assert.equal(isAllowedImage(`${url}/storage/v1/object/public/product-images/pepper.webp`, url), true)
  for (const image of ['javascript:alert(1)', '//evil.test/image.png', 'https://evil.test/image.png', `${url}.evil.test/image.png`, '/images/../secret.png', '/images/test.svg', `${url}/storage/v1/object/public/private/test.png`]) {
    assert.equal(isAllowedImage(image, url), false, image)
  }
})

test('decimal rupees convert exactly without rounding', () => {
  assert.equal(rupeesToPaise('49.99'), 4999)
  assert.equal(rupeesToPaise('0.29'), 29)
  assert.equal(rupeesToPaise('100'), 10000)
  assert.equal(rupeesToPaise('100.5'), 10050)
  assert.equal(rupeesToPaise(''), null)
  for (const value of ['1e4', '-1', '0.001', 'NaN', 'Infinity']) assert.throws(() => rupeesToPaise(value), ValidationError)
})

function row(): ProductRow {
  const p = valid()
  const { variants, ...fields } = p
  return { ...fields, id: productId, tags: ['kerala'], created_at: '2026-12-25T00:00:00Z', updated_at: '2026-12-25T00:00:00Z',
    product_variants: [{ ...variants[0], id: categoryId, inventory: { quantity_on_hand: 4 } }] }
}

test('database adapter converts paise and excludes inactive variants', () => {
  const p = row()
  p.product_variants.push({ ...p.product_variants[0], id: productId, is_active: false })
  const product = toProduct(p, [category])
  assert.equal(product.category, 'whole-spices')
  assert.equal(product.variants.length, 1)
  assert.equal(product.variants[0].price, 49.99)
  assert.equal(product.variants[0].stock, 4)
  assert.equal(product.reviewCount, 0)
})

test('missing stock fails closed; missing categories cannot create orphan products', () => {
  const p = row()
  p.product_variants[0].inventory = null
  assert.equal(toProduct(p, [category]).variants[0].stock, 0)
  assert.throws(() => toProduct(p, []))
})

test('search and recommendations use live names and aliases in both languages', () => {
  const products = [toProduct(row(), [category])]
  assert.equal(searchProducts(products, 'കുരുമുളക്').length, 1)
  assert.equal(searchProducts(products, 'Kurumulaku').length, 1)
  assert.equal(recommendProductsForQuery(products, 'I need black pepper')[0].id, productId)
  assert.deepEqual(searchProducts(products, ''), [])
})

test('tampered local storage cannot inject invalid carts, oversized quantities or coupon objects', () => {
  const item = { productId, weight: '100g', quantity: 2 }
  const result = parseStoredState({ cart: [item, item, null, { ...item, quantity: 100 }, { productId: 'p-old-preview', weight: '100g', quantity: 1 }],
    wishlist: [productId, {}, productId], recent: null, searchHistory: ['pepper', {}, 'x'.repeat(101)], coupon: '__proto__' })
  assert.deepEqual(result.cart, [item])
  assert.deepEqual(result.wishlist, [productId])
  assert.deepEqual(result.searchHistory, ['pepper'])
  assert.equal(result.coupon, null)
  assert.deepEqual(parseStoredState(null).cart, [])
})
