'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Lock } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { OrderSummary } from '@/components/cart/order-summary'
import { computeTotals, formatINR, SHIPPING_METHODS, type ShippingMethodId } from '@/lib/pricing'
import { useStore } from '@/lib/store'
import { cn } from '@/lib/utils'

const STATES = ['Kerala', 'Karnataka', 'Tamil Nadu', 'Maharashtra', 'Delhi', 'Telangana', 'Andhra Pradesh', 'Gujarat', 'West Bengal', 'Other']
const PAYMENTS = [
  { id: 'upi', label: 'UPI', note: 'GPay, PhonePe, Paytm, BHIM' },
  { id: 'card', label: 'Credit / Debit Card', note: 'Visa, Mastercard, RuPay' },
  { id: 'netbanking', label: 'Net Banking', note: 'All major Indian banks' },
  { id: 'wallet', label: 'Wallets', note: 'Paytm, Amazon Pay and more' },
  { id: 'cod', label: 'Cash on Delivery', note: 'Available for selected PIN codes' },
]

type Errors = Partial<Record<string, string>>

function Field({ id, label, error, className, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { id: string; label: string; error?: string }) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm">{label}</label>
      <input
        id={id}
        name={id}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-err` : undefined}
        className="h-11 rounded-md border border-input bg-secondary px-3 text-sm outline-none focus:border-gold aria-invalid:border-destructive"
        {...props}
      />
      {error && <p id={`${id}-err`} className="text-xs text-destructive">{error}</p>}
    </div>
  )
}

function validate(d: Record<string, string>): Errors {
  const e: Errors = {}
  if (d.name.trim().length < 2) e.name = 'Enter your full name'
  if (!/^[6-9]\d{9}$/.test(d.phone.replace(/\D/g, '').slice(-10))) e.phone = 'Enter a valid 10-digit Indian mobile number'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) e.email = 'Enter a valid email'
  if (d.address.trim().length < 5) e.address = 'Enter your house / street address'
  if (!d.city.trim()) e.city = 'Enter your city'
  if (!/^[1-9]\d{5}$/.test(d.pincode)) e.pincode = 'Enter a valid 6-digit PIN code'
  return e
}

export function CheckoutForm() {
  const router = useRouter()
  const { cart, coupon, clearCart, hydrated } = useStore()
  const [shipping, setShipping] = useState<ShippingMethodId>('standard')
  const [payment, setPayment] = useState('upi')
  const [errors, setErrors] = useState<Errors>({})
  const [submitting, setSubmitting] = useState(false)
  const totals = computeTotals(cart, coupon, shipping)

  if (hydrated && totals.lines.length === 0)
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border py-20 text-center">
        <p className="font-serif text-2xl">Your cart is empty</p>
        <Link href="/shop" className={cn(buttonVariants(), 'h-11 px-6')}>Shop spices</Link>
      </div>
    )

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
        const errs = validate(data)
        setErrors(errs)
        if (Object.keys(errs).length) {
          document.getElementById(Object.keys(errs)[0])?.focus()
          return
        }
        setSubmitting(true)
        // Preview: in production, POST to /api/orders which re-prices the cart
        // server-side and creates a payment-gateway order before redirecting.
        const id = `DLK-${Math.floor(10000 + Math.random() * 89999)}`
        const total = totals.payable
        clearCart()
        router.push(`/order-confirmation?id=${id}&total=${total}&pay=${payment}`)
      }}
      className="grid gap-10 lg:grid-cols-[1fr_400px]"
    >
      <div className="flex flex-col gap-10">
        <fieldset className="flex flex-col gap-4">
          <legend className="mb-4 font-serif text-2xl">1. Contact</legend>
          <p className="-mt-2 text-sm text-muted-foreground">
            Checking out as guest. <Link href="/account?next=/checkout" className="text-gold hover:underline">Log in</Link> for faster checkout.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="name" label="Full name" autoComplete="name" error={errors.name} />
            <Field id="phone" label="Mobile number" type="tel" inputMode="numeric" autoComplete="tel" placeholder="98XXXXXXXX" error={errors.phone} />
            <Field id="email" label="Email" type="email" autoComplete="email" error={errors.email} className="sm:col-span-2" />
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-4">
          <legend className="mb-4 font-serif text-2xl">2. Delivery address</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="address" label="House no., building, street" autoComplete="address-line1" error={errors.address} className="sm:col-span-2" />
            <Field id="landmark" label="Landmark (optional)" autoComplete="address-line2" className="sm:col-span-2" />
            <Field id="city" label="City / Town" autoComplete="address-level2" error={errors.city} />
            <Field id="pincode" label="PIN code" inputMode="numeric" maxLength={6} autoComplete="postal-code" error={errors.pincode} />
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label htmlFor="state" className="text-sm">State</label>
              <select id="state" name="state" defaultValue="Kerala" autoComplete="address-level1" className="h-11 rounded-md border border-input bg-secondary px-3 text-sm">
                {STATES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-4 font-serif text-2xl">3. Shipping method</legend>
          {SHIPPING_METHODS.map((m) => {
            const free = m.id === 'standard' && computeTotals(cart, coupon, 'standard').shippingFee === 0
            return (
              <label key={m.id} className={cn('flex cursor-pointer items-center gap-4 rounded-xl border p-4', shipping === m.id ? 'border-gold bg-gold/5' : 'border-border')}>
                <input type="radio" name="shipping" value={m.id} checked={shipping === m.id} onChange={() => setShipping(m.id)} className="size-4 accent-[var(--gold)]" />
                <span className="flex flex-1 flex-col">
                  <span className="font-medium">{m.label}</span>
                  <span className="text-xs text-muted-foreground">{m.eta}</span>
                </span>
                <span className="text-sm">{free ? 'Free' : formatINR(m.price)}</span>
              </label>
            )
          })}
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-4 font-serif text-2xl">4. Payment</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {PAYMENTS.map((p) => (
              <label key={p.id} className={cn('flex cursor-pointer items-start gap-3 rounded-xl border p-4', payment === p.id ? 'border-gold bg-gold/5' : 'border-border')}>
                <input type="radio" name="payment" value={p.id} checked={payment === p.id} onChange={() => setPayment(p.id)} className="mt-1 size-4 accent-[var(--gold)]" />
                <span className="flex flex-col">
                  <span className="font-medium">{p.label}</span>
                  <span className="text-xs text-muted-foreground">{p.note}</span>
                </span>
              </label>
            ))}
          </div>
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <Lock className="size-3.5 text-gold" aria-hidden /> Card details are never stored by DLK. Payments will be processed by a PCI-compliant gateway once connected.
          </p>
        </fieldset>
      </div>

      <div className="lg:sticky lg:top-40 lg:self-start">
        <OrderSummary shipping={shipping}>
          <Button type="submit" className="h-12 text-base" disabled={submitting || !hydrated}>
            <Lock /> {submitting ? 'Placing order…' : `Place order · ${formatINR(totals.payable)}`}
          </Button>
          <p className="text-center text-xs text-copper">Preview mode — no payment will be charged.</p>
        </OrderSummary>
      </div>
    </form>
  )
}
