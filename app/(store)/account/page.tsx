'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import type { FormEvent } from 'react'
import { supabase } from '@/lib/supabase'
import { authCallbackUrl, rememberReturnPath, safeReturnPath } from '@/lib/auth/redirect'

function GoogleIcon() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65Z" />
      <path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78l7.97-6.19Z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
    </svg>
  )
}

export default function AccountPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [user, setUser] = useState<string | null>(null)
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState<'email' | 'google' | 'signout' | null>(null)
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    let active = true
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setUser(session?.user.email ?? null)
    })
    supabase.auth.getUser().then(({ data }) => {
      if (active) setUser(data.user?.email ?? null)
    }).catch(() => {
      if (active) setMessage('Unable to check your session. Please try signing in.')
    }).finally(() => { if (active) setChecking(false) })
    return () => { active = false; subscription.unsubscribe() }
  }, [])

  function prepareRedirect() {
    const next = new URLSearchParams(window.location.search).get('next')
    rememberReturnPath(window.sessionStorage, next)
    return authCallbackUrl(window.location.origin)
  }

  async function googleSignIn() {
    setBusy('google')
    setMessage('')
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: prepareRedirect(), queryParams: { prompt: 'select_account' } },
      })
      if (error) setMessage('Google sign-in is unavailable. Please try again or sign in with email.')
    } catch {
      setMessage('Could not start Google sign-in. Check your connection and allow browser storage, then try again.')
    } finally {
      setBusy(null)
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy('email')
    setMessage('')
    try {
      const result = mode === 'signup'
        ? await supabase.auth.signUp({ email, password, options: { emailRedirectTo: prepareRedirect() } })
        : await supabase.auth.signInWithPassword({ email, password })
      if (result.error) { setMessage(result.error.message); return }
      if (!result.data.session) {
        setMessage('Check your email to confirm your account. Open the link in this browser, then sign in.')
        return
      }
      setPassword('')
      setUser(result.data.user?.email ?? email)
      const next = new URLSearchParams(window.location.search).get('next')
      if (next) window.location.assign(safeReturnPath(next))
    } catch {
      setMessage('Unable to sign in. Check your connection and browser storage, then try again.')
    } finally {
      setBusy(null)
    }
  }

  async function signOut() {
    setBusy('signout')
    setMessage('')
    try {
      const { error } = await supabase.auth.signOut()
      if (error) { setMessage('Unable to sign out. Please try again.'); return }
      setUser(null)
    } catch {
      setMessage('Unable to sign out. Check your connection and try again.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 py-20">
      <h1 className="font-serif text-4xl">{user ? 'Your account' : mode === 'login' ? 'Sign in' : 'Create account'}</h1>
      {checking ? <p className="mt-6 text-muted-foreground" role="status">Checking your session…</p> : user ? (
        <div className="mt-6 space-y-4">
          <p>{user}</p>
          <Link href="/orders" className="block text-gold underline">Your orders</Link>
          <button disabled={!!busy} className="min-h-11 text-gold underline disabled:opacity-50" onClick={signOut}>
            {busy === 'signout' ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      ) : (
        <div className="mt-8">
          <button type="button" onClick={googleSignIn} disabled={!!busy}
            className="flex min-h-12 w-full items-center justify-center gap-3 rounded border border-[#747775] bg-white px-4 py-3 font-medium text-[#1f1f1f] hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold disabled:opacity-50">
            <GoogleIcon />{busy === 'google' ? 'Connecting to Google…' : 'Continue with Google'}
          </button>
          <div className="my-6 flex items-center gap-3 text-sm text-muted-foreground">
            <span className="h-px flex-1 bg-border" /><span>or continue with email</span><span className="h-px flex-1 bg-border" />
          </div>
          <form onSubmit={submit} className="flex flex-col gap-4" aria-describedby={message ? 'account-status' : undefined}>
            <label>Email
              <input className="mt-2 h-11 w-full rounded border border-input bg-secondary px-3" name="email" type="email" autoComplete="email" required disabled={!!busy} value={email} onChange={e => setEmail(e.target.value)} />
            </label>
            <label>Password
              <input className="mt-2 h-11 w-full rounded border border-input bg-secondary px-3" name="password" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required minLength={6} disabled={!!busy} value={password} onChange={e => setPassword(e.target.value)} />
            </label>
            <button disabled={!!busy} className="mt-2 rounded bg-primary px-4 py-3 text-primary-foreground disabled:opacity-50">
              {busy === 'email' ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
            </button>
          </form>
          <button disabled={!!busy} className="mt-6 min-h-11 text-gold underline disabled:opacity-50" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setMessage('') }}>
            {mode === 'login' ? 'Create an account' : 'Already have an account? Sign in'}
          </button>
        </div>
      )}
      {message && <p id="account-status" className="mt-4 text-sm" role="status">{message}</p>}
    </main>
  )
}
