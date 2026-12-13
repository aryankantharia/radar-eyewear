# Radar delivery contract

The recovered original React 19/TanStack Router/Tailwind v4 source, layout, styles, product assets, camera scan, try-on, and 32-product/96-variant catalogue form this delivery's frontend. Changes connect API/auth/checkout/account behavior to FastAPI. The inaccessible live Magic Patterns preview has not been visually compared. `PROVENANCE.md` records the recovered source and source comparison.

## Compatibility boundary

Endpoint paths such as `/api/products`, `/api/recommendations`, and `/api/orders` remain. The new backend's canonical envelopes, field names, validation errors, auth requirements, and per-user order ownership differ from the original demo server. The adapter in `frontend/src/utils/api.ts` maps them into original UI types. `transport.ts` owns network/session behavior. `FRONTEND_INTEGRATION.md` lists the changes; direct callers of the old demo contract must update too.

- Catalogue: `{products,total,page,pageSize,totalPages}` and `{product}`; repeated shape/gender queries plus featured/trending filters.
- Auth: register/login/refresh return `{user,accessToken,tokenType,expiresIn}`; `GET /api/auth/me` returns `{user}`. JWT access is held in memory; rotating refresh uses an HttpOnly cookie.
- Orders: login required, current server product/lens prices, integer paise totals, owner history, and user-scoped idempotency. Creation returns `{order}` with `201`; identical committed retry returns `200`.
- Recommendations: flat `{faceShape,faceWidth,undertone,limit?,purchasedProductIds?}` input and `{recommendations:[{product,score,matchScore,fitRating,reasons,recommendedVariantId,breakdown}]}` output. Adapter converts original nested profiles; the backend does not save them.
- Errors: `{code,message,details}`, not the old `{error}` string.
- Account removal: `DELETE /api/auth/me` deactivates the real user and revokes all refresh sessions; records/orders remain. It is not a browser-only deletion or server purge.

## Monetary and data rules

Currency is INR. All authoritative columns/calculations use integer paise. React rupee values are display adapters only. Recovered frame/lens prices are preserved: Harper Round ₹14,208; common lens additions standard ₹0, blue-light ₹2,400, photochromic ₹4,320, prescription ₹5,760. Each product's server `lensOptions` controls accepted IDs/additions. Client amounts are rejected.

Retained demo shipping is ₹768 below ₹14,400 subtotal and free at/above it; sample tax is 8% of subtotal rounded half up. Mock payment choices are `demo_success`/`demo_decline`; no real payment or delivery occurs.

Start a fresh FastAPI database. No legacy demo orders/users/stock or browser-only accounts are imported. Alembic revisions `0001_initial` and `0002_original_catalogue` version this FastAPI schema; the latter adds recovered metadata, catalogue/swatch order, and image/lens snapshots. Insert-only seeding preserves existing FastAPI records rather than replacing inventory.

## Security and privacy

Pydantic rejects unexpected body fields; SQLAlchemy uses parameterized queries. Auth routes use shared database limits and exact-origin cookie protections. Current activity/role comes from the database. Production needs explicit HTTPS origins and secure cookies; local Uvicorn disables proxy headers.

The recovered face profile persists in browser storage only with consent. Raw camera frames, photos, and landmarks are not sent to FastAPI. Shape, width, and undertone are transmitted for recommendation scoring but are not stored or request-body logged by the backend. Privacy clears the local profile; account/order retention is a separate operation.

## Runtime and verification

Backend imports begin at `app` from `backend/`; Vite runs on 5173 and proxies `/api` to 8000. Tables are managed by migrations, not created at server startup. `setup_local.py` creates a random local signing secret without overwriting configuration. No administrator is seeded; provision one using `python -m app.cli create-admin`.

Read `VERIFICATION.md` for actual check results. Dependency download restrictions and unavailable browser executables prevent claiming a fully tested live build or pixel match. CI is provided to run SQLite/PostgreSQL/migration/frontend checks in an environment that can install dependencies.
