import { HttpError } from '../http.ts'

type Environment = Record<string, string | undefined>
export function getPaymentConfig(env: Environment, creating = false) {
  const keyId = env.RAZORPAY_KEY_ID ?? ''
  const keySecret = env.RAZORPAY_KEY_SECRET ?? ''
  if (!/^rzp_(test|live)_[A-Za-z0-9]+$/.test(keyId) || !keySecret) throw new HttpError(503, 'Payments are not configured yet.')
  if (creating) {
    if (env.RAZORPAY_PAYMENTS_ENABLED !== 'true') throw new HttpError(503, 'Checkout is not enabled yet.')
    if (keyId.startsWith('rzp_live_') && env.RAZORPAY_ALLOW_LIVE !== 'true') throw new HttpError(503, 'Live payments have not been enabled.')
    if (!env.RAZORPAY_WEBHOOK_SECRET || env.RAZORPAY_WEBHOOK_SECRET.length < 20) throw new HttpError(503, 'Payment webhook verification is not configured yet.')
  }
  // Stopping new checkout must not stop verification of payments already collected.
  return { keyId, keySecret }
}
