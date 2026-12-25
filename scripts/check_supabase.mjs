import { createClient } from '@supabase/supabase-js'
import { diagnoseCatalogueQuery } from '../lib/catalogue/diagnostics.ts'
import { CATEGORY_COLUMNS, PRODUCT_COLUMNS } from '../lib/catalogue/query.ts'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
if (!url || !key) {
  console.error('Supabase configuration is missing. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local.')
  process.exit(1)
}

try {
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(8000) }) },
  })
  const checks = await Promise.all([
    client.from('categories').select(CATEGORY_COLUMNS).limit(1),
    client.from('products').select(PRODUCT_COLUMNS).eq('is_active', true).eq('product_variants.is_active', true).limit(1),
  ])
  let failed = false
  for (const [index, result] of checks.entries()) {
    const label = index === 0 ? 'Categories' : 'Products, variants and inventory'
    if (result.error) {
      failed = true
      const diagnosis = diagnoseCatalogueQuery(result)
      console.error(`${label}: FAILED (HTTP ${diagnosis.status}, ${diagnosis.code}, ${diagnosis.kind})`)
      console.error(`  ${diagnosis.action}`)
    } else {
      console.log(`${label}: OK (HTTP ${result.status})`)
      if (index === 1 && result.data.length === 0) console.log('  No published products yet. Configure and publish products through /admin.')
    }
  }
  process.exitCode = failed ? 1 : 0
} catch {
  console.error('Could not initialize the Supabase check. Verify the project URL and publishable key in .env.local.')
  process.exitCode = 1
}
