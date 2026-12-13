# File guide for a viva

Every delivered source/configuration file is listed with its purpose. Dependencies, caches, local secrets, databases and compiled output are excluded.

## Root and documentation

| File | What it does and why |
|---|---|
| `.github/workflows/ci.yml` | Runs SQLite/Python-version, PostgreSQL16, migration, lint, and frontend checks on GitHub so supported environments are tested automatically. |
| `.gitignore` | Excludes virtual environments, secrets, local databases, dependencies, and generated outputs from source control. |
| `README.md` | Gives Windows/VS Code setup, run, test, and configuration steps so another person can reproduce the demo. |
| `docs/ARCHITECTURE.md` | Explains layers, the ERD, endpoints, input/output shapes, transactions, and auth so the implementation can be defended in a viva. |
| `docs/BUILD_CONTRACT.md` | Records shared implementation choices and the compatibility boundary; it keeps backend/frontend expectations explicit. |
| `docs/FILE_GUIDE.md` | Describes every delivered source/configuration file and its purpose. |
| `docs/FRONTEND_INTEGRATION.md` | Explains the restored UI adapter, real sessions, authoritative orders and original catalogue metadata. |
| `docs/LIMITATIONS.md` | Separates implemented behavior from real commerce/deployment work still required. |
| `docs/PROVENANCE.md` | Records the recovered source and unchanged-file hashes so preservation of the original design can be checked. |
| `docs/VERIFICATION.md` | Records actual delivery-environment checks and blocked verification so unrun suites/builds are not mistaken for passes. |

## Backend

| File | What it does and why |
|---|---|
| `backend/.env.example` | Lists safe sample configuration without an embedded signing secret; developers copy or generate local values. |
| `backend/alembic/env.py` | Connects Alembic to settings and SQLAlchemy metadata so migrations and model-drift checks target the correct database. |
| `backend/alembic/script.py.mako` | Templates future migration files so subsequent schema changes follow Alembic's revision format. |
| `backend/alembic/versions/0001_initial.py` | Creates the initial tables, indexes, constraints, and relationships as a versioned schema change. |
| `backend/alembic/versions/0002_original_catalogue.py` | Adds original catalogue metadata, display ordering, colour/lens options and purchase-time image/lens snapshots. |
| `backend/alembic.ini` | Configures the migration runner; the actual database URL comes from application settings. |
| `backend/app/__init__.py` | Marks `app` as a Python package so imports and `python -m app.…` commands resolve reliably. |
| `backend/app/auth.py` | Hashes/checks passwords, signs/verifies JWTs, validates Origin, and enforces current database user/role checks. |
| `backend/app/cli.py` | Creates an administrator from prompted credentials; there is no default administrator password or public role-selection endpoint. |
| `backend/app/config.py` | Validates environment settings, explicit CORS origins, secret requirements, and production cookie/HTTPS requirements. |
| `backend/app/database.py` | Builds SQLAlchemy engines/session factories and yields request sessions; SQLite options keep local foreign keys and transactions reliable. |
| `backend/app/errors.py` | Converts expected, validation, and unexpected errors into `{code,message,details}` without exposing sensitive request values. |
| `backend/app/main.py` | Creates FastAPI, middleware, routes, error handlers, database state, and health checks; it is the server entry point. |
| `backend/app/models.py` | Defines tables, relationships, indexes, constraints, and UTC timestamps so database rules reinforce application validation. |
| `backend/app/payments.py` | Defines the payment-provider boundary and mock success/decline behavior so a real provider can be added through a deliberate integration. |
| `backend/app/rate_limit.py` | Atomically updates shared auth counters and bounds stale-bucket/expired-token cleanup; workers cannot each grant a separate allowance. |
| `backend/app/routes/__init__.py` | Marks endpoint modules as a package; route files remain small and organized by capability. |
| `backend/app/routes/admin.py` | Restricts product, variant, inventory, and soft-delete operations to the admin dependency. |
| `backend/app/routes/auth.py` | Implements registration, login, rotating refresh cookies, logout, and current-user responses. |
| `backend/app/routes/catalogue.py` | Exposes public catalogue/detail endpoints and validates query parameters before querying. |
| `backend/app/routes/orders.py` | Requires a customer identity, resolves idempotency keys, and exposes owner-only checkout/history/detail endpoints. |
| `backend/app/routes/recommendations.py` | Scores in-stock active products against validated shape/width/undertone and returns reasons without saving the profile. |
| `backend/app/schemas.py` | Supplies a shared Pydantic base with camelCase wire aliases and rejected extra fields; Python keeps snake_case internally. |
| `backend/app/seed.py` | Imports sample records without overwriting existing stock/product edits; migrations remain responsible for schema creation. |
| `backend/app/services/__init__.py` | Marks business/query services as a package so HTTP code can delegate reusable work cleanly. |
| `backend/app/services/catalogue.py` | Defines catalogue response models and parameterized search/filter/sort/paging queries with exact rupee-to-paise conversion. |
| `backend/app/services/orders.py` | Validates order/address schemas and performs authoritative pricing, idempotency, locking, conditional inventory writes, snapshots, and rollback in one transaction. |
| `backend/pyproject.toml` | Configures pytest and Ruff consistently for local runs and CI. |
| `backend/requirements-dev.txt` | Adds pytest, HTTP test tooling, and Ruff so testing/linting dependencies stay separate from runtime ones. |
| `backend/requirements.txt` | Declares FastAPI, SQLAlchemy, auth, validation, PostgreSQL, and server dependencies needed at runtime. |
| `backend/seed_data/products.json` | Preserves the original 32 products, 96 variants, photos, INR prices, featured flags and per-product lenses. |
| `backend/setup_local.py` | Creates `.env` with a random JWT secret and preserves existing configuration; this avoids shipping a shared secret. |
| `backend/tests/conftest.py` | Creates isolated test tables, sample catalogue/users, and client/auth fixtures; an explicit PostgreSQL test URL must target a throwaway database. |
| `backend/tests/test_admin.py` | Verifies role restrictions, product/variant lifecycle, conflict responses, soft deletion, and strict stock/paise inputs. |
| `backend/tests/test_auth.py` | Exercises password handling, token claims, cookies, rotation/replay, role checks, Origin protection, and concurrent rate/refresh behavior. |
| `backend/tests/test_catalogue.py` | Checks response contracts, pagination, literal/parameterized search, money filters, inactive visibility, and insert-only seeding. |
| `backend/tests/test_core.py` | Checks health/errors, CORS, safe validation messages, production settings, 64-bit money columns, and Alembic upgrade/drift/downgrade behavior. |
| `backend/tests/test_orders.py` | Verifies server prices, integer rounding, rollback, stock races, duplicate requests, ownership, and payload/idempotency validation. |
| `backend/tests/test_recommendations.py` | Checks deterministic ranking/reasons, availability filtering, and input rejection so recommendations do not alter inventory or accept extra face data. |
| `backend/tests/test_seed_integrity.py` | Uses only the Python standard library to check sample counts, IDs, SKUs, paise, dimensions, and stock even before dependency installation. |

