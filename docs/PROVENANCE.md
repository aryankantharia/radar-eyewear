# Original frontend restoration

Source: the recovered `radar-college-demo-inr.zip`, version 3, from the earlier Radar project. Its React source, product images and design configuration were restored into this project's `frontend/`. The replacement demonstration storefront from the earlier FastAPI download has been removed.

The current Magic Patterns preview returned HTTP 403 and could not be inspected. This report verifies preservation against the recovered project archive; it does not claim a pixel comparison against the live preview.

## Preserved design

The original home page, header/footer, shop, product detail, cart, recommendations, camera scan, virtual try-on, navigation, Tailwind theme and CSS are retained. All ten public assets are byte-identical. Product catalogue order, featured/trending flags, brands, colour order and lens pricing are preserved in the new seed data. Prices remain INR.

Of the 70 original source/public files, **61 are byte-identical**, nine contain functional integration changes, and none are missing. The Tailwind and PostCSS configuration files are also unchanged.

## Functional changes

| File | Reason |
|---|---|
| `src/utils/api.ts` | Maps the canonical FastAPI DTOs to the original page/component types, including per-product lenses and integer-paise totals. |
| `src/types/user.ts` | Removes browser password records and models real server users and their orders. |
| `src/contexts/AuthContext.tsx` | Replaces fake local accounts with server login, refresh, logout, order history and account deactivation. |
| `src/pages/Login.tsx` | Uses real server authentication and a safe checkout return path; adjusts obsolete account copy. |
| `src/pages/Register.tsx` | Matches the server's password validation and removes the browser-only account claim. |
| `src/pages/Checkout.tsx` | Requires login, keeps durable idempotency metadata, maps addresses and displays the server-confirmed order. |
| `src/pages/Account.tsx` | Loads server order history and exposes truthful deactivation and loading/error states. |
| `src/pages/Privacy.tsx` | Explains server accounts, retained order records, and separately consented browser face profiles. |
| `src/components/checkout/AddressForm.tsx` | Restricts delivery country to the supported India contract while preserving the form layout. |

`src/utils/transport.ts` adds shared JWT/cookie transport with coordinated refresh, structured errors and safe retries. Tests were updated for the real API. The obsolete demo-server launch/export scripts were removed; `npm start` runs Vite. The original admin UI did not exist; protected administration remains available through the FastAPI API documentation.

## Unchanged source and asset fingerprints

The hashes below make the preservation claim reproducible against the recovered archive.

