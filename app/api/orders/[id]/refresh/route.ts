import { apiError, json } from '@/lib/http'
import { orderId } from '@/lib/payments/validation'
import { ownedOrder, refreshOrder, requireCustomer } from '@/lib/server/payments'

export const runtime = 'nodejs'
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireCustomer(request)
    const order = await ownedOrder(orderId((await context.params).id), user.id)
    await refreshOrder(order)
    return json({ checked: true })
  } catch (error) { return apiError(error) }
}
