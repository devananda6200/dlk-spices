import 'server-only'
import { createServerSupabase } from './supabase'
import { authorizeCatalogueAdmin } from '@/lib/auth/catalogue-access'

export async function requireCatalogueAdmin(request: Request) {
  return authorizeCatalogueAdmin(request, createServerSupabase)
}
