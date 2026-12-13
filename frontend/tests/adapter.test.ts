import {after, beforeEach, test} from 'node:test';
import assert from 'node:assert/strict';
import {createOrder, fetchFeatured, fetchOrderHistory, fetchProductById, fetchProducts, fetchRecommendations, fetchTrending, mapOrder, mapProduct, orderPayload, requestJson} from '../src/utils/api.ts';
import {api, APIError, type CanonicalOrder, type CanonicalProduct} from '../src/utils/transport.ts';
import type {Address, Order} from '../src/types/user.ts';
import type {CartLine} from '../src/types/cart.ts';
import type {FaceProfile} from '../src/types/faceProfile.ts';

const originalFetch = globalThis.fetch;
const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), {status, headers: {'Content-Type': 'application/json'}});
const product: CanonicalProduct = {
  id: 'harper-round', name: 'Harper Round', brand: 'Radar Studio', description: 'Original frame', shape: 'round', gender: 'unisex', material: 'acetate',
  pricePaise: 1420800, price: 1, currency: 'INR', image: '/images/harper.webp', images: ['/images/harper.webp'], frameWidthMm: 136,
  rating: 4.8, reviewCount: 57, tags: ['original'], isActive: true, isFeatured: true, isTrending: false,
  variants: [{id: 'harper-round-tortoise', productId: 'harper-round', color: 'Tortoise', hex: '#6F4935', colorTone: 'warm', sku: 'RDR-001', stock: 8, isActive: true}],
  lensOptions: [{id: 'standard', name: 'Standard clear', description: 'Clear lenses', pricePaise: 0}, {id: 'photochromic', name: 'Photochromic', description: 'Changes in sunlight', pricePaise: 432000}],
};
const profile: FaceProfile = {faceShape: 'oval', faceShapeConfidence: 1, measurements: {faceWidthMm: 186, faceHeightMm: 184, jawWidthMm: 118, foreheadWidthMm: 122, pupillaryDistanceMm: 63}, sizeCategory: 'wide', monkTone: 5, undertone: 'neutral', method: 'manual', consentGiven: true, createdAt: '2026-10-02'};
const address: Address = {fullName: ' Demo Customer ', email: ' DEMO@example.com ', line1: ' 12 Example Road ', line2: ' ', city: ' Mumbai ', state: ' Maharashtra ', postalCode: '400001', country: 'India'};
const line = {productId: product.id, variantId: product.variants[0].id, lensOptionId: 'photochromic', quantity: 1, price: 0.01, lensPriceModifier: -999, productName: 'Untrusted client name'} as CartLine;
const order: CanonicalOrder = {
  id: 'order-1', requestId: 'request-123', status: 'confirmed', paymentStatus: 'paid', paymentReference: 'mock-123', currency: 'INR',
  subtotalPaise: 1852800, shippingPaise: 0, taxPaise: 148224, totalPaise: 2001024, createdAt: '2026-10-15T10:00:00Z',
  shippingAddress: {fullName: 'Demo Customer', email: 'demo@example.com', addressLine1: '12 Example Road', city: 'Mumbai', state: 'Maharashtra', postalCode: '400001', country: 'India'},
  items: [{productId: product.id, variantId: product.variants[0].id, lensId: 'photochromic', quantity: 1, productName: product.name, image: product.image, color: 'Tortoise', lensName: 'Photochromic', unitPricePaise: 1852800, lineTotalPaise: 1852800}],
};
beforeEach(async () => {globalThis.fetch = async () => new Response(null, {status: 204}); await api.logout()});
after(() => {globalThis.fetch = originalFetch});

test('product adapter preserves original UI fields and exact paise-derived prices', () => {
  const mapped = mapProduct(product);
  assert.equal(mapped.brand, 'Radar Studio');
  assert.equal(mapped.price, 14208); // Ignore the display-only, deliberately incorrect price field.
  assert.equal(mapped.isFeatured, true);
  assert.equal(mapped.isTrending, false);
  assert.equal(mapped.material, 'acetate');
  assert.deepEqual(mapped.variants, [{id: 'harper-round-tortoise', colorName: 'Tortoise', colorHex: '#6F4935', colorTone: 'warm', stock: 8}]);
  assert.deepEqual(mapped.lensOptions[1], {id: 'photochromic', name: 'Photochromic', description: 'Changes in sunlight', priceModifier: 4320});
});

test('catalogue adapter preserves repeated filters and translates original sort values', async () => {
  globalThis.fetch = async (url) => {
    const query = new URL(String(url), 'http://localhost').searchParams;
    assert.deepEqual(query.getAll('shape'), ['round', 'rimless']);
    assert.deepEqual(query.getAll('gender'), ['men', 'unisex']);
    assert.equal(query.get('sort'), 'price_asc');
    assert.equal(query.get('maxPrice'), '15000');
    return response({products: [product], total: 1, page: 2, pageSize: 12, totalPages: 3});
  };
  const result = await fetchProducts({shapes: ['round', 'rimless'], genders: ['men', 'unisex'], maxPrice: 15000, sort: 'price-asc', page: 2, pageSize: 12});
  assert.deepEqual(result, {items: [mapProduct(product)], total: 1, page: 2, pageSize: 12});
});

