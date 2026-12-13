# Preserved frontend, new server integration

This delivery restores the recovered original React 19/TanStack Router/Tailwind v4 frontend and product assets. Its original layout, pages, scan/try-on components, and styles remain. API/auth/checkout/account wiring changes connect it to FastAPI. Source restoration is verified separately from runtime/visual checks; see `PROVENANCE.md` and `VERIFICATION.md`.

## Integration boundary

`src/utils/transport.ts` represents the canonical server DTOs and manages fetch, errors, in-memory bearer access tokens, HttpOnly refresh-cookie requests, coordinated refresh, and one authenticated retry. `src/utils/api.ts` adapts those results into the recovered frontend's existing types/functions. This keeps display components tied to their original shapes rather than redesigning them around backend storage.

| Original UI contract | Canonical API | Adapter behavior |
|---|---|---|
| Catalogue `{items,total,page,pageSize}` | `{products,total,page,pageSize,totalPages}` | Maps products and preserves pagination values. |
| Product `price` in rupees | `pricePaise` integer + display `price` | Derives rupee values from authoritative paise. |
| Variant `colorName,colorHex,colorTone` | `color,hex,colorTone` plus stock/IDs | Renames fields and retains returned swatch order. |
| Lens `priceModifier` in rupees | Product `lensOptions[].pricePaise` | Maps server lens metadata/additions for existing selection controls. |
| Featured/trending home collections | `featured=true` / `trending=true` | Fetches original curated flags rather than substituting a rating sort. |
| Sort `price-asc,price-desc` | `price_asc,price_desc` | Translates allowlisted names. |
| Multi-shape/gender selections | Repeated `shape`/`gender` query parameters | Retains OR selections and unisex inclusion behavior. |
| Nested face profile | `{faceShape,faceWidth,undertone,limit?,purchasedProductIds?}` | Sends permitted derived values and optional bounded purchase hints for the original history score. |
| UI order/address types | `{order}` with paise snapshots and `shippingAddress` | Maps line/image/lens names, rupee totals, and address field names. |
| Old `{error}` response | `{code,message,details}` | Exposes a readable message while retaining structured error information. |

## Authentication and history

`AuthContext` registers/logs in against FastAPI and restores a session through refresh. It supplies server identity and server order history to the existing pages. Old browser-only demo users/password hashes/orders do not become real accounts. Register again in the connected app.

Access JWTs are held in memory rather than localStorage. `credentials:'include'` sends the HttpOnly refresh cookie. Cookies are rotated on refresh; concurrent requests within a tab share a refresh operation and failed protected calls retry once. Logout/login coordination avoids an old request restoring a changed session. Multi-tab rotation coordination remains future work.

`DELETE /api/auth/me` deactivates the server account, revokes all refresh sessions, and prevents further bearer access. Names/emails/orders are retained. The Account/Privacy copy describes deactivation rather than claiming server erasure. Clearing a local face profile is independent of server account records.

## Checkout

Checkout requires a real signed-in user. Address mapping converts UI `line1/line2` to `addressLine1/addressLine2`; the supported country is India. It sends only product/variant/lens IDs, quantity, address, mock payment choice, and an idempotency key. The server rejects client prices, totals, tax, or owner fields.

One key belongs to one unchanged submission. Preserve it after an uncertain timeout/network retry; reuse the exact payload. Changing cart/address/payment data creates a new attempt. A committed replay returns the original order. A failure rolls back stock/order records. Confirmed UI totals use server snapshots, including image and lens name; browser cart totals are estimates.

The recovered common lens additions are ₹0 standard, ₹2,400 blue-light, ₹4,320 photochromic, and ₹5,760 prescription. Read actual options from the current product; the backend prices that product's allowed option rather than trusting browser constants.

## Camera/profile behavior

The recovered MediaPipe scan and 2D try-on remain in the browser. External model/WASM downloads require network access. Derived measurements/profile values are saved locally after explicit consent, can be reviewed/edited, and can be cleared through Privacy. No raw frame, image, or landmarks enter the backend recommendation API; submitted shape/width/undertone are not persisted there.

The scan uses an assumed 63 mm interpupillary scale and heuristic shape/color rules. It is an estimate, not verified fit or optical sizing. Manual entry remains available when the camera/model fails.

## Local proxy and deployment

Vite forwards `/api` from port 5173 to `http://127.0.0.1:8000`. Keep relative `/api` URLs and use one browser hostname. The original router continues to own storefront navigation. Backend Swagger remains at `/api/docs`; admin APIs are accessible there after CLI provisioning. A replacement admin screen is not added to the recovered design.

Production needs static hosting and a same-site `/api` reverse proxy with HTTPS/secure cookies. Vite's development proxy is not part of `dist/`. Direct consumers of the old demo API need the same envelope/field/auth adaptations described above; endpoint-path preservation does not mean the old JSON contract is unchanged.

## Manual smoke check after dependency installation

1. Browse home featured/trending, filter/sort/paginate Shop, and open a product; confirm original imagery and default color order.
2. Register/login, reload to restore, and log out; browser-only demo accounts should not grant access.
3. Complete scan consent/manual entry, request recommendations, try a frame, and clear the local profile on Privacy.
4. Place a mock-success order; check authoritative total/history and reduced stock. Mock decline must leave stock/history unchanged.
5. Retry an unchanged request/key and confirm one order; changing its committed payload must return a conflict.
6. Deactivate a test account and confirm access is blocked while its order records remain in the database.
