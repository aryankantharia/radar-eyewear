# Radar showcase walkthrough

## Before the showcase

1. Start the backend and frontend using the root README. Confirm `http://127.0.0.1:8000/api/health` returns `{"status":"ok","currency":"INR"}` and the storefront opens at `http://127.0.0.1:5173`.
2. Create one demo customer account in advance and keep its credentials available. Do not use personal payment or delivery information; checkout is simulated.
3. Confirm the database has been migrated and seeded. The recovered catalogue contains 32 frames and 96 variants.
4. If demonstrating camera scan or try-on, use a supported browser, allow camera access, and make sure the browser can download the MediaPipe model. Rehearse manual profile entry as the fallback.

## Five-minute demo

1. **Storefront:** Show the home page, product catalogue, search/filter/sort controls, and a product detail page. Change the frame color and lens option; explain that the server catalogue is authoritative.
2. **Account:** Sign in to the pre-created demo account. Show that account and order data come from FastAPI.
3. **Face profile:** Open Scan, review the camera/privacy consent, and either complete the scan or enter the profile manually. Explain that image frames and landmarks stay in the browser. Only face shape, estimated width, and undertone are sent when requesting recommendations.
4. **Recommendations:** Show the ranked frames and their fit/style explanations. State clearly that the score is an estimate, not a fit guarantee.
5. **Try-on:** Open the approximate 2D overlay. Explain that it uses face landmarks and a product photo; it is not a 3D model or a measurement tool.
6. **Mock checkout:** Add a frame, choose a lens, and enter fictional India delivery details. Use `demo_success` for the successful path. The UI's payment choices are simulated and do not charge a card or ship a product.
7. **Order history:** Show the confirmed order in the account page. If time permits, explain that the backend computes prices and inventory changes transactionally and an idempotency key makes retries safe.

## A concrete pricing example

For Harper Round at ₹14,208, standard lenses, quantity one, and shipping below the free-shipping threshold:

| Item | Amount |
|---|---:|
| Frame and standard lenses | ₹14,208.00 |
| Demo shipping | ₹768.00 |
| Demo tax (8%, rounded half up) | ₹1,136.64 |
| **Mock order total** | **₹16,112.64** |

These are retained demonstration rules, not a production tax or shipping calculation. The checkout never processes real payment.

## Likely questions

- **Where is the image processed?** In the browser via MediaPipe. Photos/video/landmarks are not sent to the API.
- **What does the recommender use?** Rule-based compatibility from the submitted face shape, estimated width, undertone, and catalogue attributes. It is not a trained model and has no measured accuracy claim.
- **What if camera access fails?** Enter the profile manually. The scan and recommendation flow still works.
- **Does try-on prove that the glasses fit?** No. It's a 2D visual preview; camera scale and angle are approximate.
- **Is checkout real?** No. `demo_success` and `demo_decline` simulate outcomes. No payment provider or shipping integration is configured.
- **What is the backend stack?** FastAPI validates requests, SQLAlchemy handles database work, Alembic manages schema versions, and the server calculates prices and stock updates.

## Resetting the local demo

Use a fresh local database when you want a clean showcase. Apply Alembic migrations and seed the catalogue as described in the root README, then create a fresh customer account. Do not delete a database while it contains orders you need to preserve.
