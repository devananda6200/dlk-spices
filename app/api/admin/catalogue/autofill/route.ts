import { requireCatalogueAdmin } from '@/lib/server/admin'
import { readCatalogue } from '@/lib/server/catalogue'
import { apiError, json, readJson, HttpError } from '@/lib/server/http'
import { getSupabaseConfig } from '@/lib/server/supabase'
import { inputFromProduct, suggestProductDetails } from '@/lib/catalogue/templates'
import { validateProductInput } from '@/lib/catalogue/validation'

export async function POST(request: Request) {
  try {
    const client = await requireCatalogueAdmin(request)
    await readJson(request)
    const catalogue = await readCatalogue(client, true)
    const candidates = catalogue.products.map((row) => ({ row, ...suggestProductDetails(inputFromProduct(row), catalogue.categories) }))
      .filter((candidate) => candidate.changed.length > 0)
    if (candidates.length > 50) throw new HttpError(400, 'Autofill supports up to 50 products at a time. Use the editor for this catalogue.')
    const updated: string[] = []
    const failed: { name: string; reason: string }[] = []
    for (const candidate of candidates) {
      try {
        const input = validateProductInput(candidate.product, getSupabaseConfig().url)
        const result = await client.rpc('save_catalogue_product', { p_id: candidate.row.id, p_expected_updated_at: candidate.row.updated_at, p_data: input })
        if (result.error) {
          failed.push({ name: candidate.row.name_en, reason: result.error.code === '40001' ? 'Changed in another session; reload and try again.' : 'Could not save; check this product in the editor.' })
        } else updated.push(candidate.row.name_en)
      } catch { failed.push({ name: candidate.row.name_en, reason: 'Could not save; review this product in the editor.' }) }
    }
    return json({ updated, failed })
  } catch (error) { return apiError(error) }
}
