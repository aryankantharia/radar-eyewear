/** The single frontend API boundary. Monetary calculations use integer paise. */
export type Role = 'customer' | 'admin'
export interface User {id: string; name: string; email: string; role: Role}
export interface Variant {id: string; productId: string; color: string; hex: string; colorTone: 'warm' | 'cool' | 'neutral'; sku: string; stock: number; isActive: boolean}
export interface Product {id: string; name: string; brand: string; description: string; shape: string; gender: string; pricePaise: number; price: number; currency: string; image: string; images: string[]; rating: number; reviewCount: number; frameWidthMm: number; material: string; tags: string[]; variants: Variant[]; isActive: boolean; isFeatured: boolean; isTrending: boolean; lensOptions: {id: string; name: string; description: string; pricePaise: number}[]}
export interface Page<T> {total: number; page: number; pageSize: number; totalPages: number; products: T[]}
export interface CatalogueQuery {q?: string; shape?: string | string[]; gender?: string | string[]; minPrice?: number; maxPrice?: number; sort?: string; page?: number; pageSize?: number; featured?: boolean; trending?: boolean}
export type LensId = 'standard' | 'blue-light' | 'photochromic' | 'prescription'
export interface OrderLine {productId: string; variantId: string; lensId: LensId; quantity: number}
export interface ShippingAddress {fullName: string; email: string; addressLine1: string; addressLine2?: string; city: string; state: string; postalCode: string; country: 'India'}
export interface OrderInput {requestId?: string; items: OrderLine[]; shippingAddress: ShippingAddress; paymentToken: 'demo_success' | 'demo_decline'}
export interface Order {id: string; requestId: string; status: string; paymentStatus: string; paymentReference: string; currency: string; subtotalPaise: number; shippingPaise: number; taxPaise: number; totalPaise: number; shippingAddress: ShippingAddress; createdAt: string; items: (OrderLine & {productName: string; image: string; color: string; lensName: string; unitPricePaise: number; lineTotalPaise: number})[]}
export interface OrderPage {orders: Order[]; total: number; page: number; pageSize: number; totalPages: number}
export interface AdminStats {totalRevenuePaise: number; totalOrders: number; totalProducts: number; activeProducts: number; lowStockVariants: number; recentOrders: Order[]}
export interface Recommendation {product: Product; score: number; reasons: string[]; matchScore: number; fitRating: 'Great' | 'Okay' | 'Tight' | 'Loose'; recommendedVariantId: string; breakdown: {shape: number; fit: number; colour: number; history: number; popularity: number}}
export interface FaceProfile {faceShape: string; faceWidth: number; undertone: string; limit?: number; purchasedProductIds?: string[]}
export type VariantInput = Omit<Variant, 'productId'>
export interface ProductInput {id: string; name: string; brand?: string; description: string; shape: string; gender: string; pricePaise: number; image: string; images: string[]; rating?: number; reviewCount?: number; frameWidthMm: number; material: string; tags: string[]; isActive: boolean; isFeatured?: boolean; isTrending?: boolean; variants: VariantInput[]}
interface AuthResponse {user: User; accessToken: string; tokenType: string; expiresIn: number}
export class APIError extends Error {
  constructor(public code: string, message: string, public details: unknown = null, public status = 0) {super(message); this.name = 'APIError'}
}
// Explicit aliases keep the server DTOs distinct from the preserved UI types.
export type CanonicalProduct = Product
export type CanonicalOrder = Order
export type CanonicalRecommendation = Recommendation

let accessToken: string | null = null
let sessionUser: User | null = null
let refreshFlight: Promise<User> | null = null
let logoutFlight: Promise<void> | null = null
let sessionEpoch = 0
const listeners = new Set<(user: User | null) => void>()
export function subscribeSession(listener: (user: User | null) => void): () => void {
  listeners.add(listener)
  return () => {listeners.delete(listener)}
}
function setSession(result: AuthResponse | null) {
  accessToken = result?.accessToken ?? null
  sessionUser = result?.user ?? null
  listeners.forEach(listener => listener(sessionUser))
}
export const currentSession = () => sessionUser

