import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { SupabaseClient } from '@supabase/supabase-js'
import { generateOwnerPassword, provisionOwner } from '../scripts/admin/provision-owner.ts'

function mock({ count = 0, checkError = false, createError = false, grantError = false, cleanupError = false } = {}) {
  const calls: string[] = []
  const client = {
    from(table: string) {
      assert.equal(table, 'catalogue_admins')
      return {
        async select() { calls.push('check'); return { count, error: checkError ? {} : null } },
        insert(value: { user_id: string }) {
          calls.push('grant'); assert.equal(value.user_id, 'new-owner')
          return { select() { return { async single() { return { data: grantError ? null : value, error: grantError ? {} : null } } } } }
        },
      }
    },
    auth: { admin: {
      async createUser(input: { email: string; password: string; email_confirm: boolean }) {
        calls.push('create'); assert.equal(input.email, 'admin@dlkspices.in'); assert.equal(input.email_confirm, true)
        return { data: { user: createError ? null : { id: 'new-owner' } }, error: createError ? {} : null }
      },
      async deleteUser(id: string) { calls.push('cleanup'); assert.equal(id, 'new-owner'); return { error: cleanupError ? {} : null } },
    } },
  }
  return { client: client as unknown as SupabaseClient, calls }
}

test('owner password is generated independently with strong length and character classes', () => {
  const first = generateOwnerPassword()
  assert.notEqual(first, generateOwnerPassword())
  assert.ok(first.length >= 40 && first.length < 72)
  for (const pattern of [/[a-z]/, /[A-Z]/, /[0-9]/, /[^a-zA-Z0-9]/]) assert.match(first, pattern)
})

test('owner setup creates a confirmed account and grants explicit database membership', async () => {
  const { client, calls } = mock()
  assert.deepEqual(await provisionOwner(client, 'admin@dlkspices.in', generateOwnerPassword()), { email: 'admin@dlkspices.in', userId: 'new-owner' })
  assert.deepEqual(calls, ['check', 'create', 'grant'])
})

test('existing admins prevent new provisioning or password changes', async () => {
  const { client, calls } = mock({ count: 1 })
  await assert.rejects(provisionOwner(client, 'admin@dlkspices.in', generateOwnerPassword()), /An admin already exists/)
  assert.deepEqual(calls, ['check'])
})

test('missing migrations or privileges fail before creating an account', async () => {
  const { client, calls } = mock({ checkError: true })
  await assert.rejects(provisionOwner(client, 'admin@dlkspices.in', generateOwnerPassword()), /Could not check admin membership/)
  assert.deepEqual(calls, ['check'])
})

test('existing customer email is never promoted or reset automatically', async () => {
  const { client, calls } = mock({ createError: true })
  await assert.rejects(provisionOwner(client, 'admin@dlkspices.in', generateOwnerPassword()), /No existing account was changed/)
  assert.deepEqual(calls, ['check', 'create'])
})

test('membership failures clean up only the newly created account', async () => {
  const { client, calls } = mock({ grantError: true })
  await assert.rejects(provisionOwner(client, 'admin@dlkspices.in', generateOwnerPassword()), /newly created account was removed/)
  assert.deepEqual(calls, ['check', 'create', 'grant', 'cleanup'])
})

test('failed cleanup requires manual recovery instead of silently retrying', async () => {
  const { client } = mock({ grantError: true, cleanupError: true })
  await assert.rejects(provisionOwner(client, 'admin@dlkspices.in', generateOwnerPassword()), /cleanup failed/)
})
