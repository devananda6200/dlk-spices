'use client'

import { supabase } from '@/lib/supabase'

export async function orderApi<T>(path: string, method = 'GET'): Promise<T> {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) throw new Error('Sign in to view your orders.')
  const response = await fetch(path, { method, headers: { Authorization: `Bearer ${session.access_token}` }, cache: 'no-store' })
  const body = await response.json()
  if (!response.ok) throw new Error(body.error ?? 'Order status is unavailable.')
  return body as T
}
