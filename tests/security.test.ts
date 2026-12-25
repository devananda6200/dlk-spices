import { test } from 'node:test'
import assert from 'node:assert/strict'
import { authorizeCatalogueAdmin } from '../lib/auth/catalogue-access.ts'
import { HttpError, readJson, apiError } from '../lib/http.ts'

const request = (headers: Record<string, string> = {}) => new Request('https://shop.example/api/admin/catalogue', { headers })
function client({ user = true, member = true, authError = false, roleError = false } = {}) {
  return {
    auth: { async getUser(token: string) { assert.equal(token, 'verified-by-auth-server'); return { data: { user: user ? { id: 'customer', user_metadata: { role: 'admin' } } : null }, error: authError ? new Error('expired') : null } } },
    async rpc() { return { data: member, error: roleError ? new Error('missing migration') : null } },
  }
}
const status = (expected: number) => (error: unknown) => error instanceof HttpError && error.status === expected

test('missing, malformed and cookie-only authentication fail before contacting the database', async () => {
  const cases: Record<string, string>[] = [{}, { cookie: 'role=admin' }, { authorization: 'Basic abc' }, { authorization: 'Bearer token with spaces' }]
  for (const headers of cases) {
    await assert.rejects(authorizeCatalogueAdmin(request(headers), () => { throw new Error('must not run') }), status(401))
  }
})

test('cross-site browser requests are rejected', async () => {
  await assert.rejects(authorizeCatalogueAdmin(request({ authorization: 'Bearer verified-by-auth-server', 'sec-fetch-site': 'cross-site' }), () => client()), status(403))
})

test('expired sessions are rejected even when a client claims admin membership', async () => {
  await assert.rejects(authorizeCatalogueAdmin(request({ authorization: 'Bearer verified-by-auth-server' }), () => client({ authError: true })), status(401))
})

test('signup metadata does not grant admin privileges', async () => {
  await assert.rejects(authorizeCatalogueAdmin(request({ authorization: 'Bearer verified-by-auth-server' }), () => client({ member: false })), status(403))
})

test('missing policies or membership query failure deny access', async () => {
  await assert.rejects(authorizeCatalogueAdmin(request({ authorization: 'Bearer verified-by-auth-server' }), () => client({ roleError: true })), status(503))
})

test('verified sessions with explicit database membership receive the caller-scoped client', async () => {
  const expected = client()
  assert.equal(await authorizeCatalogueAdmin(request({ authorization: 'Bearer verified-by-auth-server' }), () => expected), expected)
})

test('JSON parser requires correct content type and rejects malformed JSON', async () => {
  await assert.rejects(readJson(new Request('https://shop.example', { method: 'POST', body: '{}' })), status(415))
  await assert.rejects(readJson(new Request('https://shop.example', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' })), status(400))
})

test('JSON body limit is enforced without trusting Content-Length', async () => {
  const req = new Request('https://shop.example', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: 'x'.repeat(65536) }) })
  assert.equal(req.headers.get('Content-Length'), null)
  await assert.rejects(readJson(req), status(413))
})

test('authenticated API responses cannot be cached', async () => {
  const response = apiError(new HttpError(403, 'Access denied'))
  assert.equal(response.status, 403)
  assert.match(response.headers.get('cache-control')!, /no-store/)
  assert.deepEqual(await response.json(), { error: 'Access denied' })
})
