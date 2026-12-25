import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { validateCheckout, validatePaymentResult } from '../lib/payments/validation.ts'
import { validSignature, validCheckoutSignature, assertPaymentMatches, isCaptured, razorpay } from '../lib/payments/razorpay.ts'
import { authorizeCustomer } from '../lib/auth/customer-access.ts'
import { HttpError } from '../lib/http.ts'
import { getPaymentConfig } from '../lib/payments/config.ts'

function input() {
  return { requestId: '40000000-0000-4000-8000-000000000001',
    items: [{ productId: '20000000-0000-4000-8000-000000000001', weight: '100g', quantity: 2 }],
    shipping: 'standard', expectedTotal: 16000,
    address: { name: 'Test Customer', email: 'test@example.com', phone: '+91 9876543210', address: 'Test Street 1', landmark: '', city: 'Kochi', pincode: '682001', state: 'Kerala' } }
}
const invalid = (error: unknown) => error instanceof HttpError && error.status === 400

test('new checkout requires explicit enablement, valid keys and a configured webhook secret', () => {
  const config = { RAZORPAY_KEY_ID: 'rzp_test_123', RAZORPAY_KEY_SECRET: 'test-secret', RAZORPAY_PAYMENTS_ENABLED: 'true', RAZORPAY_WEBHOOK_SECRET: 'test-webhook-secret-long-enough' }
  assert.equal(getPaymentConfig(config, true).keyId, 'rzp_test_123')
  for (const change of [{ RAZORPAY_PAYMENTS_ENABLED: 'false' }, { RAZORPAY_KEY_ID: '' }, { RAZORPAY_KEY_SECRET: '' }, { RAZORPAY_WEBHOOK_SECRET: '' }]) {
    assert.throws(() => getPaymentConfig({ ...config, ...change }, true))
  }
  assert.throws(() => getPaymentConfig({ ...config, RAZORPAY_KEY_ID: 'rzp_live_123' }, true))
  assert.equal(getPaymentConfig({ ...config, RAZORPAY_KEY_ID: 'rzp_live_123', RAZORPAY_ALLOW_LIVE: 'true' }, true).keyId, 'rzp_live_123')
  assert.equal(getPaymentConfig({ ...config, RAZORPAY_KEY_ID: 'rzp_live_123', RAZORPAY_ALLOW_LIVE: 'false', RAZORPAY_PAYMENTS_ENABLED: 'false' }).keyId, 'rzp_live_123')
})

test('checkout strips injected prices, ownership and payment status; normalizes contact', () => {
  const data = input()
  const validated = validateCheckout({ ...data, user_id: 'attacker', status: 'paid', amount: 1,
    items: [{ ...data.items[0], price: 1 }], address: { ...data.address, role: 'admin' } })
  assert.deepEqual(validated.items, data.items)
  assert.equal(validated.address.phone, '9876543210')
  assert.equal('status' in validated, false)
  assert.equal('role' in validated.address, false)
})

test('checkout rejects bad quantities, duplicate lines, unsupported shipping and preview coupons', () => {
  const data = input()
  for (const change of [
    { items: [] }, { items: Array(31).fill(data.items[0]) }, { items: [data.items[0], data.items[0]] },
    ...[0, -1, 1.5, 21, '2'].map(quantity => ({ items: [{ ...data.items[0], quantity }] })),
    { items: [{ ...data.items[0], productId: 'old-mock-product' }] }, { shipping: 'free' },
    { expectedTotal: 1.5 }, { expectedTotal: 50000001 }, { coupon: 'DLK10' }, { requestId: '../orders' },
  ]) assert.throws(() => validateCheckout({ ...data, ...change }), invalid)
})

test('checkout bounds and validates delivery contact data', () => {
  const data = input()
  for (const change of [{ name: 'x' }, { name: 'x'.repeat(121) }, { email: 'invalid' }, { phone: '1234567890' },
    { phone: '99999999999999999999' }, { pincode: '000001' }, { address: 'x' }, { city: 'Kochi\nInjected' }, { state: '' }]) {
    assert.throws(() => validateCheckout({ ...data, address: { ...data.address, ...change } }), invalid)
  }
})

const secret = 'test-only-key-secret-for-unit-tests'
const sign = (message: string, key = secret) => createHmac('sha256', key).update(message).digest('hex')
test('checkout signatures bind the stored provider order and payment, rejecting substitutions and malformed signatures', () => {
  const signature = sign('order_saved|pay_123')
  assert.equal(validCheckoutSignature('order_saved', 'pay_123', signature, secret), true)
  assert.equal(validCheckoutSignature('order_other', 'pay_123', signature, secret), false)
  assert.equal(validCheckoutSignature('order_saved', 'pay_other', signature, secret), false)
  for (const value of [null, '', 'x'.repeat(64), 'a'.repeat(63), 'a'.repeat(65)]) assert.equal(validSignature('order_saved|pay_123', value, secret), false)
})

