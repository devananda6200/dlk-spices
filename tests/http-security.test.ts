import { test } from 'node:test'
import assert from 'node:assert/strict'
import { HttpError, readBoundedBody } from '../lib/http.ts'

const hasStatus = (status: number) => (error: unknown) => error instanceof HttpError && error.status === status
function streamed(body: ReadableStream<Uint8Array>, signal?: AbortSignal, headers?: Record<string, string>) {
  return new Request('https://shop.example/api/razorpay/webhook', { method: 'POST', body, duplex: 'half', signal, headers } as RequestInit)
}

test('slow request bodies have a total read deadline and are cancelled', async () => {
  let cancelled = false
  const body = new ReadableStream<Uint8Array>({ cancel() { cancelled = true } })
  await assert.rejects(readBoundedBody(streamed(body), 1024, 20), hasStatus(408))
  assert.equal(cancelled, true)
})

test('client disconnects interrupt an in-progress body read', async () => {
  const abort = new AbortController()
  let cancelled = false
  const body = new ReadableStream<Uint8Array>({ cancel() { cancelled = true } })
  const reading = readBoundedBody(streamed(body, abort.signal), 1024)
  abort.abort()
  await assert.rejects(reading, hasStatus(408))
  assert.equal(cancelled, true)
})

test('oversized bodies reject promptly even if stream cancellation never completes', async () => {
  const body = new ReadableStream<Uint8Array>({
    start(controller) { controller.enqueue(new Uint8Array(33)) },
    cancel() { return new Promise<void>(() => {}) },
  })
  await assert.rejects(readBoundedBody(streamed(body), 32, 50), hasStatus(413))
})

test('declared oversized bodies are rejected early and smaller declared lengths never bypass byte limits', async () => {
  await assert.rejects(readBoundedBody(new Request('https://shop.example', { method: 'POST', headers: { 'content-length': '99999' }, body: 'small' }), 32), hasStatus(413))
  const body = new ReadableStream<Uint8Array>({ start(controller) { controller.enqueue(new Uint8Array(33)); controller.close() } })
  await assert.rejects(readBoundedBody(streamed(body, undefined, { 'content-length': '1' }), 32), hasStatus(413))
})

test('normal multi-chunk request bodies retain exact bytes', async () => {
  const body = new ReadableStream<Uint8Array>({ start(controller) {
    controller.enqueue(new Uint8Array([0, 255, 13])); controller.enqueue(new Uint8Array([10, 1])); controller.close()
  } })
  assert.deepEqual(await readBoundedBody(streamed(body), 5), new Uint8Array([0, 255, 13, 10, 1]))
})
