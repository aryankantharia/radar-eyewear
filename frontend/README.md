# Radar frontend — recovered original UI

The original React 19/TanStack Router/Tailwind v4 pages, layout, CSS, product images, scan, and try-on were recovered and retained. API, authentication, and checkout wiring connect them to FastAPI. The inaccessible live Magic Patterns preview was not used for a pixel comparison.

## Run in Windows PowerShell

Start FastAPI using the root README, then open a second VS Code terminal from the project folder:

```powershell
cd frontend
npm ci
npm run dev
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173). Vite proxies `/api` to `http://127.0.0.1:8000`. Use one hostname consistently. Do not open `index.html` directly from disk and do not run the old Python demo launcher.

```powershell
npm test
npm run typecheck
npm run build
```

The build includes strict TypeScript checking. Runtime/build verification depends on installing dependencies; see `../docs/VERIFICATION.md` for actual delivery checks and download restrictions.

## What changed

- `src/utils/transport.ts` handles the canonical FastAPI contract, in-memory access JWT, HttpOnly refresh-cookie requests, coordinated refresh, one retry, and `{code,message,details}` errors.
- `src/utils/api.ts` maps canonical product/order/recommendation DTOs into original UI types. Rupee display values come from authoritative integer-paise fields. The preserved components do not need a redesign.
- `AuthContext` uses server registration, login, current user, and order history. Old local demo credentials do not authenticate against FastAPI.
- Checkout requires login, sends IDs/quantity/address/mock payment choice, and preserves a submission key for retries. The server computes frame/lens prices, shipping, tax, and stock changes.
- Account removal deactivates the real account and revokes refresh sessions; it retains orders rather than pretending to erase server records.

## Privacy and camera behavior

The recovered scan and 2D virtual try-on operate on browser camera frames. MediaPipe model/WASM downloads need internet access; localhost/loopback or HTTPS and camera permission are required. Manual entry handles unavailable camera/model paths.

With explicit consent, derived measurements/profile values are retained locally in browser storage. Privacy can clear that profile. The recommendation request sends shape, face width, and undertone; it does not send photos, video, or landmarks, and the backend does not persist these face inputs. Scan dimensions and undertone are estimates affected by lighting, pose, and a fixed 63 mm interpupillary reference; they are not verified optical measurements.

Cart data is browser-local. Authentication uses real server accounts and orders; the browser does not hold authoritative prices, password hashes, or purchase records. Check the integration guide for storage and idempotency details.

## Original frontend integration boundary

The adapter keeps the original function names such as `fetchProducts`, `fetchProductById`, `fetchFeatured`, `fetchTrending`, `fetchRecommendations`, and `createOrder`. The underlying API now uses the explicit canonical contract in `../docs/ARCHITECTURE.md`.

Catalogue filters translate original names/sort options to server query parameters; product variants and lens options map to the existing UI fields. Orders map paise snapshots and the server shipping address into the original order display shape. Components should consume adapter results rather than calling `fetch` directly or calculating server totals.

The original admin screen was not part of this recovered frontend. Use the backend CLI to create an admin and `/api/docs` for protected administration. There is no new demo admin interface replacing the storefront.

`npm run preview` previews a completed build only. Production hosting needs a static host and same-site `/api` reverse proxy with HTTPS; Vite's development proxy is not included in `dist/`.
