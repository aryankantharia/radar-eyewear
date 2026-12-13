import { useState, useMemo } from 'react';
import { ThreeGlassesViewer } from '../components/tryon/ThreeGlassesViewer';
import { PRODUCTS } from '../data/products';
import { useCart } from '../contexts/CartContext';
import { useFaceProfile } from '../contexts/FaceProfileContext';
import { Link, useNavigate, useSearchParams } from '../navigation';
import {
  SparklesIcon,
  ShieldCheckIcon,
  ShoppingBagIcon,
  ScanFaceIcon,
  CheckCircle2Icon,
  LayersIcon,
  ArrowRightIcon
} from 'lucide-react';
import { toast } from 'sonner';
import { formatInr } from '../utils/currency';

export function VirtualTryOn() {
  const { addLine } = useCart();
  const { profile } = useFaceProfile();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Find initial product from search params (e.g. ?productId=quinn-aviator or ?shape=aviator)
  const initialProductId = useMemo(() => {
    const pId = searchParams.get('productId') || searchParams.get('id');
    if (pId) {
      const match = PRODUCTS.find((p) => p.id === pId);
      if (match) return match.id;
    }
    const shape = searchParams.get('shape');
    if (shape) {
      const match = PRODUCTS.find((p) => p.shape === shape);
      if (match) return match.id;
    }
    return PRODUCTS[0].id;
  }, [searchParams]);

  const [selectedProductId, setSelectedProductId] = useState(initialProductId);
  const currentProduct = PRODUCTS.find((p) => p.id === selectedProductId) || PRODUCTS[0];
  const [selectedVariantId, setSelectedVariantId] = useState<string>(currentProduct.variants[0]?.id || '');

  const activeVariant =
    currentProduct.variants.find((v) => v.id === selectedVariantId) || currentProduct.variants[0];

  const handleSelectProduct = (id: string) => {
    setSelectedProductId(id);
    const next = PRODUCTS.find((p) => p.id === id) || PRODUCTS[0];
    setSelectedVariantId(next.variants[0]?.id || '');
  };

  const handleAddToCart = () => {
    const variant = activeVariant;
    const lens = currentProduct.lensOptions[0];
    addLine({
      productId: currentProduct.id,
      productName: currentProduct.name,
      brand: currentProduct.brand,
      image: currentProduct.image,
      shape: currentProduct.shape,
      price: currentProduct.price,
      variantId: variant.id,
      variantColorName: variant.colorName,
      variantColorHex: variant.colorHex,
      lensOptionId: lens.id,
      lensOptionName: lens.name,
      lensPriceModifier: lens.priceModifier,
      quantity: 1
    });
    toast.success(`Added ${currentProduct.name} to cart!`);
  };

  return (
    <div className="min-h-screen bg-paper pb-16">
      {/* Top Banner / Breadcrumb */}
      <div className="border-b border-line bg-surface/60 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 text-xs text-ink-700">
            <Link to="/" className="hover:text-ink">Home</Link>
            <span>/</span>
            <Link to="/shop" className="hover:text-ink">Shop</Link>
            <span>/</span>
            <span className="font-medium text-ink">3D Virtual Try-On</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1 rounded-full bg-scan/10 px-2.5 py-0.5 text-[11px] font-semibold text-scan">
              <SparklesIcon className="h-3 w-3" />
              <span>Three.js 3D WebGL</span>
            </span>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        {/* Header Introduction */}
        <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              Real-Time 3D Virtual Try-On
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-ink-700">
              Experience authentic 3D spatial alignment powered by Google MediaPipe FaceLandmarker and Three.js.
              Turn your head naturally—temple arms physically occlude behind your skull with real depth buffering.
            </p>
          </div>

          {profile ? (
            <div className="flex items-center gap-3 rounded-2xl border border-scan/20 bg-scan/5 p-3 text-xs">
              <ScanFaceIcon className="h-5 w-5 text-scan flex-shrink-0" />
              <div>
                <p className="font-semibold text-ink">
                  Saved Profile: {profile.faceShape.toUpperCase()}
                </p>
                <p className="text-ink-700">
                  {profile.measurements.faceWidthMm}mm Width • {profile.undertone} undertone
                </p>
              </div>
            </div>
          ) : (
            <button
              onClick={() => navigate('/scan')}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2 text-xs font-semibold text-ink shadow-xs hover:bg-paper transition-all"
            >
              <ScanFaceIcon className="h-4 w-4 text-scan" />
              <span>Scan Face for Precision Sizing</span>
            </button>
          )}
        </div>

        {/* Studio Grid: Main 3D Viewport on Left, Details & Checkout on Right */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Main 3D Viewport Area */}
          <div className="lg:col-span-8">
            <div className="overflow-hidden rounded-3xl border border-line bg-ink-950 shadow-lift">
              <ThreeGlassesViewer
                product={currentProduct}
                selectedVariant={activeVariant}
                onProductChange={(p) => handleSelectProduct(p.id)}
              />
            </div>

            {/* Plain-language preview limitation notice (Section 5.9) */}
            <p className="mt-3 rounded-2xl border border-line bg-surface/80 px-4 py-2.5 text-xs text-ink-600">
              <strong className="font-semibold text-ink">Preview notice:</strong> The 3D overlay shows an approximate appearance using relative proportions (63 mm average IPD baseline). It does not verify physical bridge contact, temple comfort, or optical prescription suitability.
            </p>

            {/* Feature Highlights Bar */}
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="flex items-center gap-2.5 rounded-2xl border border-line bg-surface p-3.5 shadow-xs">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-scan/10 text-scan">
                  <ShieldCheckIcon className="h-4 w-4" />
                </span>
                <div>
                  <h4 className="text-xs font-semibold text-ink">100% On-Device Privacy</h4>
                  <p className="text-[11px] text-ink-600">Video frames never leave your browser</p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 rounded-2xl border border-line bg-surface p-3.5 shadow-xs">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary-500/10 text-primary-600">
                  <LayersIcon className="h-4 w-4" />
                </span>
                <div>
                  <h4 className="text-xs font-semibold text-ink">True 3D Head Occlusion</h4>
                  <p className="text-[11px] text-ink-600">Depth-buffered behind ears and skull</p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 rounded-2xl border border-line bg-surface p-3.5 shadow-xs">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600">
                  <SparklesIcon className="h-4 w-4" />
                </span>
                <div>
                  <h4 className="text-xs font-semibold text-ink">3D Asset Alignment</h4>
                  <p className="text-[11px] text-ink-600">Scaled to eye span & nasal bridge</p>
                </div>
              </div>
            </div>
          </div>

          {/* Side Panel: Selected Frame Card & Quick Add to Cart */}
          <div className="space-y-6 lg:col-span-4">
            {/* Active Product Summary Card */}
            <div className="rounded-3xl border border-line bg-surface p-6 shadow-soft">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-scan">
                    {currentProduct.brand}
                  </span>
                  <h3 className="font-display text-xl font-bold text-ink">
                    {currentProduct.name}
                  </h3>
                  <p className="mt-1 text-xs text-ink-600 capitalize">
                    {currentProduct.shape} Frame • {currentProduct.material}
                  </p>
                </div>

                <div className="text-right">
                  <span className="font-display text-xl font-bold text-ink">
                    {formatInr(currentProduct.price)}
                  </span>
                  <p className="text-[10px] text-ink-500">Free 2-day shipping</p>
                </div>
              </div>

              {/* Product Image Thumbnail */}
              <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-paper/60 p-2">
                <img
                  src={currentProduct.image}
                  alt={currentProduct.name}
                  className="h-32 w-full object-contain"
                />
              </div>

              {/* Available Color Options */}
              {currentProduct.variants.length > 0 && (
                <div className="mt-4 border-t border-line pt-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
                      Finish
                    </span>
                    <span className="text-xs font-medium text-ink">{activeVariant?.colorName}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {currentProduct.variants.map((v) => {
                      const isSelected = v.id === activeVariant?.id;
                      return (
                        <button
                          key={v.id}
                          onClick={() => setSelectedVariantId(v.id)}
                          className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-all ${
                            isSelected
                              ? 'border-scan bg-scan-50 text-scan-900 ring-1 ring-scan'
                              : 'border-line bg-surface text-ink-700 hover:bg-paper'
                          }`}
                        >
                          <span
                            className="h-3 w-3 rounded-full border border-black/15 shrink-0"
                            style={{ backgroundColor: v.colorHex }}
                          />
                          <span>{v.colorName}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Fit Specs */}
              <div className="mt-4 grid grid-cols-2 gap-2 border-t border-line pt-4 text-xs">
                <div>
                  <span className="text-ink-500">Frame Width:</span>
                  <p className="font-semibold text-ink">{currentProduct.frameWidthMm} mm</p>
                </div>
                <div>
                  <span className="text-ink-500">Gender / Fit:</span>
                  <p className="font-semibold text-ink capitalize">{currentProduct.gender}</p>
                </div>
                <div>
                  <span className="text-ink-500">Material:</span>
                  <p className="font-semibold text-ink capitalize">{currentProduct.material}</p>
                </div>
                <div>
                  <span className="text-ink-500">Silhouette:</span>
                  <p className="font-semibold text-ink capitalize">{currentProduct.shape}</p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-6 flex flex-col gap-2.5">
                <button
                  onClick={handleAddToCart}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-scan px-5 py-3 text-sm font-semibold text-white shadow-lift transition-all hover:bg-scan-700"
                >
                  <ShoppingBagIcon className="h-4 w-4" />
                  <span>Add to Bag • {formatInr(currentProduct.price)}</span>
                </button>

                <Link
                  to={`/product/${currentProduct.id}`}
                  className="flex w-full items-center justify-center gap-1.5 rounded-full border border-line bg-surface px-5 py-2.5 text-xs font-semibold text-ink transition-colors hover:bg-paper"
                >
                  <span>View Full Product Specs</span>
                  <ArrowRightIcon className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            {/* Quick Catalog Selector */}
            <div className="rounded-3xl border border-line bg-surface p-5 shadow-soft">
              <h4 className="font-display text-sm font-semibold text-ink">
                Switch Eyewear Models
              </h4>
              <p className="mt-0.5 text-xs text-ink-600">
                Click any frame to try on in real-time 3D
              </p>

              <div className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-1">
                {PRODUCTS.map((p) => {
                  const isSelected = p.id === currentProduct.id;
                  return (
                    <button
                      key={p.id}
                      onClick={() => handleSelectProduct(p.id)}
                      className={`flex w-full items-center gap-3 rounded-2xl border p-2.5 text-left transition-all ${
                        isSelected
                          ? 'border-scan bg-scan/5 ring-1 ring-scan'
                          : 'border-line bg-surface hover:bg-paper'
                      }`}
                    >
                      <img
                        src={p.image}
                        alt={p.name}
                        className="h-10 w-16 object-contain rounded-lg bg-white/60 p-1"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-ink truncate">{p.name}</p>
                        <p className="text-[11px] text-ink-500 capitalize">{p.shape} • {formatInr(p.price)}</p>
                      </div>
                      {isSelected && (
                        <CheckCircle2Icon className="h-4 w-4 text-scan flex-shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
