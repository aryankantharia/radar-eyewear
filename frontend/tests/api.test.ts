import { after, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { api, APIError, currentSession, formatMoney, type OrderInput } from '../src/utils/transport.ts'

const originalFetch = globalThis.fetch
const user = {id: 'u1', name: 'Demo', email: 'demo@example.com', role: 'customer'}
const session = {user, accessToken: 'access-1', tokenType: 'bearer', expiresIn: 900}
const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), {status, headers: {'Content-Type': 'application/json'}})
beforeEach(async () => {globalThis.fetch = async () => new Response(null, {status: 204}); await api.logout()})
after(() => {globalThis.fetch = originalFetch})

test('catalogue encodes search and rupee filters; display uses exact paise', async () => {
  globalThis.fetch = async (url, init) => {
    assert.equal(String(url), '/api/products?q=round+%26+olive&maxPrice=3000&page=2')
    assert.equal(init?.credentials, 'include')
    return response({products: [], total: 0, page: 2, pageSize: 12, totalPages: 0})
  }
  await api.products({q: 'round & olive', maxPrice: 3000, page: 2})
  assert.equal(formatMoney(12345), '₹123.45')
})

test('concurrent protected 401 responses share one refresh and retry once', async () => {
  let refreshCalls = 0, ordersCalls = 0
  globalThis.fetch = async (url, init) => {
    if (String(url).endsWith('/auth/refresh')) {refreshCalls++; await new Promise(resolve => setTimeout(resolve, 5)); return response(session)}
    ordersCalls++
    if (new Headers(init?.headers).get('Authorization') !== 'Bearer access-1') return response({code: 'UNAUTHORIZED', message: 'Expired', details: null}, 401)
    return response({orders: [], total: 0, page: 1, pageSize: 10, totalPages: 0})
  }
  await Promise.all([api.orders(), api.orders()])
  assert.equal(refreshCalls, 1)
  assert.equal(ordersCalls, 4)
  assert.equal(currentSession()?.id, 'u1')
})

test('order refresh retry preserves idempotency header and body and excludes prices', async () => {
  const calls: RequestInit[] = []
  globalThis.fetch = async (url, init) => {
    if (String(url).endsWith('/auth/refresh')) return response(session)
    calls.push(init ?? {})
    return calls.length === 1 ? response({code: 'UNAUTHORIZED', message: 'Expired'}, 401) : response({order: {id: 'order-1'}}, 201)
  }
  const payload: OrderInput = {items: [{productId: 'p1', variantId: 'v1', lensId: 'standard', quantity: 1}], shippingAddress: {fullName: 'Demo Customer', email: 'demo@example.com', addressLine1: '12 Example Street', city: 'Mumbai', state: 'Maharashtra', postalCode: '400001', country: 'India'}, paymentToken: 'demo_success'}
  await api.createOrder(payload, 'safe-order-key')
  assert.equal(calls.length, 2)
  assert.equal(new Headers(calls[0].headers).get('Idempotency-Key'), 'safe-order-key')
  assert.equal(new Headers(calls[1].headers).get('Idempotency-Key'), 'safe-order-key')
  assert.equal(calls[0].body, calls[1].body)
  assert.equal(JSON.parse(String(calls[0].body)).requestId, 'safe-order-key')
  assert.equal('price' in JSON.parse(String(calls[0].body)).items[0], false)
})

test('consistent API errors retain code, details, and HTTP status', async () => {
  globalThis.fetch = async () => response({code: 'OUT_OF_STOCK', message: 'No stock remains.', details: {variantId: 'v1'}}, 409)
  await assert.rejects(api.product('p1'), (err: unknown) => err instanceof APIError && err.code === 'OUT_OF_STOCK' && err.status === 409 && err.message === 'No stock remains.' && (err.details as {variantId: string}).variantId === 'v1')
})