## Restored original frontend

| File | What it does and why |
|---|---|
| `frontend/README.md` | Explains the replacement React demonstration, API-client reuse, browser storage behavior, and frontend verification limits. |
| `frontend/index.html` | Hosts the React root and loads the TypeScript entry module; Vite transforms it for production. |
| `frontend/package-lock.json` | Pins the installed npm dependency tree so `npm ci` reproduces the same package versions. |
| `frontend/package.json` | Defines React/Vite/TypeScript dependencies and development, build, preview, and test commands. |
| `frontend/postcss.config.js` | Runs the original Tailwind v4 PostCSS integration during the build. |
| `frontend/public/0b1c59e6-48fd-452a-9ab0-e85653b085f8.jpg` | Preserves an original bundled logo or product/hero photograph so the recovered visual assets remain unchanged. |
| `frontend/public/2b0555e1-4612-432c-aa76-af4b48cda99b.jpg` | Preserves an original bundled logo or product/hero photograph so the recovered visual assets remain unchanged. |
| `frontend/public/2f1877e9-2547-4ff8-927a-ecbe05b1a35e.jpg` | Preserves an original bundled logo or product/hero photograph so the recovered visual assets remain unchanged. |
| `frontend/public/35c0cb9f-9f01-454c-9ef0-9f7a2be24722.jpg` | Preserves an original bundled logo or product/hero photograph so the recovered visual assets remain unchanged. |
| `frontend/public/b9bbd470-2dd1-4a0f-ba68-e328aa4febd2.jpg` | Preserves an original bundled logo or product/hero photograph so the recovered visual assets remain unchanged. |
| `frontend/public/c5573824-1372-496a-a133-bfbfbbe86b79.jpg` | Preserves an original bundled logo or product/hero photograph so the recovered visual assets remain unchanged. |
| `frontend/public/ccd776e5-fdeb-4747-ad3d-5c9fc5bce09b.jpg` | Preserves an original bundled logo or product/hero photograph so the recovered visual assets remain unchanged. |
| `frontend/public/e31d933a-0eb8-41d9-b621-58ba92640383.jpg` | Preserves an original bundled logo or product/hero photograph so the recovered visual assets remain unchanged. |
| `frontend/public/fa9c1453-844b-477d-a033-28763620b9aa.jpg` | Preserves an original bundled logo or product/hero photograph so the recovered visual assets remain unchanged. |
| `frontend/public/radar.svg` | Preserves an original bundled logo or product/hero photograph so the recovered visual assets remain unchanged. |
| `frontend/src/App.tsx` | Preserves the original TanStack Router routes and shared application providers. |
| `frontend/src/components/ErrorBoundary.tsx` | Preserves the original error boundary component, its Tailwind layout and interaction responsibilities. |
| `frontend/src/components/checkout/AddressForm.tsx` | Preserves the original address form component, its Tailwind layout and interaction responsibilities. |
| `frontend/src/components/checkout/OrderConfirmation.tsx` | Preserves the original order confirmation component, its Tailwind layout and interaction responsibilities. |
| `frontend/src/components/checkout/OrderSummary.tsx` | Preserves the original order summary component, its Tailwind layout and interaction responsibilities. |
| `frontend/src/components/checkout/PaymentForm.tsx` | Preserves the original payment form component, its Tailwind layout and interaction responsibilities. |
| `frontend/src/components/layout/Footer.tsx` | Preserves the original footer component, its Tailwind layout and interaction responsibilities. |
| `frontend/src/components/layout/Header.tsx` | Preserves the original header component, its Tailwind layout and interaction responsibilities. |
| `frontend/src/components/layout/Layout.tsx` | Preserves the original layout component, its Tailwind layout and interaction responsibilities. |
| `frontend/src/components/product/FilterSidebar.tsx` | Preserves the original filter sidebar component, its Tailwind layout and interaction responsibilities. |
| `frontend/src/components/product/FitBadge.tsx` | Preserves the original fit badge component, its Tailwind layout and interaction responsibilities. |
| `frontend/src/components/product/MatchScoreBadge.tsx` | Preserves the original match score badge component, its Tailwind layout and interaction responsibilities. |
| `frontend/src/components/product/ProductCard.tsx` | Preserves the original product card component, its Tailwind layout and interaction responsibilities. |
| `frontend/src/components/scan/ScanCapture.tsx` | Preserves the original scan capture component, its Tailwind layout and interaction responsibilities. |
| `frontend/src/components/scan/ScanConsent.tsx` | Preserves the original scan consent component, its Tailwind layout and interaction responsibilities. |
| `frontend/src/components/scan/ScanGuidance.tsx` | Preserves the original scan guidance component, its Tailwind layout and interaction responsibilities. |
| `frontend/src/components/scan/ScanManualEntry.tsx` | Preserves the original scan manual entry component, its Tailwind layout and interaction responsibilities. |
| `frontend/src/components/scan/ScanProfileReview.tsx` | Preserves the original scan profile review component, its Tailwind layout and interaction responsibilities. |
| `frontend/src/components/scan/ScanStepper.tsx` | Preserves the original scan stepper component, its Tailwind layout and interaction responsibilities. |
| `frontend/src/components/tryon/TryOnModal.tsx` | Preserves the original try on modal component, its Tailwind layout and interaction responsibilities. |
| `frontend/src/contexts/AuthContext.tsx` | Replaces fake accounts with real server sessions and order history while retaining the original context interface. |
| `frontend/src/contexts/CartContext.tsx` | Preserves original cart state and context access; face profiles remain browser-only with explicit consent. |
| `frontend/src/contexts/FaceProfileContext.tsx` | Preserves original faceprofile state and context access; face profiles remain browser-only with explicit consent. |
| `frontend/src/data/monkScale.ts` | Preserves the original skin-tone reference swatches used in profile review. |
| `frontend/src/data/products.ts` | Preserves the reference catalogue used by utility tests; live catalogue screens fetch the API. |
| `frontend/src/hooks/useCamera.ts` | Preserves the original use camera lifecycle and cleanup behavior for camera, model or dialog interaction. |
| `frontend/src/hooks/useFaceLandmarker.ts` | Preserves the original use face landmarker lifecycle and cleanup behavior for camera, model or dialog interaction. |
| `frontend/src/hooks/useModalFocus.ts` | Preserves the original use modal focus lifecycle and cleanup behavior for camera, model or dialog interaction. |
| `frontend/src/index.css` | Preserves the original theme, typography, component styles and animations. |
| `frontend/src/index.tsx` | Mounts the original React application and imports its unchanged Tailwind stylesheet. |
| `frontend/src/navigation.tsx` | Preserves the original navigation wrappers used by page links and programmatic routing. |
| `frontend/src/pages/Account.tsx` | Preserves the original profile/order presentation with server history and account deactivation. |
| `frontend/src/pages/Cart.tsx` | Preserves the original cart lines, quantities and checkout entry. |
| `frontend/src/pages/Checkout.tsx` | Preserves the original checkout layout with real login and idempotent order submission. |
| `frontend/src/pages/Home.tsx` | Preserves the original hero, shape tiles, featured/trending sections and scan calls to action. |
| `frontend/src/pages/Login.tsx` | Preserves the original sign-in layout with server authentication. |
| `frontend/src/pages/NotFound.tsx` | Preserves the original unknown-route page and shop navigation. |
| `frontend/src/pages/Privacy.tsx` | Preserves the original privacy-page styling with truthful server/browser data explanations. |
| `frontend/src/pages/ProductDetail.tsx` | Preserves the original product photos, variant/lens choices and try-on entry. |
| `frontend/src/pages/Recommendations.tsx` | Preserves the original score, fit, color and explanation cards. |
| `frontend/src/pages/Register.tsx` | Preserves the original registration layout with server validation. |
| `frontend/src/pages/Scan.tsx` | Preserves the original consent, camera/manual input and profile review. |
| `frontend/src/pages/Shop.tsx` | Preserves the original catalogue filters, sorting, pagination and product grid. |
| `frontend/src/types/cart.ts` | Defines original cart types shared across pages, components and API adapters. |
| `frontend/src/types/faceProfile.ts` | Defines original faceProfile types shared across pages, components and API adapters. |
| `frontend/src/types/product.ts` | Defines original product types shared across pages, components and API adapters. |
| `frontend/src/types/user.ts` | Defines real server users and order/address views without storing browser password records. |
| `frontend/src/utils/api.ts` | Maps canonical FastAPI data into the original page types so the recovered components keep their layout and expectations. |
| `frontend/src/utils/checkout.ts` | Preserves demo estimate/test-card validation; server prices remain authoritative. |
| `frontend/src/utils/colorHarmony.ts` | Preserves undertone/color matching utilities used by fit helpers and tests. |
| `frontend/src/utils/currency.ts` | Formats INR values consistently across original product and order views. |
| `frontend/src/utils/demoAuth.ts` | Retains legacy validation helpers for original utility tests; real authentication uses FastAPI exclusively. |
| `frontend/src/utils/faceAnalysis.ts` | Preserves browser landmark/color analysis used by camera scanning. |
| `frontend/src/utils/faceShapeCompatibility.ts` | Preserves original styling guidance for face shapes. |
| `frontend/src/utils/profile.ts` | Validates consented derived profile fields before they enter browser state. |
| `frontend/src/utils/recommendationEngine.ts` | Preserves reference rule/fit utilities and DTO types; live ranking comes from the API. |
| `frontend/src/utils/searchParams.ts` | Preserves repeated catalogue filters and literal search text in URLs. |
| `frontend/src/utils/storage.ts` | Validates browser storage and quantity values while tolerating unavailable storage. |
| `frontend/src/utils/transport.ts` | Coordinates JWT access tokens, refresh cookies, structured errors, safe retries and account deactivation. |
| `frontend/src/utils/tryOnRenderer.ts` | Preserves the browser canvas frame overlay used by virtual try-on. |
| `frontend/src/vite-env.d.ts` | Provides Vite asset and environment declarations for TypeScript. |
| `frontend/tailwind.config.js` | Preserves original colors, display fonts, shadows and theme tokens. |
| `frontend/tests/adapter.test.ts` | Verifies original product, recommendation, order and address mappings against the FastAPI contract. |
| `frontend/tests/api.test.ts` | Checks token refresh, safe retries, logout races and deactivation through mocked HTTP responses. |
| `frontend/tests/render.test.tsx` | Checks original React screens and routing through server rendering; installed React dependencies are required. |
| `frontend/tests/unit.test.ts` | Retains original fit, consent, cart, payment and utility checks and tests updated API requests. |
| `frontend/tsconfig.json` | Enables strict TypeScript checking so API/UI type mismatches are caught during builds. |
| `frontend/tsconfig.node.json` | Checks the Vite configuration separately from browser application code. |
| `frontend/vite.config.ts` | Configures React, port 5173, and `/api` forwarding to port 8000 so local requests share one browser origin. |
