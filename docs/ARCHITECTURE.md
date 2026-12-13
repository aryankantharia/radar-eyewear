# Architecture and API contract

The recovered React frontend retains its routes, layout, Tailwind styling, images, scan, and try-on. `src/utils/api.ts` adapts original UI types to canonical server DTOs. `transport.ts` provides authenticated HTTP/session behavior. FastAPI routes validate input and authorize users; services implement queries and checkout; SQLAlchemy persists data; Alembic versions the schema.

## Folder structure

```text
backend/
  app/
    routes/         Validated HTTP endpoints and authorization
    services/       Catalogue queries and checkout transactions
    models.py       Tables, indexes, constraints, UTC timestamps
    auth.py         Argon2, JWTs, current-user/admin checks
    payments.py     Provider interface with local mock only
    seed.py         Insert-only recovered-catalogue import
    cli.py          Explicit administrator provisioning
    main.py         App factory, middleware, health/docs routes
  alembic/          Initial schema and recovered-catalogue upgrade
  seed_data/        Recovered 32 products / 96 variants in server format
  tests/            Contract, security, transaction, migration tests
frontend/
  src/pages/        Recovered original storefront pages
  src/components/   Recovered layout, products, scan, try-on, checkout
  src/contexts/     Cart, consented local face profile, server auth state
  src/utils/        Original helpers plus API adapter/transport
  public/           Recovered product images and Radar mark
  tests/            Original behavior checks and integration checks
docs/               Contracts, integration, provenance, verification
```

## Database schema

```mermaid
erDiagram
    USER ||--o{ REFRESH_SESSION : has
    USER ||--o{ ORDER : places
    ORDER ||--|{ ORDER_ITEM : contains
    PRODUCT ||--|{ VARIANT : offers
    PRODUCT ||--o{ ORDER_ITEM : snapshots
    VARIANT ||--o{ ORDER_ITEM : selected
    USER {
        string id PK
        string email UK
        string password_hash
        string role
        boolean is_active
    }
    REFRESH_SESSION {
        string jti PK
        string family_id
        string user_id FK
        string token_hash
        datetime expires_at
        datetime revoked_at
    }
    PRODUCT {
        string id PK
        string brand
        bigint price_paise
        json lens_options
        integer catalogue_position
        boolean is_featured
        boolean is_trending
        boolean is_active
    }
    VARIANT {
        string id PK
        string product_id FK
        string sku UK
        string color_tone
        integer position
        integer stock
        boolean is_active
    }
    ORDER {
        string id PK
        string user_id FK
        string request_id
        string payload_hash
        bigint total_paise
        json shipping_address
    }
    ORDER_ITEM {
        integer id PK
        string order_id FK
        string product_id FK
        string variant_id FK
        string lens_name
        string image
        integer quantity
        bigint unit_price_paise
        bigint line_total_paise
    }
```

`auth_rate_buckets` additionally stores hashed endpoint/IP counters for fixed-window auth limits. Orders have a unique `(user_id,request_id)` key. Money uses 64-bit integer paise; stock/money constraints prevent invalid values. `lens_options` holds each product's allowed lens IDs, names, descriptions, and integer-paise additions. Catalogue/variant positions preserve recovered product and swatch order. Order items snapshot names, color, image, lens, and price independently of later catalogue edits.

`0001_initial.py` creates the FastAPI schema. `0002_original_catalogue.py` adds recovered catalogue metadata/order-image/lens snapshots and ordering fields. This upgrades the earlier FastAPI schema; it does not import an old `http.server` database. Use a fresh database for this delivery's recovered catalogue. Seeding inserts missing records without replacing existing inventory or edits.

## Endpoints

Wire JSON is camelCase. Bearer auth means `Authorization: Bearer <accessToken>`. Unknown JSON fields are rejected. Errors use `{code,message,details}`; safe validation details omit submitted secrets/face values. `/api/docs` and `/api/openapi.json` provide complete executable schemas.

