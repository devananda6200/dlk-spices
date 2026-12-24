'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

export default function AccountPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [user, setUser] = useState<string | null>(null)
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { supabase.auth.getUser().then(({ data }) => setUser(data.user?.email ?? null)) }, [])
  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    const result = mode === 'signup' ? await supabase.auth.signUp({ email, password }) : await supabase.auth.signInWithPassword({ email, password })
    setBusy(false)
    if (result.error) { setMessage(result.error.message); return }
    if (!result.data.session) { setMessage('Check your email to confirm your account, then sign in.'); return }
    setUser(result.data.user?.email ?? email)
    const next = new URLSearchParams(window.location.search).get('next')
    if (next && next.startsWith('/') && !next.startsWith('//')) window.location.assign(next)
  }
  return <main className="mx-auto max-w-md px-4 py-20"><h1 className="font-serif text-4xl">{user ? 'Your account' : mode === 'login' ? 'Sign in' : 'Create account'}</h1>{user ? <div className="mt-6 space-y-4"><p>{user}</p><button className="text-gold underline" onClick={async () => { await supabase.auth.signOut(); setUser(null) }}>Sign out</button></div> : <><form onSubmit={submit} className="mt-8 flex flex-col gap-4"><label>Email<input className="mt-2 h-11 w-full rounded border border-input bg-secondary px-3" type="email" required value={email} onChange={e => setEmail(e.target.value)} /></label><label>Password<input className="mt-2 h-11 w-full rounded border border-input bg-secondary px-3" type="password" required minLength={6} value={password} onChange={e => setPassword(e.target.value)} /></label><button disabled={busy} className="mt-2 rounded bg-primary px-4 py-3 text-primary-foreground">{busy ? 'Please wait' : mode === 'login' ? 'Sign in' : 'Create account'}</button></form><button className="mt-6 text-gold underline" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setMessage('') }}>{mode === 'login' ? 'Create an account' : 'Already have an account? Sign in'}</button>{message && <p className="mt-4 text-sm" role="status">{message}</p>}</>}</main>
}
