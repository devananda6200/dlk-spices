import { getPublicCatalogue } from '@/lib/server/catalogue'
import { apiError, json } from '@/lib/server/http'

export async function GET() {
  try { return json(await getPublicCatalogue()) }
  catch (error) { return apiError(error) }
}
