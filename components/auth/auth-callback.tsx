'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { completeSignIn } from '@/lib/auth/complete-sign-in'
import { consumeReturnPath } from '@/lib/auth/redirect'

export function AuthCallback() {
  const completion = useRef<Promise<string> | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    // Share the exchange across React Strict Mode's effect replay. Codes are single-use.
    if (!completion.current) {
      completion.current = (async () => {
        const url = new URL(window.location.href)
        const code = url.searchParams.get('code')
        // Never leave authentication codes or provider error details in the address bar.
        window.history.replaceState(null, '', '/auth/callback')
        let next = '/account'
        try { next = consumeReturnPath(window.sessionStorage) } catch { /* Safe default when storage is unavailable. */ }
        if (url.searchParams.has('error') || url.searchParams.has('error_code') || !code) {
          throw new Error('Sign-in was cancelled or the link is invalid')
        }
        await completeSignIn(supabase.auth, code)
        return next
      })()
    }
    completion.current.then(next => {
      if (!cancelled) window.location.replace(next)
    }).catch(() => {
      if (!cancelled) setFailed(true)
    })
    return () => { cancelled = true }
  }, [])

  return (
    <main className="mx-auto max-w-md px-4 py-20">
      <h1 className="font-serif text-3xl">{failed ? 'Unable to sign in' : 'Completing sign-in…'}</h1>
      <p className="mt-4 text-muted-foreground" role="status">
        {failed
          ? 'Your sign-in was cancelled, expired or could not be verified. Please try again in the same browser where you started.'
          : 'Please wait while we securely sign you in.'}
      </p>
      {failed && <Link href="/account" className="mt-6 inline-block text-gold underline">Return to sign in</Link>}
    </main>
  )
}