test('me refreshes once and a still unauthorized response cannot loop', async () => {
  let meCalls = 0, refreshCalls = 0
  globalThis.fetch = async (url) => {
    if (String(url).endsWith('/auth/refresh')) {refreshCalls++; return response(session)}
    meCalls++
    return response({code: 'unauthorized', message: 'Account is unavailable.', details: null}, 401)
  }
  await assert.rejects(api.me(), (err: unknown) => err instanceof APIError && err.status === 401)
  assert.equal(refreshCalls, 1)
  assert.equal(meCalls, 2)
})

test('an in-flight refresh cannot restore a logged-out session', async () => {
  let releaseRefresh!: () => void
  let logoutCalls = 0
  globalThis.fetch = async (url) => {
    if (String(url).endsWith('/auth/refresh')) {await new Promise<void>(resolve => {releaseRefresh = resolve}); return response(session)}
    if (String(url).endsWith('/auth/logout')) {logoutCalls++; return new Response(null, {status: 204})}
    return response(session)
  }
  await api.login('demo@example.com', 'TestPassword123!')
  const pendingRefresh = api.refresh()
  // Attach a handler immediately because logout deliberately invalidates refresh.
  const rejectedRefresh = assert.rejects(pendingRefresh, (err: unknown) => err instanceof APIError && err.code === 'SESSION_CHANGED')
  const pendingLogout = api.logout()
  assert.equal(currentSession(), null)
  assert.equal(logoutCalls, 0)
  releaseRefresh()
  await Promise.all([rejectedRefresh, pendingLogout])
  assert.equal(logoutCalls, 1)
  assert.equal(currentSession(), null)
})

test('late 401 after another request refreshed retries without another rotation', async () => {
  let releaseLate!: () => void
  let refreshCalls = 0, orderCalls = 0
  globalThis.fetch = async (url, init) => {
    if (String(url).endsWith('/auth/refresh')) {refreshCalls++; return response({...session, accessToken: 'access-2'})}
    if (String(url).endsWith('/auth/login')) return response(session)
    orderCalls++
    if (new Headers(init?.headers).get('Authorization') === 'Bearer access-2') return response({orders: []})
    if (orderCalls === 1) await new Promise<void>(resolve => {releaseLate = resolve})
    return response({code: 'unauthorized', message: 'Expired'}, 401)
  }
  await api.login('demo@example.com', 'TestPassword123!')
  const lateRequest = api.orders()
  await api.orders()
  releaseLate()
  await lateRequest
  assert.equal(refreshCalls, 1)
  assert.equal(orderCalls, 4)
})

test('account deletion cannot be undone by a refresh response already in flight', async () => {
  let releaseDelete!: () => void, releaseRefresh!: () => void
  globalThis.fetch = async (url, options) => {
    if (String(url).endsWith('/auth/refresh')) {await new Promise<void>(resolve => {releaseRefresh = resolve}); return response(session)}
    if (options?.method === 'DELETE') {await new Promise<void>(resolve => {releaseDelete = resolve}); return new Response(null, {status: 204})}
    return response(session)
  }
  await api.login('demo@example.com', 'TestPassword123!')
  const deletion = api.deleteAccount()
  const refreshing = api.refresh()
  const invalidated = assert.rejects(refreshing, (error: unknown) => error instanceof APIError && error.code === 'SESSION_CHANGED')
  releaseDelete()
  await deletion
  assert.equal(currentSession(), null)
  releaseRefresh()
  await invalidated
  assert.equal(currentSession(), null)
})

test('failed account deletion preserves the active local session', async () => {
  globalThis.fetch = async (_url, options) => options?.method === 'DELETE' ? response({code: 'unavailable', message: 'Try again later.', details: null}, 503) : response(session)
  await api.login('demo@example.com', 'TestPassword123!')
  await assert.rejects(api.deleteAccount(), (error: unknown) => error instanceof APIError && error.status === 503)
  assert.equal(currentSession()?.id, 'u1')
})