| File | SHA-256 |
|---|---|
| `src/App.tsx` | `2c44c262453f276c906dd042176e14cd0eab3dad8bd1bef644fa7e6262ba71be` |
| `src/components/ErrorBoundary.tsx` | `1494c2953f44181a9fbb22fc38c1f3e6038aabfb8109ac2400c5d3da169bf43a` |
| `src/components/checkout/OrderConfirmation.tsx` | `2d90d2be86b5b011759411c8228cd971aaf3dda58f94d7843cbb19ca72406de9` |
| `src/components/checkout/OrderSummary.tsx` | `1d16870837da638faf9b7316723d4896bf851aaab6e839b176fb7c5a6dd64abb` |
| `src/components/checkout/PaymentForm.tsx` | `f6d91ae7e27aaa34890b6c424be5f43e70712385aefe22d76713d472f43e6239` |
| `src/components/layout/Footer.tsx` | `baae4b3263e2943333c4a37af77526019c5ad96341c7be1d7db63e79b005f616` |
| `src/components/layout/Header.tsx` | `1e82413bd7f0ac1e5f11a4e5641f07875800eab10364beb7d3db44e76fc05f3f` |
| `src/components/layout/Layout.tsx` | `0a5ad61646f6ee5e46ac7caccdfafb942ea7d0abaa37db247c879ba90945caa2` |
| `src/components/product/FilterSidebar.tsx` | `fab19611798f5f6567bc52f7596b40605962f5f7416a8d515a423f2a499bad68` |
| `src/components/product/FitBadge.tsx` | `2f52963819ccca4e8fa168b8ca055fdabaab3ad11a30d2589c7d6ba18d10f171` |
| `src/components/product/MatchScoreBadge.tsx` | `1861bc754c3f9371eafc35d036cb312ae6e51bfc1a03e65aeb6315c74b9951bd` |
| `src/components/product/ProductCard.tsx` | `c0ba0e58bdc952b4c8edc0edef9c7b7047833d36da37e31d96c47207a11f5b19` |
| `src/components/scan/ScanCapture.tsx` | `e75b064025067c439a13c0e67aff84facfe968c4f8ee129c1bd0c7c4461cd1ce` |
| `src/components/scan/ScanConsent.tsx` | `e99a01b848f98ba9344eec343bdebf72f44771a231cdc6b8dd834eb930a8f472` |
| `src/components/scan/ScanGuidance.tsx` | `36254705017d6a238ae73be3eba6517a79429d1d68a9f7df16d2211a7de8328f` |
| `src/components/scan/ScanManualEntry.tsx` | `ab97752ab73634f3d4e75f62444851b8fa7155d7266f3f90b3c5f55a1ec81a09` |
| `src/components/scan/ScanProfileReview.tsx` | `b50e9f803b737a1959bfab54ab0452cf3e2f2b4a6b8707100377e3d7f749ec6f` |
| `src/components/scan/ScanStepper.tsx` | `c91d1e9dd28bf26c91131061ba74a77887aa6e0ec126274a11b964dcdb8f31f4` |
| `src/components/tryon/TryOnModal.tsx` | `2dff1ef445ff4c955b68ffd646a500f8f4d7feb46af0442d5454f57169751ca5` |
| `src/contexts/CartContext.tsx` | `ff77f6b31fc6aed25ccc941bb7ee88172aa00b4fb613b826f3e93fc7680f0181` |
| `src/contexts/FaceProfileContext.tsx` | `62cb0f6418a90886a4e196d4a6ecaafa2a808eaaabae4366231eac50892db45e` |
| `src/data/monkScale.ts` | `5f0fa9337d15aa6cffc2f027bda6ba2a92040780aba98af5f43c66444bbe8e80` |
| `src/data/products.ts` | `7be97ca54731d353ac09ac591fc5d404f9a47dd6d6f2a77b7bfc60fc8f61e390` |
| `src/hooks/useCamera.ts` | `6197c9f877ba432cc003075b8fd5b053bfd889b34d9164ed9b558d294b8fc554` |
| `src/hooks/useFaceLandmarker.ts` | `0df246a0a6f56661b872a45a3f25270e36db123d3bcd1d765ce19a07d547d1c2` |
| `src/hooks/useModalFocus.ts` | `91516f4c22c4cb3b24f9b41002adfdb41ee00271b30d1b9366e65945539abf1d` |
| `src/index.css` | `5f3978d8685c13a3313b4b355f82783f2fa4fd2b75a2a21a85fd6eddf3f3e7e5` |
| `src/index.tsx` | `310b463184bfced7fb2af404856f9f2033f60e420941005490fcb2d1cd0f3558` |
| `src/navigation.tsx` | `38b63abeceb2a6759c50f60e964cd1a091807490d26b1ac4f8d33eb75771ce0d` |
| `src/pages/Cart.tsx` | `6d917e5410fa773aa20f9ed4a3d25ac54279aaee8fa1f684c885515e0e316dbf` |
| `src/pages/Home.tsx` | `b1ea5b9ff1bf1316ce835d6632c5aafc278a739fbd69ca61996e2de6c5856b88` |
| `src/pages/NotFound.tsx` | `d54aa4c372cf317ce08d3d43fec17b5494d549259172d9fbd01ebadbc839ad5b` |
| `src/pages/ProductDetail.tsx` | `5d46c0616884a33763553691244fee2657611368b2d3647e51f1bbcb519154ba` |
| `src/pages/Recommendations.tsx` | `b5ebfc3fd231c5892e4c0ddfb7da3c57d2fe3a63cadbdbfe2f7cc2898354d3e2` |
| `src/pages/Scan.tsx` | `87890b8acd02fd7d9d4f56b8bbff52bfbf38f5e8cef62f79a9a136ad723f2cc3` |
| `src/pages/Shop.tsx` | `fee939919afd8c4fd997e4fa170b0455d8bd1799f5b6236629335d841a049a2f` |
| `src/types/cart.ts` | `ee33c3485b200bbc00b7a248fda0665f1878e4e7b95d2683910f44b3bd5068d5` |
| `src/types/faceProfile.ts` | `e5ca71414f7f855d023e5e860b85d73241e97da97fbdafb5d7dd24b7440ed8b8` |
| `src/types/product.ts` | `d01b42370e10b31665159d63a0ebc164b03ed9e8f5680b0464dd7f10fb06b192` |
| `src/utils/checkout.ts` | `9e27f527a19f98f67272990612ed38e5ca76a5af4072d88707d4dbb14aa78f33` |
| `src/utils/colorHarmony.ts` | `dca8a36f6294c3da298371d51b7a989303a53624a54fdda97ec71d16048d58a5` |
| `src/utils/currency.ts` | `9d658bc6bbd596c78e21e30779f215c2e3a455e6761fac8a083300d91fa84e6f` |
| `src/utils/demoAuth.ts` | `ba26d28e43e0a9333871b9122645d83f0e8ad5dcf705dfe133cb0cfbd336ac2d` |
| `src/utils/faceAnalysis.ts` | `4505edfc540241f99d310bf0fde8ec2426adbddca431c03e3a17489fa770db06` |
| `src/utils/faceShapeCompatibility.ts` | `e5cd046dd4a0994086b95e34f42aac871766c82ea6e0fefadc625b0136302846` |
| `src/utils/profile.ts` | `080ee3236aab0205cb8ae6edd662199718a66a557ae3bf2644957d5e08139b89` |
| `src/utils/recommendationEngine.ts` | `713007cbd43e4e4c8643648918b7e00b287656822221e41368693c5920a5b2a5` |
| `src/utils/searchParams.ts` | `65c14d1afb2aef62389bb466a0d8ce2759f773245302032fe4d857292a49dab0` |
| `src/utils/storage.ts` | `f075333fe0a83db2a242dd794966b1a885bcd0a8a00110767e0b667b8f19cf73` |
| `src/utils/tryOnRenderer.ts` | `06121cef1a1e673a79dde8c512b695f99811bfd68e9364ae4cec3a12997cbb96` |
| `src/vite-env.d.ts` | `65996936fbb042915f7b74a200fcdde7e410f32a669b1ab9597cfaa4b0faddb5` |
| `public/0b1c59e6-48fd-452a-9ab0-e85653b085f8.jpg` | `5cd2d9bec9200526b338a3d316701e3e2faed4623963cf7871379ecd78deb0dd` |
| `public/2b0555e1-4612-432c-aa76-af4b48cda99b.jpg` | `3f8ca4d29fc16efc5a405ce7627fe7c4355d82a7a8ea1e93144984228cccb6f1` |
| `public/2f1877e9-2547-4ff8-927a-ecbe05b1a35e.jpg` | `820c2917945aa11fb93c9bd8587d0333fa3545445fdb2f0c29fe197570d6bafb` |
| `public/35c0cb9f-9f01-454c-9ef0-9f7a2be24722.jpg` | `043feba1f266b53ec665eae3b70012fab929ba93396f92d85de4f666c40d561d` |
| `public/b9bbd470-2dd1-4a0f-ba68-e328aa4febd2.jpg` | `7bfd01c33e54003fd9f1e3cafd1ebd9edd1e017ae7fb164019b9cc764878619d` |
| `public/c5573824-1372-496a-a133-bfbfbbe86b79.jpg` | `9da1a376c0e6fd607a5c84fb639aa63cf5070cc81c6d0c171363bfcb780c80c3` |
| `public/ccd776e5-fdeb-4747-ad3d-5c9fc5bce09b.jpg` | `0f0ec88d095f7f22ef78a60888bface17cbe91442ed6d1ecc6dc8f68b7f6730b` |
| `public/e31d933a-0eb8-41d9-b621-58ba92640383.jpg` | `3d958ecd356cda7816eefb86fbf5ed33eea60bb2d52f047c46a4a4f55e4fcb44` |
| `public/fa9c1453-844b-477d-a033-28763620b9aa.jpg` | `11c2d786032f54d48c3b9527492cc3d7fcafabd9d00ec4e0f7221bf97f2501be` |
| `public/radar.svg` | `b9c3a17dc8cebe9096d2627766ea8722046424132061b3b6eae8ec926c0ed12f` |
