# Radar — original React frontend + FastAPI

This project keeps the recovered Radar frontend: React 19, TanStack Router, Tailwind v4, its page layouts, product images, camera scan, and virtual try-on. FastAPI replaces the demo server and browser-only authentication. The catalogue preserves the recovered 32 products and 96 variants, including INR prices and lens options.

The live Magic Patterns preview could not be accessed for comparison. This delivery preserves the recovered original frontend source; a pixel comparison against the live preview is unverified. See [source provenance](docs/PROVENANCE.md) and [actual verification results](docs/VERIFICATION.md).

## Run on Windows with VS Code

Install Python 3.11+ and Node.js 22.13+. Extract the project, open its folder in VS Code, and choose **Terminal → New Terminal**. Use PowerShell for these commands.

### `backend/` — install and create the local database

```powershell
cd backend
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt -r requirements-dev.txt
python setup_local.py
python -m alembic upgrade head
python -m app.seed
```

Use `py -3 -m venv .venv` instead if another installed Python 3.11+ is your default. If PowerShell blocks activation, skip activation and run `.\.venv\Scripts\python.exe` in place of `python`; changing execution policy is unnecessary.

`setup_local.py` generates `.env` with a random JWT signing secret without overwriting an existing file. Alembic creates/upgrades the schema. Seeding inserts recovered catalogue records without resetting existing stock, edits, or orders.

### `backend/` — start FastAPI

```powershell
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-proxy-headers
```

Keep this terminal running. Open [API documentation](http://127.0.0.1:8000/api/docs) or the [health check](http://127.0.0.1:8000/api/health). The local command ignores forwarded client-address headers so they cannot change rate-limit identity. Use this FastAPI command, rather than the original demo's `run_demo.py`.

### `frontend/` — start the recovered storefront in a second terminal

```powershell
cd frontend
npm ci
npm run dev
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173). Vite forwards `/api` to port 8000. Keep the same browser hostname throughout a session; `localhost` and `127.0.0.1` have separate cookies and local storage.

Register a new account through the original registration page, browse products, choose a color/lens, and check out with fictional delivery information. The payment form is simulated; no real charge or shipment occurs. Account history comes from the server. Old browser-only demo accounts are not converted into real accounts.

The camera requires browser permission and a secure context; local loopback URLs qualify in supported browsers. MediaPipe downloads its model/WASM from external services, so camera analysis needs internet access. Manual entry remains available if those downloads or camera permission fail.

### `backend/` — optional administrator

```powershell
python -m app.cli create-admin
```

Enter a new name, email, and password when prompted. No administrator is seeded. Use `/api/auth/login` in the API documentation, copy its `accessToken` into **Authorize**, then exercise `/api/admin/…`. The original storefront design has been preserved; administration is provided through protected API endpoints rather than a new admin screen.

## Test and build

### `backend/`

```powershell
python -m pytest
python -m ruff check .
python -m alembic check
```

Tests cover catalogue, authentication, roles, order ownership, authoritative prices, rollback, concurrent stock/idempotency, recommendations, admin writes, and migrations. `alembic check` checks model/schema drift. Default tests use temporary databases, not your shop database.

### `frontend/`

```powershell
npm test
npm run build
```

Tests retain the recovered frontend's behavior checks and add API integration checks. The build performs strict TypeScript checking and writes `frontend/dist`. See [VERIFICATION.md](docs/VERIFICATION.md) for what actually ran in the delivery environment; dependency downloads were blocked there, so a successful full runtime/build check is not claimed.

GitHub Actions includes SQLite, PostgreSQL 16, migration, lint, and frontend jobs. Running this workflow in your own repository verifies the configured environments after dependencies can be installed.

## Database and monetary rules

Start with a fresh FastAPI database. No orders, users, or stock from the old `http.server`/SQLite demo database are migrated. The included Alembic revisions do upgrade the schema of this FastAPI project's own earlier version; that is separate from importing the legacy demo database. Back up databases before upgrading.

All authoritative prices and totals are integer INR paise using 64-bit database columns. React's original rupee-based display types are mapped at `src/utils/api.ts`; client prices never determine an order. The recovered Harper Round price remains ₹14,208. Recovered lens additions are standard ₹0, blue-light ₹2,400, photochromic ₹4,320, and prescription ₹5,760; valid lens choices come from each product's server catalogue data.

Retained **demo** rules are ₹768 shipping below ₹14,400 merchandise subtotal, free shipping at/above it, and 8% tax on subtotal rounded half up. These are configurable examples, not a GST-compliant tax service.

For PostgreSQL, create a database and change `backend/.env`:

```dotenv
DATABASE_URL=postgresql+psycopg://radar:your-password@localhost:5432/radar
```

Then apply migrations and seed against it. Changing the URL does not transfer SQLite records. For deployment, use HTTPS, a persistent random signing secret, `ENVIRONMENT=production`, `COOKIE_SECURE=true`, exact HTTPS `CORS_ORIGINS`, and frontend/API hosting under the same site. Enable proxy headers only with `--forwarded-allow-ips` restricted to your actual trusted proxy addresses/network.

## Six implementation milestones

| Milestone | Delivered behavior and purpose |
|---|---|
| 1 — setup + catalogue | SQLAlchemy, Alembic, recovered seed, validated search/filter/sort/pagination provide server catalogue data. |
| 2 — authentication | Argon2 passwords, JWT access tokens, rotating HttpOnly refresh cookies, roles, and account deactivation replace browser-only identity. |
| 3 — orders | Server paise/lens pricing, transactional inventory, idempotency, and owner history make checkout authoritative. |
| 4 — recommendations | Ranked products/reasons use submitted shape, width, and undertone without persisting those inputs on the backend. |
| 5 — administration | Protected product/variant/stock APIs and soft deletion preserve purchase references. |
| 6 — mock payments + frontend | A provider interface and original-UI adapters connect the recovered storefront to FastAPI. |

## Explain it in a viva

React retains the original pages and components. `src/utils/api.ts` adapts their types to canonical FastAPI responses; `transport.ts` handles tokens, cookies, retries, and structured errors. Pydantic validates requests, auth dependencies check the database user/role, and SQLAlchemy performs parameterized queries.

Checkout looks up frame and lens prices, claims the user's idempotency key, checks/updates stock in one transaction, snapshots order details, and commits once. A retry returns the same order; a failed transaction restores inventory.

MediaPipe processes camera frames in the browser. With consent, the derived face profile is saved in browser storage and can be cleared on Privacy. Only shape, width, and undertone are sent for server recommendations; the backend stores no face profile, landmarks, photo, or video. Account removal deactivates the server account and revokes refresh sessions while retaining order records.

See [architecture/API contracts](docs/ARCHITECTURE.md), [frontend integration](docs/FRONTEND_INTEGRATION.md), [every file explained](docs/FILE_GUIDE.md), and [limitations](docs/LIMITATIONS.md).

For a short, rehearsable walkthrough and the expected mock-checkout result, see [SHOWCASE_GUIDE.md](docs/SHOWCASE_GUIDE.md).