test('homepage featured and trending sections use exact backend flags', async () => {
  const requests: string[] = [];
  globalThis.fetch = async (url) => {requests.push(String(url)); return response({products: [product], total: 1, page: 1, pageSize: 8, totalPages: 1})};
  assert.equal((await fetchFeatured())[0].id, product.id);
  assert.equal((await fetchTrending())[0].id, product.id);
  assert.equal(new URL(requests[0], 'http://localhost').searchParams.get('featured'), 'true');
  assert.equal(new URL(requests[0], 'http://localhost').searchParams.get('pageSize'), '4');
  assert.equal(new URL(requests[1], 'http://localhost').searchParams.get('trending'), 'true');
  assert.equal(new URL(requests[1], 'http://localhost').searchParams.get('pageSize'), '8');
});

test('product envelope unwraps and a genuine 404 alone becomes undefined', async () => {
  globalThis.fetch = async () => response({product});
  assert.equal((await fetchProductById(product.id))?.name, product.name);
  globalThis.fetch = async () => response({code: 'product_not_found', message: 'Not found', details: null}, 404);
  assert.equal(await fetchProductById('missing'), undefined);
  globalThis.fetch = async () => response({code: 'database_error', message: 'Database offline', details: null}, 503);
  await assert.rejects(fetchProductById(product.id), /Database offline/);
});

test('recommendations send only consented matching inputs and retain server scores', async () => {
  const breakdown = {shape: 35, fit: 4, colour: 20, history: 7.5, popularity: 4.8};
  globalThis.fetch = async (_url, options) => {
    assert.deepEqual(JSON.parse(String(options?.body)), {faceShape: 'oval', faceWidth: 186, undertone: 'neutral', limit: 32, purchasedProductIds: ['past-frame']});
    return response({recommendations: [{product, score: 71, matchScore: 71, fitRating: 'Tight', reasons: ['Server explanation'], recommendedVariantId: product.variants[0].id, breakdown}]});
  };
  const result = await fetchRecommendations(profile, [{items: [{productId: 'past-frame'}, {productId: 'past-frame'}]} as Order]);
  assert.deepEqual(result[0], {product: mapProduct(product), matchScore: 71, fitRating: 'Tight', reasons: ['Server explanation'], recommendedVariantId: 'harper-round-tortoise', breakdown});
  await assert.rejects(fetchRecommendations({...profile, consentGiven: false}, []), (error: unknown) => error instanceof APIError && error.code === 'CONSENT_REQUIRED');
});

test('checkout maps address and lens IDs, sends no client prices, and keeps idempotency', async () => {
  globalThis.fetch = async (url, options) => {
    assert.equal(String(url), '/api/orders');
    assert.equal(new Headers(options?.headers).get('Idempotency-Key'), 'request-123');
    assert.deepEqual(JSON.parse(String(options?.body)), {items: [{productId: product.id, variantId: 'harper-round-tortoise', lensId: 'photochromic', quantity: 1}], shippingAddress: order.shippingAddress, paymentToken: 'demo_success', requestId: 'request-123'});
    return response({order}, 201);
  };
  const mapped = await createOrder([line], address, 'demo_success', 'request-123');
  assert.equal(mapped.total, 20010.24);
  assert.equal(mapped.items[0].unitPrice, 18528);
  assert.equal(mapped.items[0].image, product.image);
  assert.equal(mapped.items[0].variantColorName, 'Tortoise');
  assert.equal(mapped.items[0].lensOptionName, 'Photochromic');
  assert.equal(mapped.address.line1, '12 Example Road');
});

test('history uses the same authoritative order mapper as checkout', async () => {
  globalThis.fetch = async () => response({orders: [order], total: 1, page: 1, pageSize: 100, totalPages: 1});
  assert.deepEqual(await fetchOrderHistory(), {orders: [mapOrder(order)], total: 1, page: 1, pageSize: 100, totalPages: 1});
});

test('optional contact email can fall back to signed-in user; unsupported countries fail explicitly', async () => {
  globalThis.fetch = async () => response({user: {id: 'u1', name: 'Demo', email: 'account@example.com', role: 'customer'}, accessToken: 'token', tokenType: 'bearer', expiresIn: 900});
  await api.login('account@example.com', 'TestPassword123!');
  assert.equal(orderPayload([line], {...address, email: undefined}, 'demo_success').shippingAddress.email, 'account@example.com');
  assert.throws(() => orderPayload([line], {...address, country: 'United States'}, 'demo_success'), (error: unknown) => error instanceof APIError && error.code === 'COUNTRY_UNSUPPORTED');
});

test('raw API helper cannot send bearer tokens to external URLs', async () => {
  await assert.rejects(requestJson('https://example.com/api/orders'), (error: unknown) => error instanceof APIError && error.code === 'INVALID_PATH');
});
