import { randomBytes } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'

export function generateOwnerPassword() {
  // 256 random bits, with explicit upper/lowercase, numeric and symbol characters.
  return `${randomBytes(32).toString('base64url')}-aA1!`
}

/** Local setup only. Never expose this operation through a public application route. */
export async function provisionOwner(client: SupabaseClient, email: string, password: string) {
  const membership = await client.from('catalogue_admins').select('user_id', { head: true, count: 'exact' })
  if (membership.error || membership.count === null) throw new Error('Could not check admin membership. Apply the catalogue migrations and verify the Supabase secret key.')
  if (membership.count > 0) throw new Error('An admin already exists. No account or password was changed. Manage existing access through Supabase.')

  const created = await client.auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error || !created.data.user) {
    // Never promote or reset an existing customer just because the email matches.
    throw new Error('Could not create the owner account. Check Supabase Auth for an existing account with this email. No existing account was changed.')
  }
  const userId = created.data.user.id
  const grant = await client.from('catalogue_admins').insert({ user_id: userId }).select('user_id').single()
  if (grant.error || grant.data?.user_id !== userId) {
    // Compensate only for the newly created account, whose credentials have not been disclosed.
    let removed = false
    try { removed = !(await client.auth.admin.deleteUser(userId)).error } catch { /* Report manual cleanup below. */ }
    throw new Error(removed
      ? 'Admin membership could not be saved. The newly created account was removed; fix the database permissions and retry.'
      : 'Admin membership could not be saved and account cleanup failed. Check the owner email in Supabase Auth before retrying.')
  }
  return { userId, email }
}
