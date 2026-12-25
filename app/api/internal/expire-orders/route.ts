import { timingSafeEqual } from 'node:crypto'
import { apiError, HttpError, json } from '@/lib/http'
import { paymentDatabase } from '@/lib/server/payments'

export const runtime = 'nodejs'
export async function POST(request: Request) {
  try {
    const secret = process.env.CRON_SECRET
    const supplied = request.headers.get('authorization') ?? ''
    const expected = `Bearer ${secret}`
    if (!secret || secret.length < 32 || Buffer.byteLength(supplied) !== Buffer.byteLength(expected)
      || !timingSafeEqual(Buffer.from(supplied), Buffer.from(expected))) throw new HttpError(401, 'Unauthorized.')
    const result = await paymentDatabase().rpc('expire_checkout_orders', { p_limit: 500 })
    if (result.error) throw new HttpError(503, 'Order expiration failed.')
    return json({ released: result.data })
  } catch (error) { return apiError(error) }
}