test('webhook signatures use exact raw bytes and the separate webhook secret', () => {
  const body = '{ "event": "payment.captured" }'
  const webhookSecret = 'test-only-independent-webhook-secret'
  const signature = sign(body, webhookSecret)
  assert.equal(validSignature(new TextEncoder().encode(body), signature, webhookSecret), true)
  assert.equal(validSignature(JSON.stringify(JSON.parse(body)), signature, webhookSecret), false)
  assert.equal(validSignature(body, signature, secret), false)
  assert.equal(validSignature(body + '\n', signature, webhookSecret), false)
})

const order = { razorpay_order_id: 'order_saved', total_paise: 16000, currency: 'INR' }
const payment = { id: 'pay_123', order_id: 'order_saved', amount: 16000, currency: 'INR', status: 'captured', captured: true, amount_refunded: 0 }
test('only captured payments with matching order, amount, currency and valid refunds are accepted', () => {
  assert.doesNotThrow(() => assertPaymentMatches(payment, order))
  for (const change of [{ order_id: 'order_elsewhere' }, { amount: 1 }, { currency: 'USD' }, { amount_refunded: -1 }, { amount_refunded: 16001 }, { amount_refunded: 0.5 }]) {
    assert.throws(() => assertPaymentMatches({ ...payment, ...change }, order))
  }
  assert.equal(isCaptured(payment), true)
  assert.equal(isCaptured({ ...payment, captured: false }), false)
  assert.equal(isCaptured({ ...payment, status: 'authorized' }), false)
  assert.equal(isCaptured({ ...payment, status: 'refunded', amount_refunded: 16000 }), true)
})

test('payment callback input rejects arbitrary IDs, URL paths and missing signatures', () => {
  const result = { razorpay_order_id: 'order_saved', razorpay_payment_id: 'pay_123', razorpay_signature: sign('order_saved|pay_123') }
  assert.equal(validatePaymentResult(result).paymentId, 'pay_123')
  for (const change of [{ razorpay_order_id: '../other' }, { razorpay_payment_id: 'pay_../../' }, { razorpay_signature: 'bad' }]) assert.throws(() => validatePaymentResult({ ...result, ...change }), invalid)
})

test('gateway creates INR orders with no partial payments, server amount, Basic auth and no caching', async () => {
  let calls = 0
  const transport: typeof fetch = async (url, init) => {
    calls++
    assert.equal(url, 'https://api.razorpay.com/v1/orders')
    assert.equal(init?.method, 'POST')
    assert.equal(init?.cache, 'no-store')
    assert.equal(init?.redirect, 'error')
    assert.deepEqual(JSON.parse(init?.body as string), { amount: 16000, currency: 'INR', receipt: 'local-order-id', partial_payment: false })
    assert.equal((init?.headers as Record<string, string>).Authorization, `Basic ${Buffer.from('rzp_test_123:test-secret').toString('base64')}`)
    return Response.json({ id: 'order_saved', amount: 16000, currency: 'INR' })
  }
  await razorpay({ keyId: 'rzp_test_123', keySecret: 'test-secret' }, transport).createOrder(16000, 'local-order-id')
  assert.equal(calls, 1)
})

test('provider errors and ambiguous timeouts are never retried or leaked', async () => {
  let calls = 0
  const transport: typeof fetch = async () => { calls++; return new Response('private provider diagnostics', { status: 400 }) }
  await assert.rejects(razorpay({ keyId: 'rzp_test_123', keySecret: secret }, transport).createOrder(16000, 'local-order-id'), error => error instanceof HttpError && !error.message.includes('private'))
  assert.equal(calls, 1)
  const timedOut: typeof fetch = async () => { calls++; throw new Error('timeout') }
  await assert.rejects(razorpay({ keyId: 'rzp_test_123', keySecret: secret }, timedOut).createOrder(16000, 'local-order-id'))
  assert.equal(calls, 2)
})

test('customer payment APIs require server-verified bearer identity, rejecting cookies and cross-site requests', async () => {
  const make = () => ({ auth: { async getUser(token: string) { assert.equal(token, 'valid'); return { data: { user: { id: 'verified-customer' } }, error: null } } } })
  const request = (headers: Record<string, string>) => new Request('https://shop.example/api/checkout', { headers })
  assert.equal((await authorizeCustomer(request({ authorization: 'Bearer valid' }), make)).id, 'verified-customer')
  const cases: Record<string, string>[] = [{}, { cookie: 'user=admin' }, { authorization: 'Bearer forged token' }, { authorization: 'Bearer valid', 'sec-fetch-site': 'cross-site' }]
  for (const headers of cases) {
    await assert.rejects(authorizeCustomer(request(headers), () => { throw new Error('must not call server') }), error => error instanceof HttpError && [401, 403].includes(error.status))
  }
  await assert.rejects(authorizeCustomer(request({ authorization: 'Bearer valid' }), () => ({ auth: { async getUser() { return { data: { user: { id: 'forged' } }, error: new Error('expired') } } } })), error => error instanceof HttpError && error.status === 401)
  await assert.rejects(authorizeCustomer(request({ authorization: 'Bearer valid' }), () => ({ auth: { async getUser() { return { data: { user: { id: 'guest', is_anonymous: true } }, error: null } } } })), error => error instanceof HttpError && error.status === 401)
})