async function send<T>(path: string, options: RequestInit = {}, retry = true): Promise<T> {
  const headers = new Headers(options.headers)
  const requestToken = accessToken
  const requestEpoch = sessionEpoch
  if (options.body) headers.set('Content-Type', 'application/json')
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  let response: Response
  try {response = await fetch(`/api${path}`, {...options, headers, credentials: 'include'})}
  catch {throw new APIError('NETWORK_ERROR', 'Cannot reach Radar. Check your connection and try again.')}
  if (response.status === 401 && retry && !['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'].includes(path)) {
    if (requestEpoch !== sessionEpoch || logoutFlight) throw new APIError('SESSION_CHANGED', 'Your session changed. Sign in again to continue.', null, 401)
    // Another request may already have refreshed while this response was in flight.
    if (!accessToken || requestToken === accessToken) await refresh()
    return send<T>(path, options, false)
  }
  if (response.status === 204) return undefined as T
  let result: unknown
  try {result = await response.json()}
  catch {throw new APIError('INVALID_RESPONSE', 'The server returned an unreadable response.', null, response.status)}
  if (!response.ok) {
    const error = result as {code?: string; message?: string; details?: unknown}
    throw new APIError(error.code ?? 'REQUEST_FAILED', error.message ?? 'Request failed.', error.details, response.status)
  }
  return result as T
}
/** Raw same-origin API access for existing callers; never send bearer tokens to another host. */
export function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  if (!path.startsWith('/api/')) return Promise.reject(new APIError('INVALID_PATH', 'API paths must start with /api/.'))
  return send<T>(path.slice(4), options)
}
async function authenticate(path: '/auth/login' | '/auth/register', body: unknown): Promise<User> {
  // Serialize cookie mutations so an old refresh/logout cannot overwrite a new login.
  if (logoutFlight) await logoutFlight.catch(() => {})
  const epoch = ++sessionEpoch
  if (refreshFlight) await refreshFlight.catch(() => {})
  if (epoch !== sessionEpoch) throw new APIError('SESSION_CHANGED', 'Your session changed. Please sign in again.')
  const result = await send<AuthResponse>(path, {method: 'POST', body: JSON.stringify(body)}, false)
  if (epoch !== sessionEpoch) throw new APIError('SESSION_CHANGED', 'Your session changed. Please sign in again.')
  setSession(result)
  return result.user
}
export function refresh(): Promise<User> {
  if (logoutFlight) return Promise.reject(new APIError('SESSION_CHANGED', 'You are signing out.', null, 401))
  if (!refreshFlight) {
    const epoch = sessionEpoch
    refreshFlight = send<AuthResponse>('/auth/refresh', {method: 'POST'}, false)
      .then(result => {if (epoch !== sessionEpoch) throw new APIError('SESSION_CHANGED', 'Your session changed. Please sign in again.'); setSession(result); return result.user})
      .catch((error: unknown) => {if (epoch === sessionEpoch) setSession(null); throw error})
      .finally(() => {refreshFlight = null})
  }
  return refreshFlight
}
function logout(): Promise<void> {
  if (logoutFlight) return logoutFlight
  sessionEpoch++
  setSession(null)
  const pendingRefresh = refreshFlight
  logoutFlight = (async () => {
    // Wait for cookie rotation before revoking the session family.
    if (pendingRefresh) await pendingRefresh.catch(() => {})
    await send<void>('/auth/logout', {method: 'POST'}, false)
  })().finally(() => {logoutFlight = null})
  return logoutFlight
}
async function deleteAccount(): Promise<void> {
  // Finish any cookie rotation first. Failed deletion leaves the local session intact.
  if (logoutFlight) await logoutFlight
  if (refreshFlight) await refreshFlight.catch(() => {})
  await send<void>('/auth/me', {method: 'DELETE'})
  sessionEpoch++
  setSession(null)
}
function queryString(values: object): string {
  const params = new URLSearchParams()
  Object.entries(values).forEach(([key, value]) => {
    if (Array.isArray(value)) value.forEach(item => params.append(key, String(item)))
    else if (value !== undefined && value !== '') params.set(key, String(value))
  })
  return params.toString()
}
const json = (method: string, value: unknown): RequestInit => ({method, body: JSON.stringify(value)})
export const api = {
  products: (query: CatalogueQuery = {}) => send<Page<Product>>(`/products?${queryString(query)}`),
  product: (id: string) => send<{product: Product}>(`/products/${encodeURIComponent(id)}`),
  register: (name: string, email: string, password: string) => authenticate('/auth/register', {name, email, password}),
  login: (email: string, password: string) => authenticate('/auth/login', {email, password}),
  refresh,
  me: () => send<{user: User}>('/auth/me'),
  logout,
  deleteAccount,
  createOrder: (payload: OrderInput, key: string) => send<{order: Order}>('/orders', {...json('POST', {...payload, requestId: key}), headers: {'Idempotency-Key': key}}),
  orders: (page = 1, pageSize = 10) => send<OrderPage>(`/orders?${queryString({page, pageSize})}`),
  order: (id: string) => send<{order: Order}>(`/orders/${encodeURIComponent(id)}`),
  recommendations: (profile: FaceProfile) => send<{recommendations: Recommendation[]}>('/recommendations', json('POST', profile)),
  adminProducts: (page = 1, pageSize = 100) => send<Page<Product>>(`/admin/products?${queryString({page, pageSize})}`),
  createProduct: (product: ProductInput) => send<{product: Product}>('/admin/products', json('POST', product)),
  updateProduct: (id: string, changes: Partial<Omit<ProductInput, 'id' | 'variants'>>) => send<{product: Product}>(`/admin/products/${encodeURIComponent(id)}`, json('PATCH', changes)),
  deleteProduct: (id: string) => send<void>(`/admin/products/${encodeURIComponent(id)}`, {method: 'DELETE'}),
  createVariant: (productId: string, variant: VariantInput) => send<{product: Product}>(`/admin/products/${encodeURIComponent(productId)}/variants`, json('POST', variant)),
  updateVariant: (id: string, changes: Partial<Pick<Variant, 'stock' | 'color' | 'hex' | 'isActive'>>) => send<{product: Product}>(`/admin/variants/${encodeURIComponent(id)}`, json('PATCH', changes)),
  adminOrders: (page = 1, pageSize = 20, status?: string) => send<OrderPage>(`/admin/orders?${queryString({page, pageSize, status})}`),
  updateOrderStatus: (orderId: string, status: string) => send<{order: Order}>(`/admin/orders/${encodeURIComponent(orderId)}`, json('PATCH', {status})),
  adminStats: () => send<AdminStats>('/admin/stats'),
  adminDbTables: () => send<{
    dialect: string;
    tables: Array<{
      name: string;
      rowCount: number;
      columns: string[];
      editable: boolean;
      columnMeta: Array<{name: string; type: string; nullable: boolean; primaryKey: boolean; editable: boolean}>;
    }>;
  }>('/admin/db/tables'),
  adminDbTableRows: (
    table: string,
    page = 1,
    pageSize = 25,
    opts?: {sortBy?: string; sortDir?: 'asc' | 'desc'; q?: string},
  ) => send<{
    dialect: string;
    table: string;
    primaryKey: string | null;
    editable: boolean;
    columns: string[];
    columnMeta: Array<{name: string; type: string; nullable: boolean; primaryKey: boolean; editable: boolean}>;
    rows: Record<string, unknown>[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  }>(`/admin/db/table/${encodeURIComponent(table)}?${queryString({page, pageSize, ...opts})}`),
  adminDbUpdateRow: (table: string, rowId: string, updates: Record<string, unknown>) =>
    send<{updated: boolean}>(`/admin/db/table/${encodeURIComponent(table)}/${encodeURIComponent(rowId)}`, json('PATCH', {updates})),
}

export const LENSES: Record<LensId, {label: string; pricePaise: number}> = {
  standard: {label: 'Standard', pricePaise: 0},
  'blue-light': {label: 'Blue light filtering', pricePaise: 240_000},
  photochromic: {label: 'Photochromic', pricePaise: 432_000},
  prescription: {label: 'Prescription-ready', pricePaise: 576_000},
}
export const formatMoney = (paise: number): string => new Intl.NumberFormat('en-IN', {style: 'currency', currency: 'INR', maximumFractionDigits: paise % 100 === 0 ? 0 : 2}).format(paise / 100)
