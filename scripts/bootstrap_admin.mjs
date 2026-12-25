import { createClient } from '@supabase/supabase-js'
import { generateOwnerPassword, provisionOwner } from './admin/provision-owner.ts'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const secret = process.env.SUPABASE_SECRET_KEY
const email = (process.env.SUPABASE_ADMIN_EMAIL || 'admin@dlkspices.in').trim().toLowerCase()

if (!url || !secret?.startsWith('sb_secret_')) {
  console.error('Owner setup needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (sb_secret_...) in .env.local. Get the secret key from Supabase Settings → API Keys. Never use a NEXT_PUBLIC_ variable for this secret.')
  process.exit(1)
}
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('SUPABASE_ADMIN_EMAIL must be a valid email address.')
  process.exit(1)
}

try {
  const client = createClient(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(15000) }) },
  })
  const password = generateOwnerPassword()
  await provisionOwner(client, email, password)
  console.log('Owner account created. Save the following password in your password manager:')
  console.log(`Email: ${email}`)
  console.log(`Password: ${password}`)
  console.log('Sign in at /account?next=/admin. Rerunning this command will not reset your password.')
  console.log('Remove SUPABASE_SECRET_KEY from .env.local after setup if no other server operation needs it.')
} catch (error) {
  // Only fixed local messages are printed; raw provider errors might contain sensitive details.
  const known = error instanceof Error && /^(Could not check admin membership|An admin already exists|Could not create the owner account|Admin membership could not be saved)/.test(error.message)
  console.error(known ? error.message : 'Owner setup failed. Check the project connection and Supabase logs. No password is being printed.')
  process.exitCode = 1
}
