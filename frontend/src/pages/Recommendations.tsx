import { useEffect, useState, useMemo } from 'react';
import { Link } from '../navigation';
import {
  ScanFaceIcon,
  RefreshCwIcon,
  InfoIcon,
  SparklesIcon,
  CompassIcon,
  RulerIcon,
  GlassesIcon,
  CheckCircle2Icon,
  SlidersHorizontalIcon,
  XIcon
} from 'lucide-react';
import { useFaceProfile } from '../contexts/FaceProfileContext';
import { useAuth } from '../contexts/AuthContext';
import type { Recommendation } from '../utils/recommendationEngine';
import { fetchRecommendations } from '../utils/api';
import { ProductCard } from '../components/product/ProductCard';
import { MONK_SCALE } from '../data/monkScale';
import { TryOnModal } from '../components/tryon/TryOnModal';
import { FACE_SHAPE_GUIDANCE } from '../utils/faceShapeCompatibility';

type SortOption = 'match' | 'price-asc' | 'price-desc' | 'rating';

export function Recommendations() {
  const { profile } = useFaceProfile();
  const { user } = useAuth();
  const [tryOnProduct, setTryOnProduct] = useState<{ id?: string; name: string; image: string } | null>(null);
  const [comparingRec, setComparingRec] = useState<Recommendation | null>(null);

  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  // Filters & sorting
  const [selectedFit, setSelectedFit] = useState<string>('all');
  const [selectedShape, setSelectedShape] = useState<string>('all');
  const [selectedTone, setSelectedTone] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('match');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    if (!profile) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchRecommendations(profile, user?.orders ?? [])
      .then((items) => {
        if (!cancelled) setRecommendations(items);
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [profile, user, retry]);

  // Filtered and sorted recommendations
  const filteredRecommendations = useMemo(() => {
    let result = [...recommendations];

    // Filter by Fit Rating
    if (selectedFit !== 'all') {
      result = result.filter((r) => r.fitRating.toLowerCase() === selectedFit.toLowerCase());
    }

    // Filter by Shape
    if (selectedShape !== 'all') {
      result = result.filter((r) => r.product.shape.toLowerCase() === selectedShape.toLowerCase());
    }

    // Filter by Color Tone Harmony
    if (selectedTone !== 'all') {
      result = result.filter((r) => {
        const variant = r.product.variants.find((v) => v.id === r.recommendedVariantId);
        return variant?.colorTone === selectedTone;
      });
    }

    // Sort
    result.sort((a, b) => {
      if (sortBy === 'match') return b.matchScore - a.matchScore;
      if (sortBy === 'price-asc') return a.product.price - b.product.price;
      if (sortBy === 'price-desc') return b.product.price - a.product.price;
      if (sortBy === 'rating') return b.product.rating - a.product.rating;
      return 0;
    });

    return result;
  }, [recommendations, selectedFit, selectedShape, selectedTone, sortBy]);

  if (!profile) {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-24 text-center sm:px-6">
        <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-scan-100 text-scan-700 shadow-sm">
          <ScanFaceIcon className="h-8 w-8" />
        </div>
        <h1 className="mt-6 font-display text-3xl text-ink">No face profile yet</h1>
        <p className="mt-2 text-sm text-ink-500 leading-relaxed">
          Scan your face or try a demo profile to view rule-based frame recommendations based on your estimated facial proportions.
        </p>
        <Link
          to="/scan"
          className="mt-6 inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-scan px-6 text-sm font-semibold text-white shadow-lift transition-all hover:bg-scan-700"
        >
          <SparklesIcon className="h-4 w-4" />
          Start Face Scan
        </Link>
      </div>
    );
  }

  const monkColor = MONK_SCALE.find((m) => m.level === profile.monkTone)?.hex ?? '#D7BD96';
  const guidance = FACE_SHAPE_GUIDANCE[profile.faceShape] || { bestShapes: [], reason: '' };

  // Calculate counts for filters
  const greatFitCount = recommendations.filter((r) => r.fitRating === 'Great').length;
  const okayFitCount = recommendations.filter((r) => r.fitRating === 'Okay').length;
  const hasActiveFilters = selectedFit !== 'all' || selectedShape !== 'all' || selectedTone !== 'all';

  const resetFilters = () => {
    setSelectedFit('all');
    setSelectedShape('all');
    setSelectedTone('all');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Mobile Filter Toggle Header (< lg) */}
      <div className="flex lg:hidden items-center justify-between mb-4 pb-3 border-b border-line">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-scan-700">
            Recommended Frames
          </p>
          <h1 className="font-display text-xl text-ink capitalize">
            {profile.faceShape} Face ({filteredRecommendations.length})
          </h1>
        </div>
        <button
          onClick={() => setMobileFiltersOpen((v) => !v)}
          className="flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-ink shadow-xs"
        >
          <SlidersHorizontalIcon className="h-3.5 w-3.5 text-scan" />
          <span>Filters & Profile</span>
          {hasActiveFilters && (
            <span className="flex h-2 w-2 rounded-full bg-scan" />
          )}
        </button>
      </div>

      {/* Two Column Layout: Left (Info & Filters) | Right (Products Grid) */}
      <div className="flex flex-col lg:flex-row items-start gap-8">
        {/* ========================================================= */}
        {/* LEFT COLUMN: FILTERS & BIOMETRIC PASSPORT (340px)        */}
        {/* ========================================================= */}
        <aside
          className={`w-full lg:w-80 xl:w-[340px] shrink-0 space-y-5 lg:sticky lg:top-24 ${
            mobileFiltersOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          {/* 1. Biometric Passport Card */}
          <div className="rounded-3xl border border-scan/20 bg-gradient-to-br from-scan-50/80 via-surface to-paper p-5 shadow-xs">
            {/* Header Badge */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-scan-700">
                  Face Profile
                </span>
              </div>
              <Link
                to="/scan"
                className="flex items-center gap-1 text-[11px] font-semibold text-scan-700 hover:text-scan-900 transition-colors"
              >
                <RefreshCwIcon className="h-3 w-3" />
                <span>Re-Scan</span>
              </Link>
            </div>

            {/* Face Profile Badges */}
            <div className="mt-3.5 space-y-2">
              <div className="flex items-center justify-between rounded-xl border border-line/60 bg-surface/90 px-3 py-2 text-xs">
                <span className="flex items-center gap-1.5 text-ink-600 font-medium">
                  <CompassIcon className="h-3.5 w-3.5 text-scan" />
                  Face Shape
                </span>
                <span className="font-semibold text-ink capitalize bg-scan-50 text-scan-800 px-2 py-0.5 rounded-md">
                  {profile.faceShape}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-line/60 bg-surface/90 px-3 py-2 text-xs">
                <span className="flex items-center gap-1.5 text-ink-600 font-medium">
                  <RulerIcon className="h-3.5 w-3.5 text-scan" />
                  Temple Width
                </span>
                <span className="font-semibold text-ink font-mono">
                  {profile.measurements.faceWidthMm}mm ({profile.sizeCategory})
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-line/60 bg-surface/90 px-3 py-2 text-xs">
                <span className="flex items-center gap-1.5 text-ink-600 font-medium">
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-black/10 shrink-0"
                    style={{ backgroundColor: monkColor }}
                  />
                  Undertone
                </span>
                <span className="font-semibold text-ink capitalize">
                  {profile.undertone} (Monk {profile.monkTone})
                </span>
              </div>
            </div>

            {/* Optical Harmony Analysis */}
            <div className="mt-4 pt-3.5 border-t border-line/60">
              <span className="text-[10px] uppercase font-bold tracking-wider text-ink-500 block mb-1">
                Optical Harmony
              </span>
              <p className="text-xs text-ink-700 leading-relaxed font-normal">
                {profile.faceShape === 'square' &&
                  'Curved, round and oval silhouettes soften your strong angular jawline.'}
                {profile.faceShape === 'round' &&
                  'Sharp rectangular and geometric silhouettes add definition to soft facial curves.'}
                {profile.faceShape === 'oval' &&
                  'Balanced proportions harmoniously carry geometric, wayfarer, and aviator frames.'}
                {profile.faceShape === 'heart' &&
                  'Bottom-weighted, round, and rimless frames balance a narrower chin and wider brow.'}
                {profile.faceShape === 'diamond' &&
                  'Upswept cat-eye and oval contours accentuate cheekbones while softening temples.'}
                {profile.faceShape === 'oblong' &&
                  'Taller square and aviator frames break vertical length for proportional balance.'}
              </p>

              {/* Recommended Silhouettes Pills */}
              <div className="mt-2.5 flex flex-wrap gap-1">
                {guidance.bestShapes.map((shape) => (
                  <button
                    key={shape}
                    onClick={() => setSelectedShape(shape)}
                    className={`rounded-md px-2 py-0.5 text-[10px] font-semibold capitalize transition-colors ${
                      selectedShape.toLowerCase() === shape.toLowerCase()
                        ? 'bg-scan text-white'
                        : 'bg-surface text-ink-700 border border-line hover:border-scan'
                    }`}
                  >
                    {shape}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3 pt-2.5 border-t border-line/50 flex items-center justify-between text-[11px] text-ink-500">
              <span>Evaluated Catalogue</span>
              <span className="font-semibold text-ink">{recommendations.length} total frames</span>
            </div>
          </div>

          {/* 2. Interactive Filters Panel */}
          <div className="rounded-3xl border border-line bg-surface p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-ink flex items-center gap-1.5">
                <SlidersHorizontalIcon className="h-3.5 w-3.5 text-scan" />
                Refine Frames
              </h2>
              {hasActiveFilters && (
                <button
                  onClick={resetFilters}
                  className="text-xs font-semibold text-scan-700 hover:text-scan-900 transition-colors"
                >
                  Reset all
                </button>
              )}
            </div>

            {/* Fit Rating Filter */}
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-wider text-ink-500 block mb-2">
                Frame Fit
              </label>
              <div className="grid grid-cols-1 gap-1.5 text-xs">
                <button
                  onClick={() => setSelectedFit('all')}
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-left font-medium transition-colors ${
                    selectedFit === 'all'
                      ? 'bg-scan text-white font-semibold shadow-xs'
                      : 'bg-paper text-ink-700 hover:bg-surface border border-line'
                  }`}
                >
                  <span>All Fits</span>
                  <span className={`text-[11px] ${selectedFit === 'all' ? 'text-white/80' : 'text-ink-400'}`}>
                    {recommendations.length}
                  </span>
                </button>

                <button
                  onClick={() => setSelectedFit('great')}
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-left font-medium transition-colors ${
                    selectedFit === 'great'
                      ? 'bg-scan text-white font-semibold shadow-xs'
                      : 'bg-paper text-ink-700 hover:bg-surface border border-line'
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2Icon
                      className={`h-3.5 w-3.5 ${
                        selectedFit === 'great' ? 'text-emerald-300' : 'text-emerald-600'
                      }`}
                    />
                    Great Fit
                  </span>
                  <span className={`text-[11px] ${selectedFit === 'great' ? 'text-white/80' : 'text-ink-400'}`}>
                    {greatFitCount}
                  </span>
                </button>

                <button
                  onClick={() => setSelectedFit('okay')}
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-left font-medium transition-colors ${
                    selectedFit === 'okay'
                      ? 'bg-scan text-white font-semibold shadow-xs'
                      : 'bg-paper text-ink-700 hover:bg-surface border border-line'
                  }`}
                >
                  <span>Comfortable</span>
                  <span className={`text-[11px] ${selectedFit === 'okay' ? 'text-white/80' : 'text-ink-400'}`}>
                    {okayFitCount}
                  </span>
                </button>
              </div>
            </div>

            {/* Shape Selector */}
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-wider text-ink-500 block mb-1.5">
                Frame Silhouette
              </label>
              <select
                value={selectedShape}
                onChange={(e) => setSelectedShape(e.target.value)}
                className="w-full rounded-xl border border-line bg-paper px-3 py-2 text-xs font-medium text-ink focus:outline-none focus:ring-2 focus:ring-scan/30"
              >
                <option value="all">All Shapes</option>
                <option value="square">Square</option>
                <option value="round">Round</option>
                <option value="rectangle">Rectangle</option>
                <option value="cat-eye">Cat-Eye</option>
                <option value="aviator">Aviator</option>
                <option value="geometric">Geometric</option>
                <option value="rimless">Rimless</option>
                <option value="oval">Oval</option>
              </select>
            </div>

            {/* Undertone Harmony Selector */}
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-wider text-ink-500 block mb-1.5">
                Colorway Harmony
              </label>
              <select
                value={selectedTone}
                onChange={(e) => setSelectedTone(e.target.value)}
                className="w-full rounded-xl border border-line bg-paper px-3 py-2 text-xs font-medium text-ink focus:outline-none focus:ring-2 focus:ring-scan/30"
              >
                <option value="all">All Color Harmonies</option>
                <option value="warm">Warm Complements</option>
                <option value="cool">Cool Complements</option>
                <option value="neutral">Neutral Universals</option>
              </select>
            </div>

            {/* Sort Dropdown */}
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-wider text-ink-500 block mb-1.5">
                Sort Results
              </label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="w-full rounded-xl border border-line bg-paper px-3 py-2 text-xs font-semibold text-ink focus:outline-none focus:ring-2 focus:ring-scan/30"
              >
                <option value="match">Highest Match Score</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="rating">Top Customer Rated</option>
              </select>
            </div>
          </div>

          {/* 3. Scoring Breakdown Transparency Info Card */}
          <div className="rounded-3xl border border-line bg-surface p-4 text-xs text-ink-600 shadow-2xs space-y-2.5">
            <div className="flex items-center gap-1.5 text-ink font-semibold text-[11px] uppercase tracking-wide">
              <InfoIcon className="h-3.5 w-3.5 text-scan" />
              <span>5-Dimension AI Scoring</span>
            </div>

            <p className="text-[11px] text-ink-500 leading-snug">
              Every pair is precision-scored against your 3D facial scan:
            </p>

            <div className="space-y-1.5 text-[11px]">
              <div className="flex items-center justify-between">
                <span>Face Shape Harmony</span>
                <span className="font-semibold text-ink">35%</span>
              </div>
              <div className="h-1 w-full rounded-full bg-paper overflow-hidden">
                <div className="h-full bg-scan rounded-full" style={{ width: '35%' }} />
              </div>

              <div className="flex items-center justify-between pt-1">
                <span>Dimensional Fit</span>
                <span className="font-semibold text-ink">25%</span>
              </div>
              <div className="h-1 w-full rounded-full bg-paper overflow-hidden">
                <div className="h-full bg-emerald-500 rounded-full" style={{ width: '25%' }} />
              </div>

              <div className="flex items-center justify-between pt-1">
                <span>Complexion & Undertone</span>
                <span className="font-semibold text-ink">20%</span>
              </div>
              <div className="h-1 w-full rounded-full bg-paper overflow-hidden">
                <div className="h-full bg-amber-500 rounded-full" style={{ width: '20%' }} />
              </div>

              <div className="flex items-center justify-between pt-1">
                <span>Customer Satisfaction</span>
                <span className="font-semibold text-ink">15%</span>
              </div>
              <div className="h-1 w-full rounded-full bg-paper overflow-hidden">
                <div className="h-full bg-blue-500 rounded-full" style={{ width: '15%' }} />
              </div>

              <div className="flex items-center justify-between pt-1">
                <span>Styling Balance</span>
                <span className="font-semibold text-ink">5%</span>
              </div>
              <div className="h-1 w-full rounded-full bg-paper overflow-hidden">
                <div className="h-full bg-purple-500 rounded-full" style={{ width: '5%' }} />
              </div>
            </div>
          </div>
        </aside>

        {/* ========================================================= */}
        {/* RIGHT COLUMN: CURATED PRODUCTS GRID                       */}
        {/* ========================================================= */}
        <main className="flex-1 min-w-0 w-full">
          {/* Top Banner on Right Column */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6 pb-4 border-b border-line">
            <div>
              <div className="flex items-center gap-2">
                <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-scan-700">
                  Curated For You
                </span>
              </div>
              <h1 className="mt-1 font-display text-2xl sm:text-3xl text-ink">
                Curated Optical Matches for Your{' '}
                <span className="capitalize text-scan-800">{profile.faceShape}</span> Face
              </h1>
              <p className="mt-1 text-xs text-ink-500">
                Showing {filteredRecommendations.length} of {recommendations.length} recommended frames
              </p>
            </div>

            {/* Active Filter Chips */}
            {hasActiveFilters && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {selectedFit !== 'all' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-scan-50 border border-scan/20 px-2.5 py-1 text-xs font-medium text-scan-800">
                    Fit: {selectedFit === 'great' ? 'Great Fit' : 'Comfortable'}
                    <button onClick={() => setSelectedFit('all')} className="hover:text-scan-900">
                      <XIcon className="h-3 w-3" />
                    </button>
                  </span>
                )}
                {selectedShape !== 'all' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-scan-50 border border-scan/20 px-2.5 py-1 text-xs font-medium text-scan-800 capitalize">
                    {selectedShape}
                    <button onClick={() => setSelectedShape('all')} className="hover:text-scan-900">
                      <XIcon className="h-3 w-3" />
                    </button>
                  </span>
                )}
                {selectedTone !== 'all' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-scan-50 border border-scan/20 px-2.5 py-1 text-xs font-medium text-scan-800 capitalize">
                    {selectedTone}
                    <button onClick={() => setSelectedTone('all')} className="hover:text-scan-900">
                      <XIcon className="h-3 w-3" />
                    </button>
                  </span>
                )}
                <button
                  onClick={resetFilters}
                  className="text-xs font-medium text-ink-500 hover:text-ink underline ml-1"
                >
                  Clear all
                </button>
              </div>
            )}
          </div>

          {/* Product Grid */}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {loading && (
              <div className="col-span-full py-20 text-center">
                <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-scan border-t-transparent" />
                <p className="mt-4 text-sm font-medium text-ink-600">
                  Calibrating optical geometry and finding your best matches…
                </p>
              </div>
            )}

            {error && (
              <div role="alert" className="col-span-full rounded-2xl bg-error-100 p-6 text-center text-sm text-error">
                <p className="font-semibold">Unable to load recommendations</p>
                <p className="mt-1 text-xs opacity-90">{error}</p>
                <button
                  className="mt-3 rounded-full bg-error px-4 py-1.5 text-xs font-semibold text-white hover:bg-error/90"
                  onClick={() => setRetry((v) => v + 1)}
                >
                  Retry Analysis
                </button>
              </div>
            )}

            {!loading && !error && filteredRecommendations.length === 0 && (
              <div className="col-span-full rounded-3xl border border-line bg-surface p-12 text-center">
                <GlassesIcon className="mx-auto h-8 w-8 text-ink-400" />
                <h3 className="mt-3 font-display text-lg text-ink">No frames match current filter criteria</h3>
                <p className="mt-1 text-xs text-ink-500">
                  Try resetting your fit or shape filters to view all recommendations.
                </p>
                <button
                  onClick={resetFilters}
                  className="mt-4 rounded-full bg-scan px-5 py-2 text-xs font-semibold text-white hover:bg-scan-700"
                >
                  Reset Filters
                </button>
              </div>
            )}

            {!loading &&
              !error &&
              filteredRecommendations.map((rec) => (
                <ProductCard
                  key={rec.product.id}
                  product={rec.product}
                  matchScore={rec.matchScore}
                  fitRating={rec.fitRating}
                  reasons={rec.reasons}
                  breakdown={rec.breakdown}
                  recommendedVariantId={rec.recommendedVariantId}
                  onTryOn={() => setTryOnProduct({ id: rec.product.id, name: rec.product.name, image: rec.product.image })}
                  onCompare={() => setComparingRec(rec)}
                />
              ))}
          </div>
        </main>
      </div>

      {/* Live Try-On Modal */}
      {tryOnProduct && (
        <TryOnModal
          productId={tryOnProduct.id}
          productName={tryOnProduct.name}
          image={tryOnProduct.image}
          onClose={() => setTryOnProduct(null)}
        />
      )}

      {/* Dimensional Comparison Modal */}
      {comparingRec && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl bg-surface p-6 shadow-lift border border-line text-left">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <div>
                <h3 className="font-display text-lg text-ink">Fit & Dimension Comparison</h3>
                <p className="text-xs text-ink-500">{comparingRec.product.name}</p>
              </div>
              <button
                onClick={() => setComparingRec(null)}
                className="rounded-full p-1.5 text-ink-500 hover:bg-paper"
              >
                <XIcon className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="rounded-2xl border border-line bg-paper p-4">
                <span className="text-[10px] uppercase font-semibold text-ink-400">Width Alignment</span>
                <div className="mt-2 flex items-center justify-between text-sm">
                  <div>
                    <p className="text-xs text-ink-500">Your Face Width</p>
                    <p className="font-mono font-semibold text-ink">{profile.measurements.faceWidthMm} mm</p>
                  </div>
                  <span className="text-xs font-bold text-scan-600">vs</span>
                  <div className="text-right">
                    <p className="text-xs text-ink-500">Frame Total Width</p>
                    <p className="font-mono font-semibold text-ink">{comparingRec.product.frameWidthMm} mm</p>
                  </div>
                </div>
                <div className="mt-3 rounded-lg bg-emerald-50 p-2 text-center text-xs font-medium text-emerald-800">
                  Delta: {comparingRec.product.frameWidthMm - profile.measurements.faceWidthMm > 0 ? '+' : ''}
                  {comparingRec.product.frameWidthMm - profile.measurements.faceWidthMm}mm ({comparingRec.fitRating} Fit)
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <p className="font-semibold text-ink">Why this frame was selected:</p>
                {comparingRec.reasons.map((r, i) => (
                  <div key={i} className="flex items-start gap-2 text-ink-600">
                    <CheckCircle2Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-scan" />
                    <span>{r}</span>
                  </div>
                ))}
              </div>
            </div>

            <button
              onClick={() => {
                const item = comparingRec;
                setComparingRec(null);
                setTryOnProduct({ id: item.product.id, name: item.product.name, image: item.product.image });
              }}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-scan px-5 py-3 text-xs font-semibold text-white hover:bg-scan-700"
            >
              <GlassesIcon className="h-4 w-4" />
              Launch Live Try-On
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