| Method | Path | Auth | Request | Success response |
|---|---|---|---|---|
| GET | `/api/health` | Public | None | `{status,currency}` |
| GET | `/api/demo/overview` | Admin | None | `{counts,recentOrders:[{id,totalPaise,createdAt}]}` |
| GET | `/api/products` | Public | `q,shape,gender,featured,trending,minPrice,maxPrice,sort,page,pageSize` | `{products,total,page,pageSize,totalPages}` |
| GET | `/api/products/{id}` | Public | Product slug | `{product}` |
| POST | `/api/auth/register` | Public; rate limited | `{name,email,password}` | `{user,accessToken,tokenType,expiresIn}` + refresh cookie |
| POST | `/api/auth/login` | Public; rate limited | `{email,password}` | Same auth envelope + refresh cookie |
| POST | `/api/auth/refresh` | Refresh cookie; allowed Origin; rate limited | Empty | Auth envelope + rotated cookie |
| POST | `/api/auth/logout` | Refresh cookie; allowed Origin; rate limited | Empty | `204`; refresh family revoked |
| GET | `/api/auth/me` | Bearer | None | `{user}` |
| DELETE | `/api/auth/me` | Bearer; reject disallowed Origin | No body | `204`; deactivate user, revoke all refresh sessions, clear cookie |
| POST | `/api/orders` | Bearer | Order input below + `Idempotency-Key` or `requestId` | `{order}`; `201` new / `200` replay |
| GET | `/api/orders` | Bearer | `page,pageSize` | `{orders,total,page,pageSize,totalPages}` for current user |
| GET | `/api/orders/{id}` | Owner | Order UUID | `{order}` |
| POST | `/api/recommendations` | Public | `{faceShape,faceWidth,undertone,limit?,purchasedProductIds?}` | `{recommendations:[{product,score,matchScore,fitRating,reasons,recommendedVariantId,breakdown}]}` |
| GET | `/api/admin/products` | Admin | `page,pageSize` | Catalogue including inactive records |
| POST | `/api/admin/products` | Admin | Product + variants | `{product}`, `201` |
| PATCH | `/api/admin/products/{id}` | Admin | Editable product fields | `{product}` |
| DELETE | `/api/admin/products/{id}` | Admin | None | `204`; soft deletion |
| POST | `/api/admin/products/{id}/variants` | Admin | Variant input | `{product}`, `201` |
| PATCH | `/api/admin/variants/{id}` | Admin | Variant fields including absolute stock | `{product}` |

## Catalogue contract

Product fields: `id,name,brand,description,shape,gender,pricePaise,price,currency,image,images,rating,reviewCount,frameWidthMm,material,tags,isFeatured,isTrending,lensOptions,variants,isActive`. `price` is display-only rupees; `pricePaise` is authoritative. Lens options contain `id,name,description,pricePaise`. Variants contain `id,productId,color,colorTone,hex,sku,stock,isActive`; response order follows the recovered swatch positions.

| Input | Meaning/allowed values |
|---|---|
| `q` | Literal text search of name, brand, tags, description, material. SQL wildcard characters are escaped. |
| `shape` | Repeatable: `round,oval,square,rectangle,cat-eye,aviator,geometric,rimless`; OR within selected shapes. |
| `gender` | Repeatable: `men,women,unisex`; selected men/women also include unisex frames. |
| `featured`, `trending` | Boolean filters for the original home-page collections. |
| `minPrice`, `maxPrice` | Rupees, up to two decimal places; converted exactly into paise. |
| `sort` | `featured,price_asc,price_desc,rating,newest,name`; stable product-ID tie breaking. |
| `page`, `pageSize` | Start at 1; page size 1–100; empty results have `totalPages:0`. |

Unknown catalogue query names are rejected. Public results hide inactive products/variants; active out-of-stock variants remain visible. Product IDs are slugs. Original UI hyphenated sort names are translated by the adapter.

## Checkout contract and transaction

```json
{
  "requestId":"checkout-example-001",
  "items":[{"productId":"harper-round","variantId":"harper-round-tortoise","lensId":"standard","quantity":1}],
  "shippingAddress":{
    "fullName":"Demo Customer","email":"demo@example.com",
    "addressLine1":"123 Example Road","addressLine2":"",
    "city":"Mumbai","state":"Maharashtra","postalCode":"400001","country":"India"
  },
  "paymentToken":"demo_success"
}
```

Choose IDs from the current catalogue. Each product defines valid lens choices and additions. Recovered options are standard 0 paise, blue-light 240,000, photochromic 432,000, prescription 576,000; product metadata is the source of truth. The server rejects unavailable lens IDs and client price/total fields.

