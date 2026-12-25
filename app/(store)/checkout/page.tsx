import type { Metadata } from 'next'
import { CheckoutForm } from '@/components/checkout/checkout-form'

export const metadata: Metadata = { title: 'Secure Checkout', robots: { index: false } }

export default function CheckoutPage() {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-12">
      <h1 className="font-serif text-4xl md:text-5xl">Checkout</h1>
      <CheckoutForm enabled={process.env.RAZORPAY_PAYMENTS_ENABLED === 'true'} testMode={!process.env.RAZORPAY_KEY_ID?.startsWith('rzp_live_')} />
    </div>
  )
}
