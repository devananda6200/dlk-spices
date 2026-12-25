import { requireCatalogueAdmin } from '@/lib/server/admin'
import { readCatalogue } from '@/lib/server/catalogue'
import { apiError, json, readJson, HttpError } from '@/lib/server/http'
import { getSupabaseConfig } from '@/lib/server/supabase'
import { UUID, validateProductInput, ValidationError } from '@/lib/catalogue/validation'

export async function GET(request: Request) {
  try {
    const client = await requireCatalogueAdmin(request)
    return json(await readCatalogue(client, true))
  } catch (error) { return apiError(error) }
}

export async function POST(request: Request) {
  try {
    const client = await requireCatalogueAdmin(request)
    const body = await readJson(request)
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ValidationError('Expected an object.')
    const { id, updatedAt, product } = body as Record<string, unknown>
    if (id !== null && (typeof id !== 'string' || !UUID.test(id))) throw new ValidationError('Invalid product ID.')
    if (id !== null && (typeof updatedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(updatedAt) || !Number.isFinite(Date.parse(updatedAt)))) throw new ValidationError('Reload the product before saving.')
    const input = validateProductInput(product, getSupabaseConfig().url)
    const result = await client.rpc('save_catalogue_product', { p_id: id, p_expected_updated_at: id === null ? null : updatedAt, p_data: input })
    if (result.error) {
      if (result.error.code === '40001') throw new HttpError(409, 'This product changed in another session. Reload before saving.')
      if (result.error.code === '23505') throw new HttpError(409, 'The slug or variant weight is already in use.')
      if (result.error.code === '42501') throw new HttpError(403, 'You do not have permission to save this product.')
      if (['23503', '23514', '22023', '22P02'].includes(result.error.code)) throw new ValidationError('Product data is invalid. Check the category, prices and variants.')
      console.error('Catalogue save failed', { code: result.error.code })
      throw new HttpError(503, 'The product could not be saved. Please try again.')
    }
    return json({ id: result.data }, id === null ? 201 : 200)
  } catch (error) { return apiError(error) }
}
