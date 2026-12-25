import { test } from 'node:test'
import assert from 'node:assert/strict'
import { diagnoseCatalogueQuery } from '../lib/catalogue/diagnostics.ts'

test('transport failures without error codes retain an actionable diagnosis', () => {
  const diagnosis = diagnoseCatalogueQuery({ status: 0, error: { code: '', message: 'TypeError: fetch failed' } })
  assert.equal(diagnosis.kind, 'connection')
  assert.equal(diagnosis.code, 'NO_ERROR_CODE')
  assert.match(diagnosis.action, /DNS/)
})

test('missing migrations are distinguished from invalid keys and database permissions', () => {
  assert.equal(diagnoseCatalogueQuery({ status: 400, error: { code: '42703' } }).kind, 'schema')
  assert.equal(diagnoseCatalogueQuery({ status: 404, error: { code: 'PGRST205' } }).kind, 'schema')
  assert.equal(diagnoseCatalogueQuery({ status: 401, error: {} }).kind, 'configuration')
  assert.equal(diagnoseCatalogueQuery({ status: 403, error: { code: '42501' } }).kind, 'permissions')
})

test('diagnostics never include raw error messages or database contents', () => {
  const secret = 'sensitive database contents and credentials'
  const diagnosis = diagnoseCatalogueQuery({ status: 500, error: { message: secret } })
  assert.equal(diagnosis.kind, 'service')
  assert.equal(JSON.stringify(diagnosis).includes(secret), false)
})
