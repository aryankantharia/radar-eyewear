/** Adapt FastAPI's paise-based DTOs to the recovered frontend's existing types. */
import type {FrameMaterial, FrameShape, Gender, Product} from '../types/product';
import type {FaceProfile} from '../types/faceProfile';
import type {Address, Order} from '../types/user';
import type {CartLine} from '../types/cart';
import type {Recommendation} from './recommendationEngine';
import {api, APIError, currentSession, request, type CanonicalOrder, type CanonicalProduct, type OrderInput} from './transport.ts';

export {APIError as ApiError} from './transport.ts';
export const requestJson = <T>(path: string, options: RequestInit = {}): Promise<T> => request<T>(path, options);

export interface CatalogueFilters {
  search?: string;
  shapes?: FrameShape[];
  genders?: Gender[];
  maxPrice?: number;
  sort?: 'featured' | 'price-asc' | 'price-desc' | 'rating';
  page?: number;
  pageSize?: number;
}
export interface CatalogueResult {items: Product[]; total: number; page: number; pageSize: number}

export function mapProduct(product: CanonicalProduct): Product {
  return {
    id: product.id, name: product.name, brand: product.brand,
    description: product.description, shape: product.shape as FrameShape,
    material: product.material.toLowerCase() as FrameMaterial, gender: product.gender as Gender,
    price: product.pricePaise / 100, frameWidthMm: product.frameWidthMm,
    image: product.image, rating: product.rating, reviewCount: product.reviewCount,
    tags: product.tags, isTrending: product.isTrending, isFeatured: product.isFeatured,
    variants: product.variants.map(variant => ({id: variant.id, colorName: variant.color, colorHex: variant.hex, colorTone: variant.colorTone, stock: variant.stock})),
    lensOptions: product.lensOptions.map(lens => ({id: lens.id, name: lens.name, description: lens.description, priceModifier: lens.pricePaise / 100})),
  };
}

export async function fetchProducts(filters: CatalogueFilters = {}): Promise<CatalogueResult> {
  const result = await api.products({
    q: filters.search, shape: filters.shapes, gender: filters.genders, maxPrice: filters.maxPrice,
    sort: filters.sort?.replace(/-/g, '_'), page: filters.page, pageSize: filters.pageSize,
  });
  return {items: result.products.map(mapProduct), total: result.total, page: result.page, pageSize: result.pageSize};
}
export async function fetchProductById(id: string): Promise<Product | undefined> {
  try {return mapProduct((await api.product(id)).product)}
  catch (error) {if (error instanceof APIError && error.status === 404) return undefined; throw error}
}
export async function fetchFeatured(): Promise<Product[]> {
  return (await api.products({featured: true, pageSize: 4})).products.map(mapProduct);
}
export async function fetchTrending(): Promise<Product[]> {
  return (await api.products({trending: true, pageSize: 8})).products.map(mapProduct);
}
export async function fetchRecommendations(profile: FaceProfile, orders: Order[]): Promise<Recommendation[]> {
  if (profile.consentGiven !== true) throw new APIError('CONSENT_REQUIRED', 'Consent is required before requesting frame recommendations.', null, 422);
  const {recommendations} = await api.recommendations({
    faceShape: profile.faceShape, faceWidth: profile.measurements.faceWidthMm,
    undertone: profile.undertone, limit: 32,
    purchasedProductIds: [...new Set(orders.flatMap(order => order.items.map(item => item.productId)))].slice(0, 100),
  });
  // The server owns ranking and every score component. No local fallback catalogue/scoring.
  return recommendations.map(result => ({product: mapProduct(result.product), matchScore: result.matchScore, fitRating: result.fitRating, reasons: result.reasons, recommendedVariantId: result.recommendedVariantId, breakdown: result.breakdown}));
}

export type DemoPaymentToken = 'demo_success' | 'demo_decline';
export function orderPayload(lines: CartLine[], address: Address, paymentToken: DemoPaymentToken): OrderInput {
  if (address.country !== 'India') throw new APIError('COUNTRY_UNSUPPORTED', 'Checkout currently supports delivery addresses in India only.', null, 422);
  const email = (address.email || currentSession()?.email || '').trim().toLowerCase();
  if (!email) throw new APIError('EMAIL_REQUIRED', 'Enter a contact email before placing your order.', null, 422);
  return {
    items: lines.map(line => ({productId: line.productId, variantId: line.variantId, lensId: line.lensOptionId as OrderInput['items'][number]['lensId'], quantity: line.quantity})),
    shippingAddress: {fullName: address.fullName.trim(), email, addressLine1: address.line1.trim(), addressLine2: address.line2?.trim() || undefined, city: address.city.trim(), state: address.state.trim(), postalCode: address.postalCode.trim(), country: 'India'},
    paymentToken,
  };
}
export function mapOrder(order: CanonicalOrder): Order {
  return {
    id: order.id, createdAt: order.createdAt, status: 'confirmed',
    items: order.items.map(item => ({productId: item.productId, productName: item.productName, image: item.image, variantColorName: item.color, lensOptionName: item.lensName, quantity: item.quantity, unitPrice: item.unitPricePaise / 100})),
    subtotal: order.subtotalPaise / 100, shipping: order.shippingPaise / 100,
    tax: order.taxPaise / 100, total: order.totalPaise / 100,
    address: {fullName: order.shippingAddress.fullName, email: order.shippingAddress.email, line1: order.shippingAddress.addressLine1, line2: order.shippingAddress.addressLine2, city: order.shippingAddress.city, state: order.shippingAddress.state, postalCode: order.shippingAddress.postalCode, country: order.shippingAddress.country},
  };
}
export async function createOrder(lines: CartLine[], address: Address, paymentToken: DemoPaymentToken, requestId: string): Promise<Order> {
  // Only identifiers, quantities, contact details and a mock token cross the API boundary.
  return mapOrder((await api.createOrder(orderPayload(lines, address, paymentToken), requestId)).order);
}
export async function fetchOrderHistory(page = 1, pageSize = 100): Promise<{orders: Order[]; total: number; page: number; pageSize: number; totalPages: number}> {
  const result = await api.orders(page, pageSize);
  return {...result, orders: result.orders.map(mapOrder)};
}
