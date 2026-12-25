'use client'

import Link from 'next/link'
import Script from 'next/script'
import { useRef, useState } from 'react'
import { Lock } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { OrderSummary } from '@/components/cart/order-summary'
import { computeTotals, formatINR, SHIPPING_METHODS, type ShippingMethodId } from '@/lib/pricing'
import { useStore } from '@/lib/store'
import { useCatalogue } from '@/lib/catalogue/context'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'

const STATES = ['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry']
type PaymentResult = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }
type PreparedOrder = { orderId: string; providerOrderId: string; amount: number; currency: string; keyId: string; expiresAt: string }
type CheckoutOptions = {
  key: string; amount: number; currency: string; name: string; description: string; order_id: string;
  prefill: { name: string; email: string; contact: string }; theme: { color: string };
  handler: (result: PaymentResult) => void; modal: { ondismiss: () => void };
}
declare global {
  interface Window { Razorpay?: new (options: CheckoutOptions) => { open(): void; on(event: 'payment.failed', handler: () => void): void } }
}
function Field({ id, label, className, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { id: string; label: string }) {
  return <div className={cn('flex flex-col gap-1.5', className)}>
    <label htmlFor={id} className="text-sm">{label}</label>
    <input id={id} name={id} className="h-11 rounded-md border border-input bg-secondary px-3 text-sm outline-none focus:border-gold" {...props} />
  </div>
}

export function CheckoutForm({ enabled, testMode }: { enabled: boolean; testMode: boolean }) {
  const { products } = useCatalogue()
  const { cart, hydrated } = useStore()
  const [shipping, setShipping] = useState<ShippingMethodId>('standard')
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState<PreparedOrder | null>(null)
  const [reference, setReference] = useState<string | null>(null)
  const requestId = useRef<string | null>(null)
  const working = useRef(false)
  const verifying = useRef(false)
  const contact = useRef({ name: '', email: '', contact: '' })
  const totals = computeTotals(cart, null, products, shipping)

  async function pay(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (working.current || !enabled || !window.Razorpay) return
    const data = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>
    working.current = true
    setBusy(true)
    setMessage('')
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) { window.location.assign('/account?next=/checkout'); return }
      let order = pending
      if (!order) {
        contact.current = { name: data.name, email: data.email, contact: data.phone }
        requestId.current ??= crypto.randomUUID()
        const response = await fetch('/api/checkout', {
          method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
          body: JSON.stringify({ requestId: requestId.current, items: cart, shipping, expectedTotal: Math.round(totals.payable * 100), address: data }),
        })
        const result = await response.json()
        if (result.orderId) setReference(result.orderId)
        if (!response.ok) throw new Error(result.error ?? 'Unable to prepare payment.')
        order = result as PreparedOrder
        setPending(order)
      }
      if (Date.parse(order.expiresAt) <= Date.now()) throw new Error('This checkout expired. Check order status, then return to your cart to start again.')
      const id = order.orderId
      const checkout = new window.Razorpay({
        key: order.keyId, amount: order.amount, currency: order.currency, name: 'DLK Spices',
        description: 'Spice order', order_id: order.providerOrderId,
        prefill: contact.current, theme: { color: '#a83120' },
        handler: async (result) => {
          verifying.current = true
          setMessage('Checking payment status. Please do not pay again.')
          try {
            const current = await supabase.auth.getSession()
            if (current.data.session) {
              const verified = await fetch(`/api/orders/${id}/verify`, {
                method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${current.data.session.access_token}` }, body: JSON.stringify(result),
              })
              await verified.json()
            }
          } catch { /* The authenticated status page and webhook recover missed callbacks. */ }
          window.location.assign(`/order-confirmation?order=${encodeURIComponent(id)}`)
        },
        modal: { ondismiss: () => {
          if (verifying.current) return
          working.current = false
          setBusy(false)
          setMessage('Checkout closed. If you attempted payment, check order status before paying again. Otherwise you can resume this checkout.')
        } },
      })
      checkout.on('payment.failed', () => setMessage('This payment attempt failed. You can retry in Razorpay, or close it and check your order status.'))
      checkout.open()
    } catch (error) {
      working.current = false
      setBusy(false)
      setMessage(error instanceof Error ? error.message : 'Payment could not be opened. Check your recent orders before retrying.')
    }
  }

  if (hydrated && totals.lines.length === 0) return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border py-20 text-center">
      <p className="font-serif text-2xl">Your cart is empty</p>
      <Link href="/shop" className={cn(buttonVariants(), 'h-11 px-6')}>Shop spices</Link>
    </div>
  )

  return <>
    {enabled && <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive"
      onReady={() => setReady(true)} onError={() => setMessage('Unable to load Razorpay. Check your connection or browser blocker, then reload.')} />}
    <form onSubmit={pay} className="grid gap-10 lg:grid-cols-[1fr_400px]">
      <div className="flex flex-col gap-10">
        <fieldset disabled={busy || !!pending} className="flex flex-col gap-4 disabled:opacity-70">
          <legend className="mb-4 font-serif text-2xl">1. Contact</legend>
          <p className="-mt-2 text-sm text-muted-foreground"><Link href="/account?next=/checkout" className="text-gold hover:underline">Sign in</Link> to place your order.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="name" label="Full name" autoComplete="name" required minLength={2} maxLength={120} />
            <Field id="phone" label="Mobile number" type="tel" autoComplete="tel" placeholder="98XXXXXXXX" required maxLength={20} />
            <Field id="email" label="Email" type="email" autoComplete="email" required maxLength={254} className="sm:col-span-2" />
          </div>
        </fieldset>
        <fieldset disabled={busy || !!pending} className="flex flex-col gap-4 disabled:opacity-70">
          <legend className="mb-4 font-serif text-2xl">2. Delivery address</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="address" label="House no., building, street" autoComplete="address-line1" required minLength={5} maxLength={300} className="sm:col-span-2" />
            <Field id="landmark" label="Landmark (optional)" autoComplete="address-line2" maxLength={150} className="sm:col-span-2" />
            <Field id="city" label="City / Town" autoComplete="address-level2" required minLength={2} maxLength={100} />
            <Field id="pincode" label="PIN code" inputMode="numeric" pattern="[1-9][0-9]{5}" required maxLength={6} autoComplete="postal-code" />
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label htmlFor="state" className="text-sm">State</label>
              <select id="state" name="state" defaultValue="Kerala" autoComplete="address-level1" className="h-11 rounded-md border border-input bg-secondary px-3 text-sm">
                {STATES.map(state => <option key={state}>{state}</option>)}
              </select>
            </div>
          </div>
        </fieldset>
        <fieldset disabled={busy || !!pending} className="flex flex-col gap-3 disabled:opacity-70">
          <legend className="mb-4 font-serif text-2xl">3. Shipping method</legend>
          {SHIPPING_METHODS.map(method => {
            const free = method.id === 'standard' && computeTotals(cart, null, products, 'standard').shippingFee === 0
            return <label key={method.id} className={cn('flex cursor-pointer items-center gap-4 rounded-xl border p-4', shipping === method.id ? 'border-gold bg-gold/5' : 'border-border')}>
              <input type="radio" name="shippingMethod" value={method.id} checked={shipping === method.id} onChange={() => setShipping(method.id)} className="size-4 accent-[var(--gold)]" />
              <span className="flex flex-1 flex-col"><span className="font-medium">{method.label}</span><span className="text-xs text-muted-foreground">{method.eta}</span></span>
              <span className="text-sm">{free ? 'Free' : formatINR(method.price)}</span>
            </label>
          })}
        </fieldset>
        <section className="space-y-3">
          <h2 className="font-serif text-2xl">4. Payment</h2>
          <p className="text-sm text-muted-foreground">Choose an available UPI, card, net banking or wallet option in Razorpay Checkout.</p>
          <p className="flex items-center gap-2 text-xs text-muted-foreground"><Lock className="size-3.5 shrink-0 text-gold" aria-hidden />Payment details are entered in Razorpay Checkout.</p>
          {testMode && <p className="rounded-md border border-gold/40 p-3 text-sm text-gold">Test mode: use Razorpay test payment details. No real money is charged.</p>}
        </section>
      </div>
      <div className="lg:sticky lg:top-40 lg:self-start">
        <OrderSummary shipping={shipping}>
          {pending && <p className="text-sm">Reserved order total: <strong>{formatINR(pending.amount / 100)}</strong>. Payment uses this saved total.</p>}
          <Button type="submit" className="h-12 text-base" disabled={!enabled || !ready || !hydrated || busy || (!!reference && !pending)}>
            <Lock />{busy ? 'Processing…' : !enabled ? 'Checkout not enabled yet' : !ready ? 'Loading payment options…' : pending ? 'Resume Razorpay payment' : `Pay ${formatINR(totals.payable)} with Razorpay`}
          </Button>
          {message && <p className="text-sm" role="status">{message}</p>}
          {reference && <Link href={`/order-confirmation?order=${encodeURIComponent(reference)}`} className="text-sm text-gold underline">Check this order’s payment status</Link>}
          <Link href="/orders" className="text-sm text-gold underline">View recent orders</Link>
          {!enabled && <p className="text-center text-xs text-muted-foreground">Online payments are being configured. Please check back shortly.</p>}
        </OrderSummary>
      </div>
    </form>
  </>
}
