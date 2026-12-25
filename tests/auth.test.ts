import { test } from 'node:test'
import assert from 'node:assert/strict'
import { authCallbackUrl, safeReturnPath, rememberReturnPath, consumeReturnPath } from '../lib/auth/redirect.ts'
import { completeSignIn } from '../lib/auth/complete-sign-in.ts'

test('sign-in return paths preserve local destinations and queries', () => {
  for (const path of ['/admin', '/checkout', '/shop?q=black%20pepper', '/product/tamarind#details']) {
    assert.equal(safeReturnPath(path), path)
  }
  assert.equal(safeReturnPath('/shop/../checkout'), '/checkout')
})

test('sign-in return paths reject external URLs, normalization tricks and callback loops', () => {
  for (const path of [null, '', 'https://evil.example', '//evil.example', '/\\evil.example',
    '/%5cevil.example', '/%255cevil.example', '/%25255cevil.example', '/%2fevil.example',
    '/..//evil.example', '/%2e%2e//evil.example', '/shop\n', '/shop%0d%0a',
    '/auth/callback', '/auth/callback/?code=abc', '/auth/%63allback', '/shop/../auth/callback',
    'javascript:alert(1)', '/%zz', '/'.repeat(2049)]) {
    assert.equal(safeReturnPath(path), '/account', String(path))
  }
})

test('OAuth uses a fixed callback URL and consumes the locally stored return path once', () => {
  assert.equal(authCallbackUrl('https://shop.example'), 'https://shop.example/auth/callback')
  assert.equal(authCallbackUrl('http://localhost:3001'), 'http://localhost:3001/auth/callback')
  const values = new Map<string, string>()
  const storage = {
    setItem: (key: string, value: string) => { values.set(key, value) },
    getItem: (key: string) => values.get(key) ?? null,
    removeItem: (key: string) => { values.delete(key) },
  }
  rememberReturnPath(storage, '/admin')
  assert.equal(consumeReturnPath(storage), '/admin')
  assert.equal(consumeReturnPath(storage), '/account')
  rememberReturnPath(storage, 'https://evil.example')
  assert.equal(consumeReturnPath(storage), '/account')
  values.set('dlk-auth-return-path', '//evil.example')
  assert.equal(consumeReturnPath(storage), '/account')
})

function auth({ exchangeError = false, missingSession = false, verifyError = false, missingUser = false, wrongUser = false } = {}) {
  const calls: string[] = []
  return {
    calls,
    async exchangeCodeForSession(code: string) {
      calls.push('exchange')
      assert.equal(code, 'single-use-code')
      return {
        data: { session: missingSession ? null : { access_token: 'new-access-token', user: { id: 'customer' } } },
        error: exchangeError ? new Error('invalid verifier') : null,
      }
    },
    async getUser(token: string) {
      calls.push('verify')
      assert.equal(token, 'new-access-token')
      return {
        data: { user: missingUser ? null : { id: wrongUser ? 'someone-else' : 'customer' } },
        error: verifyError ? new Error('expired token') : null,
      }
    },
  }
}

test('OAuth callback exchanges the code and verifies the resulting identity with Supabase', async () => {
  const client = auth()
  await completeSignIn(client, 'single-use-code')
  assert.deepEqual(client.calls, ['exchange', 'verify'])
})

test('missing codes never reach the auth server; failed exchanges cannot reuse an existing session', async () => {
  const client = auth()
  await assert.rejects(completeSignIn(client, ''))
  await assert.rejects(completeSignIn(client, 'a'.repeat(4097)))
  assert.deepEqual(client.calls, [])
  for (const options of [{ exchangeError: true }, { missingSession: true }]) {
    const failed = auth(options)
    await assert.rejects(completeSignIn(failed, 'single-use-code'))
    assert.deepEqual(failed.calls, ['exchange'])
  }
})

test('OAuth callbacks reject unverified, missing or mismatched identities', async () => {
  for (const options of [{ verifyError: true }, { missingUser: true }, { wrongUser: true }]) {
    await assert.rejects(completeSignIn(auth(options), 'single-use-code'))
  }
})