Orders accept 1–30 lines, quantity 1–5 per line, and a valid idempotency key. Keys are 8–128 characters from letters/digits/period/underscore/colon/hyphen. Header/body keys must agree when both exist. Identical retries of a committed user/key return the same order; changed payloads return `409`. Failed transactions leave no claimed order key.

Each unit costs current frame price plus that product's lens addition. Default shipping is 76,800 paise below subtotal 1,440,000, otherwise zero. Tax is 800 basis points of subtotal, rounded half up with integer arithmetic. Total = subtotal + shipping + tax. These retained rules are demonstrations, not GST calculations.

Checkout claims the unique user/key before inventory changes. SQLite `BEGIN IMMEDIATE` serializes writers; PostgreSQL locks products first, then variants, each in stable order. Conditional `UPDATE … WHERE stock >= quantity` prevents negative stock; duplicate variant lines share aggregate stock. All item checks, snapshots, stock updates, and mock payment commit together. A decline (`402`) or error rolls them back. Real external captures must use a separate payment/reservation workflow rather than running network calls inside this transaction.

Order fields: `id,requestId,status,paymentStatus,paymentReference,currency,subtotalPaise,shippingPaise,taxPaise,totalPaise,shippingAddress,createdAt,items`. Items contain `productId,variantId,productName,color,lensId,lensName,image,quantity,unitPricePaise,lineTotalPaise`. Only the owner can retrieve addresses/history, including when another user is an admin.

## Authentication and account removal

Passwords are Argon2 hashes. Access JWTs live in browser memory and expire after 15 minutes by default. The rotating refresh JWT is in an HttpOnly `SameSite=Lax` cookie scoped to `/api/auth`. A hashed token/session family is stored for revocation and replay detection; consumed tokens remain until expiry. Auth requests perform bounded stale-counter/expired-session cleanup.

Refresh/logout require an exact allowed Origin, including CLI requests. Login/register and account deactivation allow non-browser requests without Origin but reject a supplied disallowed Origin. Explicit CORS origins allow credentials. Rate counters use the peer address; local Uvicorn disables proxy headers. Deployments must restrict trusted forwarded addresses to their actual proxy network.

User activity/role is read from the database on protected requests. Logout revokes its refresh family; short-lived access tokens can remain valid until expiry. Account deactivation marks the user inactive and revokes all refresh sessions in a transaction, so issued access tokens are rejected too. It retains email/name/order records; it is not erasure. Original browser-only users/orders are not server accounts and are not migrated.

## Face data and recommendations

The recovered browser scan runs MediaPipe locally; try-on draws a 2D overlay. Model/WASM downloads are external, while camera frames remain in the browser. The browser persists a consented derived profile and provides deletion on Privacy.

The API accepts only `faceShape` (`oval,round,square,heart,diamond,oblong`), `faceWidth` (100–190 mm), `undertone` (`warm,cool,neutral`), and optional `limit` (1–32, default 12) and `purchasedProductIds` (up to 100 styling hints). Shape/width/undertone and optional purchase hints rank in-stock frames with reasons, recommended color variant, fit rating, and a transparent weighted breakdown: shape 35, fit 25, color 20, history 15, popularity 5. `score` mirrors `matchScore`. Purchase hints do not establish ownership or affect checkout prices; neither they nor the profile are persisted. The backend has no face-profile table, photo upload, landmark input, or request-body logging. Estimates are approximate and are not optical measurements.

## Administration

Create input requires `id,name,description,shape,gender,pricePaise,image,frameWidthMm,material,variants`. Optional metadata includes `brand,isFeatured,isTrending,lensOptions,images,rating,reviewCount,tags,isActive`. A lens requires `id,name,description,pricePaise`; IDs must be unique within the product. A variant requires `id,color,hex,sku`, with optional `stock,isActive,colorTone,position`.

Product patch accepts editable metadata except `id/variants`; variant patch accepts `stock,color,hex,isActive,colorTone,position`. Stock is absolute, not a delta. Empty/null-valued patches and extra fields are rejected. Product deletion is soft so order references survive. Admin APIs are available through `/api/docs`; the recovered storefront does not gain a replacement admin screen.
