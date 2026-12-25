import 'server-only'
import { createClient } from '@supabase/supabase-js'

export function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) throw new Error('Supabase environment variables are missing.')
  return { url, key }
}

/** A new, non-persistent client per request. No service-role bypass for catalogue operations. */
export function createServerSupabase(accessToken?: string) {
  const { url, key } = getSupabaseConfig()
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      ...(accessToken ? { headers: { Authorization: `Bearer ${accessToken}` } } : {}),
      fetch: (input, init) => fetch(input, { ...init, cache: 'no-store', signal: init?.signal ?? AbortSignal.timeout(10000) }),
    },
  })
}
