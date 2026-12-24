'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'

export function NewsletterForm() {
  const [status, setStatus] = useState<'idle' | 'done' | 'error'>('idle')

  return (
    <form
      className="flex w-full max-w-md flex-col gap-2 sm:flex-row"
      onSubmit={(e) => {
        e.preventDefault()
        const email = new FormData(e.currentTarget).get('email')?.toString() ?? ''
        setStatus(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? 'done' : 'error')
      }}
      noValidate
    >
      <label htmlFor="newsletter-email" className="sr-only">
        Email address
      </label>
      <input
        id="newsletter-email"
        name="email"
        type="email"
        required
        placeholder="you@example.com"
        aria-invalid={status === 'error'}
        aria-describedby="newsletter-status"
        className="h-12 flex-1 rounded-md border border-input bg-secondary px-4 text-sm outline-none focus:border-gold"
      />
      <Button type="submit" className="h-12 px-6">
        Subscribe
      </Button>
      <p id="newsletter-status" role="status" className="text-sm sm:sr-only">
        {status === 'done' && 'Thank you — you’re on the list (preview, not yet saved).'}
        {status === 'error' && 'Please enter a valid email address.'}
      </p>
      {status !== 'idle' && (
        <p className={`hidden w-full text-sm sm:block ${status === 'error' ? 'text-destructive' : 'text-gold'}`} aria-hidden>
          {status === 'done' ? 'Thank you — you’re on the list (preview, not yet saved).' : 'Please enter a valid email address.'}
        </p>
      )}
    </form>
  )
}
