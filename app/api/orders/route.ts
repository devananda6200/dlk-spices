import { apiError, HttpError, json } from '@/lib/http'
import { paymentDatabase, requireCustomer } from '@/lib/server/payments'

export async function GET(request: Request) {
  try {
    const user = await requireCustomer(request)
    const result = await paymentDatabase().from('orders').select('id,status,total_paise,created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(20)
    if (result.error) throw new HttpError(503, 'Order history is temporarily unavailable.')
    return json({ orders: result.data })
  } catch (error) { return apiError(error) }
}
