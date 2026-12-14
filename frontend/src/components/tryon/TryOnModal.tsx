import { useState, useMemo, useCallback } from 'react';
import {
  XIcon,
  ShoppingBagIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CheckCircle2Icon
} from 'lucide-react';
import { toast } from 'sonner';
import { useModalFocus } from '../../hooks/useModalFocus';
import { useFaceProfile } from '../../contexts/FaceProfileContext';
import { useCart } from '../../contexts/CartContext';
import { PRODUCTS } from '../../data/products';
import { formatInr } from '../../utils/currency';
import type { Product, LensOption } from '../../types/product';
import { ThreeGlassesViewer } from './ThreeGlassesViewer';

interface TryOnModalProps {
  productName?: string;
  image?: string;
  productId?: string;
  onClose: () => void;
}

export function TryOnModal({ productName, image, productId, onClose }: TryOnModalProps) {
  const { profile } = useFaceProfile();
  const { addLine } = useCart();
  const modalRef = useModalFocus(onClose);

  const initialProduct = useMemo(() => {
    if (productId) {
      const match = PRODUCTS.find((p) => p.id === productId);
      if (match) return match;
    }
    if (productName) {
      const match = PRODUCTS.find((p) => p.name.toLowerCase() === productName.toLowerCase());
      if (match) return match;
    }
    if (image) {
      const match = PRODUCTS.find((p) => p.image === image);
      if (match) return match;
    }
    return PRODUCTS[0];
  }, [productId, productName, image]);

  const [currentProduct, setCurrentProduct] = useState<Product>(initialProduct);
  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    initialProduct.variants[0]?.id || ''
  );
  const [selectedLensId, setSelectedLensId] = useState<string>(
    initialProduct.lensOptions[0]?.id || 'standard'
  );

  const activeVariant = useMemo(
    () => currentProduct.variants.find((v) => v.id === selectedVariantId) || currentProduct.variants[0],
    [currentProduct, selectedVariantId]
  );

  const activeLensOption = useMemo(
    () => currentProduct.lensOptions.find((l) => l.id === selectedLensId) || currentProduct.lensOptions[0],
    [currentProduct, selectedLensId]
  );

  const totalPrice = useMemo(() => {
    const lensExtra = activeLensOption?.priceModifier || 0;
    return currentProduct.price + lensExtra;
  }, [currentProduct, activeLensOption]);

  const handleSelectProduct = useCallback((p: Product) => {
    setCurrentProduct(p);
    setSelectedVariantId(p.variants[0]?.id || '');
    setSelectedLensId(p.lensOptions[0]?.id || 'standard');
  }, []);

  const handleNextProduct = () => {
    const currentIndex = PRODUCTS.findIndex((p) => p.id === currentProduct.id);
    handleSelectProduct(PRODUCTS[(currentIndex + 1) % PRODUCTS.length]);
  };

  const handlePrevProduct = () => {
    const currentIndex = PRODUCTS.findIndex((p) => p.id === currentProduct.id);
    handleSelectProduct(PRODUCTS[(currentIndex - 1 + PRODUCTS.length) % PRODUCTS.length]);
  };

  const handleAddToCart = () => {
    addLine({
      productId: currentProduct.id,
      productName: currentProduct.name,
      brand: currentProduct.brand,
      shape: currentProduct.shape,
      variantId: activeVariant?.id || currentProduct.variants[0].id,
      variantColorName: activeVariant?.colorName || 'Standard',
      variantColorHex: activeVariant?.colorHex || '#222',
      lensOptionId: activeLensOption?.id || 'standard',
      lensOptionName: activeLensOption?.name || 'Standard Clear',
      price: currentProduct.price,
      lensPriceModifier: activeLensOption?.priceModifier || 0,
      image: currentProduct.image,
      quantity: 1
    });
    toast.success(`Added ${currentProduct.name} to cart!`);
  };

  const fitNotes = useMemo(() => {
    const faceShape = profile?.faceShape || 'oval';
    const undertone = profile?.undertone || 'neutral';
    const faceWidth = profile?.measurements.faceWidthMm || 136;
    const delta = currentProduct.frameWidthMm - faceWidth;

    let verdict = 'Balanced everyday silhouette.';
    let shapeTag = 'Balanced Shape';
    let matchScore = 90;

    if (faceShape === 'round') {
      if (['square', 'rectangle', 'geometric'].includes(currentProduct.shape)) {
        verdict = 'Angular rims add structure and define soft facial curves.';
        shapeTag = 'Defines Soft Curves';
        matchScore = 96;
      } else {
        verdict = 'A relaxed, rounded contour that mirrors your natural curve.';
        shapeTag = 'Soft Profile';
        matchScore = 78;
      }
    } else if (faceShape === 'square') {
      if (['round', 'oval', 'rimless'].includes(currentProduct.shape)) {
        verdict = 'Curved rims soften a strong angular jawline naturally.';
        shapeTag = 'Softens Jawline';
        matchScore = 96;
      } else {
        verdict = 'Structured angular rims accentuating your jawline.';
        shapeTag = 'Defined Structure';
        matchScore = 80;
      }
    } else if (faceShape === 'oval') {
      verdict = 'Balanced proportions suit this frame silhouette well.';
      shapeTag = 'Balanced Proportions';
      matchScore = 94;
    } else if (faceShape === 'heart') {
      verdict = 'Lighter rims draw focus downward to balance a narrower chin.';
      shapeTag = 'Balances Chin';
      matchScore = 92;
    } else if (faceShape === 'diamond') {
      verdict = 'Highlights cheekbone height while softening narrow temples.';
      shapeTag = 'Balances Cheekbones';
      matchScore = 92;
    } else if (faceShape === 'oblong') {
      verdict = 'Deeper frame height helps balance vertical proportions.';
      shapeTag = 'Vertical Balance';
      matchScore = 92;
    }

    const fitTag = profile
      ? Math.abs(delta) <= 4
        ? `${currentProduct.frameWidthMm}mm (Close Fit)`
        : `${currentProduct.frameWidthMm}mm (${delta > 0 ? '+' : ''}${delta}mm)`
      : `${currentProduct.frameWidthMm}mm Width`;

    const colorTag =
      activeVariant?.colorTone === undertone
        ? `${activeVariant?.colorName} • ${undertone} match`
        : activeVariant?.colorName || 'Standard';

    return { verdict, shapeTag, fitTag, colorTag, matchScore };
  }, [profile, currentProduct, activeVariant]);

  const alternateProducts = useMemo(() => {
    return PRODUCTS.filter((p) => p.id !== currentProduct.id).slice(0, 6);
  }, [currentProduct.id]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 sm:p-4 backdrop-blur-sm animate-in fade-in duration-150">
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tryon-title"
        tabIndex={-1}
        className="flex flex-col lg:flex-row h-full max-h-[92vh] w-full max-w-5xl overflow-hidden rounded-3xl bg-surface border border-line shadow-2xl"
      >
        {/* LEFT: LIVE 3D TRY-ON VIEWPORT */}
        <div className="relative flex flex-col w-full lg:w-[56%] bg-ink-950 overflow-hidden min-h-[340px] lg:min-h-0">
          <ThreeGlassesViewer
            product={currentProduct}
            selectedVariant={activeVariant}
            selectedLens={activeLensOption}
            onProductChange={handleSelectProduct}
            onClose={onClose}
            isModal={true}
            className="h-full w-full"
          />
        </div>

        {/* RIGHT: CLEAN E-COMMERCE CONFIGURATION PANEL */}
        <div className="flex flex-col w-full lg:w-[44%] bg-surface h-full min-h-0 border-t lg:border-t-0 lg:border-l border-line">
          {/* Header */}
          <div className="shrink-0 flex items-center justify-between border-b border-line px-5 py-4 bg-paper/70">
            <div className="min-w-0 pr-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-500">
                <span>{currentProduct.brand}</span>
                <span>•</span>
                <span className="capitalize text-scan-700">{currentProduct.shape.replace('-', ' ')}</span>
              </div>
              <h2 id="tryon-title" className="font-display text-xl text-ink font-semibold truncate">
                {currentProduct.name}
              </h2>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={handlePrevProduct}
                aria-label="Previous frame"
                className="rounded-full border border-line bg-surface p-1.5 text-ink-600 hover:bg-paper hover:text-ink transition-colors"
              >
                <ChevronLeftIcon className="h-4 w-4" />
              </button>
              <button
                onClick={handleNextProduct}
                aria-label="Next frame"
                className="rounded-full border border-line bg-surface p-1.5 text-ink-600 hover:bg-paper hover:text-ink transition-colors"
              >
                <ChevronRightIcon className="h-4 w-4" />
              </button>
              <button
                onClick={onClose}
                aria-label="Close"
                className="ml-1 rounded-full p-2 text-ink-500 hover:bg-paper hover:text-ink transition-colors"
              >
                <XIcon className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-5">
            {/* Fit Notes Card */}
            <div className="rounded-2xl border border-line bg-paper/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-scan text-white">
                    <CheckCircle2Icon className="h-3 w-3" />
                  </span>
                  <span className="text-xs font-semibold text-ink">
                    {profile ? 'Rule-Based Fit Notes' : 'Frame Fit Overview'}
                  </span>
                </div>
                <span className="rounded-full bg-primary-100 border border-primary-200 px-2.5 py-0.5 text-[10px] font-bold text-primary-800">
                  {profile ? `Score: ${fitNotes.matchScore}/100` : 'No Scan Saved'}
                </span>
              </div>

              <p className="mt-2 text-xs text-ink-700 leading-relaxed">
                {profile
                  ? fitNotes.verdict
                  : 'Scan your face or enter measurements to compute a personalised style and width score.'}
              </p>

              {/* Non-truncating wrapping pills */}
              <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                <span className="rounded-full border border-scan/20 bg-surface px-2.5 py-1 font-medium text-ink">
                  {fitNotes.shapeTag}
                </span>
                <span className="rounded-full border border-line bg-surface px-2.5 py-1 font-medium text-ink">
                  {fitNotes.fitTag}
                </span>
                {activeVariant && (
                  <span className="rounded-full border border-line bg-surface px-2.5 py-1 font-medium text-ink">
                    {fitNotes.colorTag}
                  </span>
                )}
              </div>

              <p className="mt-3 border-t border-line/70 pt-2.5 text-[10px] leading-relaxed text-ink-500">
                Preview shows approximate appearance using relative proportions (63 mm avg. IPD). It does not verify bridge pressure, temple comfort, or prescription suitability.
              </p>
            </div>

            {/* Available Color Options (only when multiple available color options exist) */}
            {currentProduct.variants.filter((v) => (v.stock ?? 1) > 0).length > 1 && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
                    Finish
                  </span>
                  <span className="text-xs font-medium text-ink">
                    {activeVariant?.colorName}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {currentProduct.variants.filter((v) => (v.stock ?? 1) > 0).map((v) => {
                    const isSelected = v.id === selectedVariantId;
                    return (
                      <button
                        key={v.id}
                        onClick={() => setSelectedVariantId(v.id)}
                        className={`flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all ${
                          isSelected
                            ? 'border-scan bg-scan-50 text-scan-900 ring-1 ring-scan'
                            : 'border-line bg-surface text-ink-700 hover:bg-paper hover:border-ink-300'
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-black/15 shrink-0"
                          style={{ backgroundColor: v.colorHex }}
                        />
                        <span>{v.colorName}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Prescription & Lenses */}
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-500 block mb-2">
                Prescription & Lenses
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                {currentProduct.lensOptions.map((lens: LensOption) => {
                  const isSelected = lens.id === selectedLensId;
                  return (
                    <button
                      key={lens.id}
                      onClick={() => setSelectedLensId(lens.id)}
                      className={`flex flex-col justify-between rounded-2xl border p-3 text-left transition-all ${
                        isSelected
                          ? 'border-scan bg-scan-50/70 ring-1 ring-scan text-ink'
                          : 'border-line bg-paper/50 text-ink-700 hover:bg-paper hover:border-ink-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold">{lens.name}</span>
                        {isSelected && <span className="h-2 w-2 shrink-0 rounded-full bg-scan" />}
                      </div>
                      <span className="text-[11px] font-medium text-ink-500 mt-1">
                        {lens.priceModifier > 0 ? `+${formatInr(lens.priceModifier)}` : 'Included'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Switch Frames */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
                  Switch Frame
                </span>
                <span className="text-[11px] text-scan-700 font-medium">Tap to preview</span>
              </div>

              <div className="flex gap-2.5 overflow-x-auto pb-2 scrollbar-thin">
                {alternateProducts.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => handleSelectProduct(p)}
                    className="flex shrink-0 w-28 flex-col items-center rounded-2xl border border-line bg-paper/60 p-2.5 text-center transition-all hover:bg-surface hover:border-scan/50"
                  >
                    <div className="h-12 w-full flex items-center justify-center rounded-xl bg-surface p-1 mb-1.5 border border-line/50">
                      <img
                        src={p.image}
                        alt={p.name}
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                    <p className="font-semibold text-[11px] text-ink truncate w-full">
                      {p.name}
                    </p>
                    <p className="mt-0.5 text-[10px] text-ink-500">{formatInr(p.price)}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Sticky Footer */}
          <div className="shrink-0 border-t border-line bg-paper/95 px-5 py-4 backdrop-blur-md">
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="text-[10px] font-medium text-ink-500 uppercase tracking-wider">Total Price</p>
                <div className="text-xl font-display font-bold text-ink">
                  {formatInr(totalPrice)}
                </div>
              </div>
              <span className="text-[11px] text-scan-800 font-semibold flex items-center gap-1 rounded-full bg-primary-100 border border-primary-200 px-3 py-1">
                <CheckCircle2Icon className="h-3.5 w-3.5" />
                <span>In Stock</span>
              </span>
            </div>

            <button
              onClick={handleAddToCart}
              className="flex h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full bg-scan px-6 text-sm font-semibold text-white shadow-lift transition-all hover:bg-scan-700 active:scale-[0.99]"
            >
              <ShoppingBagIcon className="h-4 w-4" />
              <span>Add to Cart ({formatInr(totalPrice)})</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
