# Verification of the restored project

Checked on 16 October 2026 in the delivery workspace using Python 3.12.14 and Node 24.19.0.

| Check | Result |
|---|---|
| Frontend unit, transport and adapter tests | **33 passed**: 15 original utility/API tests, nine transport/session tests and nine compatibility-adapter tests. Fetch calls are mocked. |
| Original catalogue/asset integrity | **Four standard-library tests passed**, including original metadata/prices/lenses/order, unique 32 products and 96 variants, and local product photographs. |
| Python source compilation | All application, migration and test Python files compile. |
| Original frontend preservation | 61 of the 70 original src/public files are byte-identical; nine have functional changes; none are missing. Original CSS, Tailwind theme, public assets and main shopping/scan/try-on layouts remain unchanged. |
| Dependency lock metadata | Package dependencies match the restored lockfile. |

## Limits

Package downloads were blocked by HTTP 403 from PyPI/npm. FastAPI/SQLAlchemy/Alembic/pytest/Ruff and React/TypeScript/Vite dependencies were unavailable for execution. Consequently the backend pytest suite, database migration execution, PostgreSQL integration, Ruff, strict TypeScript build and React render tests have **not passed here**. Browser binaries are also unavailable: a Chromium launch attempt failed. Camera, Windows launch and browser end-to-end behavior remain unverified.

The live Magic Patterns preview was inaccessible. Preservation was verified against the recovered original archive, not a live visual comparison. No stale compiled frontend is bundled as though it were the updated integration; build the restored source after installing dependencies.

## Reproduce the required checks

Follow the root README for installation, configuration, migration and seeding.

### Backend directory

```powershell
python -m pytest
python -m ruff check .
python -m alembic check
```

### Frontend directory

```powershell
npm ci
npm test
npm run build
```

The normal frontend test command uses tsx. The delivery workspace ran the three pure TypeScript suites using Node's native TypeScript transform plus a temporary extension resolver for the original extensionless imports. The React render suite could not run without React dependencies.

The GitHub Actions workflow configures Python 3.11/3.12 SQLite, PostgreSQL 16 and frontend jobs, but has not run during this delivery. For local PostgreSQL tests, `TEST_DATABASE_URL` must point to a disposable database named `radar_test` or beginning with that prefix. Tests drop and recreate its application tables. Never use a database containing useful records.

## Manual rehearsal

1. Start FastAPI on port 8000 and Vite on 5173. Confirm the original hero photograph, navigation, shape cards, featured products and trending products.
2. Register a real account. Sign in/out and reload to check refresh. Previous browser-only demo credentials are not server accounts.
3. Choose Harper Round, tortoise, standard lenses, quantity one, and fictional India delivery details. Default subtotal is ₹14,208, shipping ₹768, tax ₹1,136.64 and total ₹16,112.64.
4. Test a mock decline and an unchanged retry. A decline should leave no stock/order changes; a successful retry should return the same order without another decrement.
5. Check account order history and ownership. Deactivation disables sign-in and refresh while retaining account/order records.
6. Test manual recommendations, then camera/try-on if external MediaPipe model downloads and camera permissions work. Images remain in the browser; the backend does not persist face profiles. Derived profiles may be stored in the browser with the original explicit consent.
7. Check keyboard interaction and mobile layouts. Create an admin via CLI and exercise protected administration through `/api/docs`.

Use a fresh database for the restored catalogue. Alembic can upgrade the earlier FastAPI schema, but it does not import the former stdlib backend database or replace previously seeded catalogue records. Keep any older database backed up.

## Current workspace check (9 November 2026)

The source archive was rechecked in a clean workspace. All Python application, migration, and test files compile, and the standard-library catalogue integrity suite passes (4 tests). The full backend and frontend suites could not start because this workspace has no installed dependencies: `pytest` is missing, and the frontend cannot resolve `tsx`. No dependency installation was completed, so a successful full application build or end-to-end run is not claimed. Install the locked dependencies using the root README and rerun every command in the verification section before presenting this as a fully verified runtime.
