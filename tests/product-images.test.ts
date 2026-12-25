import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { inspectProductImage, MAX_IMAGE_BYTES } from '../lib/catalogue/images.ts'
import { ValidationError } from '../lib/catalogue/validation.ts'
import { HttpError, readBoundedBody } from '../lib/http.ts'

test('existing product PNG assets pass the content-signature check', () => {
  assert.deepEqual(inspectProductImage(readFileSync('public/images/products/valan-puli.png'), 'image/png'), { type: 'image/png', extension: 'png' })
})

test('HTML, SVG and mismatched content types cannot be uploaded as product photos', () => {
  for (const body of ['<html><script>alert(1)</script></html>', '<svg onload="alert(1)"></svg>']) {
    assert.throws(() => inspectProductImage(new TextEncoder().encode(body), 'image/png'), ValidationError)
  }
  assert.throws(() => inspectProductImage(readFileSync('public/images/products/valan-puli.png'), 'image/jpeg'), ValidationError)
})

test('empty files, oversized files and unsupported MIME types fail validation', () => {
  assert.throws(() => inspectProductImage(new Uint8Array(0), 'image/png'), ValidationError)
  assert.throws(() => inspectProductImage(new Uint8Array(MAX_IMAGE_BYTES + 1), 'image/png'), ValidationError)
  assert.throws(() => inspectProductImage(readFileSync('public/images/products/valan-puli.png'), 'image/svg+xml'), ValidationError)
})

test('bounded binary reads accept image bytes and enforce the limit even with a false Content-Length', async () => {
  const bytes = new Uint8Array([1, 2, 3, 4])
  const request = new Request('https://shop.example/api/admin/images', { method: 'POST', body: bytes, headers: { 'Content-Length': '1' } })
  await assert.rejects(readBoundedBody(request, 3), (error: unknown) => error instanceof HttpError && error.status === 413)
  const valid = new Request('https://shop.example/api/admin/images', { method: 'POST', body: bytes })
  assert.deepEqual(await readBoundedBody(valid, 4), bytes)
})
