import { useEffect, useState } from 'react';
import { Link } from '../navigation';
import { useFaceProfile } from '../contexts/FaceProfileContext';
import {
  ScanFaceIcon,
  SparklesIcon,
  ShieldCheckIcon,
  ArrowRightIcon,
  CheckCircle2Icon,
  GlassesIcon,
  CompassIcon,
  EyeIcon,
  LayersIcon,
  ZapIcon
} from 'lucide-react';
import type { Product } from '../types/product';
import { fetchFeatured, fetchTrending } from '../utils/api';
import { ProductCard } from '../components/product/ProductCard';
import { TryOnModal } from '../components/tryon/TryOnModal';

interface ShapeTile {
  shape: string;
  label: string;
  image: string;
  suitability: string;
}

const SHAPE_TILES: ShapeTile[] = [
  {
    shape: 'round',
    label: 'Round',
    image: '/models/glasses/previews/round.png',
    suitability: 'Softens square & angular jaws'
  },
  {
    shape: 'square',
    label: 'Square',
    image: '/models/glasses/previews/square.png',
    suitability: 'Adds structure to soft curves'
  },
  {
    shape: 'cat-eye',
    label: 'Cat-Eye',
    image: '/models/glasses/previews/cat-eye.png',
    suitability: 'Lifts cheekbones & accents brows'
  },
  {
    shape: 'aviator',
    label: 'Aviator',
    image: '/models/glasses/previews/aviator.png',
    suitability: 'Teardrop balance for tall faces'
  },
  {
    shape: 'geometric',
    label: 'Geometric',
    image: '/models/glasses/previews/geometric.png',
    suitability: 'Modern architectural statement'
  },
  {
    shape: 'rimless',
    label: 'Rimless',
    image: '/models/glasses/previews/rimless.png',
    suitability: 'Ultralight minimalist profile'
  },
  {
    shape: 'oval',
    label: 'Oval',
    image: '/models/glasses/previews/oval.png',
    suitability: 'Harmonious universal symmetry'
  },
  {
    shape: 'rectangle',
    label: 'Rectangle',
    image: '/models/glasses/previews/rectangle.png',
    suitability: 'Classic definition for oval & round'
  }
];

export function Home() {
  const { hasProfile } = useFaceProfile();
  const [featured, setFeatured] = useState<Product[]>([]);
  const [trending, setTrending] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  // Home-level Try-On Modal trigger
  const [tryOnProduct, setTryOnProduct] = useState<{ id?: string; name: string; image: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    setLoading(true);
    Promise.all([fetchFeatured(), fetchTrending()])
      .then(([f, t]) => {
        if (cancelled) return;
        setFeatured(f);
        setTrending(t);
        setLoading(false);
      })
      .catch((e: Error) => {
        if (!cancelled) {
          setError(e.message);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [retry]);

  return (
    <div className="w-full">
      {error && (
        <div
          role="alert"
          className="mx-auto mt-4 max-w-7xl rounded-2xl bg-error-100 p-4 text-sm text-error"
        >
          {error}{' '}
          <button className="underline font-semibold" onClick={() => setRetry((v) => v + 1)}>
            Retry loading products
          </button>
        </div>
      )}

      {/* ========================================================= */}
      {/* 1. HERO SECTION                                           */}
      {/* ========================================================= */}
      <section className="relative overflow-hidden bg-gradient-to-b from-paper via-surface to-paper pt-8 pb-16 sm:pt-12 sm:pb-24 lg:pt-16 lg:pb-28">
        {/* Subtle Ambient Radial Glow */}
        <div className="pointer-events-none absolute -top-40 right-1/4 h-96 w-96 rounded-full bg-scan/10 blur-3xl" />
        <div className="pointer-events-none absolute top-1/2 left-0 h-80 w-80 rounded-full bg-primary/5 blur-3xl" />

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
            {/* Left Column: Hero Editorial */}
            <div className="lg:col-span-7 hero-enter">
              {/* Badge */}
              <div className="inline-flex items-center gap-2 rounded-full border border-scan/20 bg-scan-50/90 px-3.5 py-1.5 text-xs font-semibold text-scan-800 shadow-2xs">
                <SparklesIcon className="h-3.5 w-3.5 text-scan" />
                <span>On-Device Face Scan • Live 3D Try-On</span>
              </div>

              {/* Headline */}
              <h1 className="mt-5 font-display text-4xl sm:text-6xl lg:text-7xl leading-[1.04] tracking-tight text-ink font-semibold">
                Find your fit, <span className="italic font-normal text-scan">before</span> you order.
              </h1>

              {/* Subheading */}
              <p className="mt-6 max-w-xl text-base sm:text-lg text-ink-600 leading-relaxed">
                Radar maps 478 facial landmarks directly in your browser. Compare frame
                silhouettes with explainable rule-based scoring, estimated width proportions,
                and an interactive 3D virtual try-on preview.
              </p>

              {/* Action Buttons */}
              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  to={hasProfile ? '/recommendations' : '/scan'}
                  className="group inline-flex h-12 items-center justify-center gap-2.5 whitespace-nowrap rounded-full bg-scan px-6 text-sm font-semibold text-white shadow-lift transition-all duration-200 hover:bg-scan-700 hover:shadow-xl hover:-translate-y-0.5"
                >
                  <ScanFaceIcon className="h-4 w-4 transition-transform group-hover:scale-110" />
                  <span>{hasProfile ? 'See my matches' : 'Scan my face'}</span>
                </Link>

                <Link
                  to="/try-on"
                  className="inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-line bg-surface px-6 text-sm font-semibold text-ink shadow-2xs transition-all duration-200 hover:bg-paper hover:border-ink/20"
                >
                  <GlassesIcon className="h-4 w-4 text-scan" />
                  <span>3D Try-On</span>
                </Link>

                <Link
                  to="/shop"
                  className="inline-flex h-12 items-center justify-center gap-1.5 whitespace-nowrap px-3 text-sm font-semibold text-ink-700 transition-colors hover:text-ink"
                >
                  <span>Browse all frames</span>
                  <ArrowRightIcon className="h-4 w-4 text-ink-500" />
                </Link>
              </div>

              {/* Privacy Trust Micro-Notice */}
              <div className="mt-7 flex flex-wrap items-center gap-4 text-xs text-ink-500">
                <Link
                  to="/privacy"
                  className="inline-flex items-center gap-2 transition-colors hover:text-ink hover:underline"
                >
                  <ShieldCheckIcon className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>100% On-Device WASM • Camera video never leaves your browser</span>
                </Link>
              </div>
            </div>

            {/* Right Column: Interactive Visual Showcase */}
            <div className="relative lg:col-span-5 hero-enter">
              {/* Outer decorative card */}
              <div className="relative mx-auto max-w-md lg:max-w-none">
                {/* Main Portrait Card */}
                <div className="relative aspect-[4/5] w-full overflow-hidden rounded-3xl border border-line/60 bg-[#EFE6D8] shadow-lift">
                  <img
                    src="/hero-eyewear.jpg"
                    alt="Olive green round acetate frame on a minimalist pedestal"
                    className="h-full w-full object-cover"
                  />
                  {/* Subtle inner gradient shadow */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-black/10 pointer-events-none" />
                </div>

                {/* Floating Real-Time AI Match Card */}
                <div className="absolute -bottom-6 -left-4 sm:-bottom-8 sm:-left-6 max-w-[270px] rounded-2xl border border-line/80 bg-surface/95 p-4 shadow-lift backdrop-blur-md animate-in fade-in slide-in-from-bottom-3 duration-500">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-scan-700">
                      AI Stylist Match
                    </span>
                    <span className="rounded-full bg-emerald-100 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                      96% Match
                    </span>
                  </div>
                  <p className="mt-1.5 font-display text-lg text-ink font-semibold leading-tight">
                    Harper Round
                  </p>
                  <p className="mt-1 text-xs text-ink-600 leading-snug">
                    Tortoise finish mirrors warm undertones and softens structured facial contours.
                  </p>
                  <div className="mt-2.5 flex items-center gap-1.5 text-[10px] text-ink-500">
                    <CheckCircle2Icon className="h-3 w-3 text-scan" />
                    <span>132mm frame width • Example match</span>
                  </div>
                </div>

                {/* Floating Live 3D Badge on Upper Right */}
                <div className="absolute -top-4 -right-2 sm:-top-5 sm:-right-4 rounded-full border border-white/40 bg-black/75 px-3.5 py-1.5 text-white shadow-lift backdrop-blur-md flex items-center gap-2">
                  <span className="flex h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-[11px] font-semibold tracking-wide">60 FPS 3D AR Mirror</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 2. STATS & ARCHITECTURE BAR                               */}
      {/* ========================================================= */}
      <section className="border-y border-line bg-surface py-7">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 gap-6 md:grid-cols-4 text-center">
            <div className="space-y-1">
              <p className="font-display text-2xl sm:text-3xl font-semibold text-scan">478</p>
              <p className="text-xs font-medium text-ink-600">3D Cranial Landmarks</p>
            </div>
            <div className="space-y-1">
              <p className="font-display text-2xl sm:text-3xl font-semibold text-scan">60 FPS</p>
              <p className="text-xs font-medium text-ink-600">Live Browser Preview</p>
            </div>
            <div className="space-y-1">
              <p className="font-display text-2xl sm:text-3xl font-semibold text-scan">100%</p>
              <p className="text-xs font-medium text-ink-600">On-Device Browser Privacy</p>
            </div>
            <div className="space-y-1">
              <p className="font-display text-2xl sm:text-3xl font-semibold text-scan">5-D</p>
              <p className="text-xs font-medium text-ink-600">Explainable Fit Scoring</p>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 3. SHOP BY SILHOUETTE (All 8 Frame Shapes)                */}
      {/* ========================================================= */}
      <section className="bg-paper py-16 sm:py-20 border-b border-line">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-scan-700">
                Silhouettes & Harmony
              </span>
              <h2 className="mt-1 font-display text-3xl sm:text-4xl text-ink font-semibold">
                Shop by shape
              </h2>
              <p className="mt-1 text-sm text-ink-500">
                Select your preferred geometry, or let our facial scan automatically calculate your optimal match.
              </p>
            </div>
            <Link
              to="/shop"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-scan-700 hover:text-scan-900 transition-colors"
            >
              <span>View all shapes</span>
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-4">
            {SHAPE_TILES.map((tile) => (
              <Link
                key={tile.shape}
                to={`/shop?shape=${tile.shape}`}
                className="group relative flex flex-col justify-between rounded-3xl border border-line bg-surface p-5 transition-all duration-300 hover:border-scan/40 hover:shadow-soft hover:-translate-y-1"
              >
                <div className="flex h-28 sm:h-32 w-full items-center justify-center rounded-2xl bg-[#F4EFE6] p-3 overflow-hidden">
                  <img
                    src={tile.image}
                    alt={`${tile.label} frames`}
                    className="max-h-full max-w-full object-contain mix-blend-multiply transition-transform duration-300 ease-out group-hover:scale-108"
                  />
                </div>
                <div className="mt-4 pt-3 border-t border-line/50 text-left">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-ink">{tile.label}</span>
                    <ArrowRightIcon className="h-3.5 w-3.5 text-ink-400 transition-transform group-hover:translate-x-1 group-hover:text-scan" />
                  </div>
                  <p className="mt-0.5 text-[11px] text-ink-500 leading-tight">
                    {tile.suitability}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 4. FEATURED FRAMES (With Instant Try-On)                  */}
      {/* ========================================================= */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-scan-700">
                Curated Collection
              </span>
              <h2 className="mt-1 font-display text-3xl sm:text-4xl text-ink font-semibold">
                Featured frames
              </h2>
              <p className="mt-1 text-sm text-ink-500">
                Popular frames selected for everyday comfort and balanced proportions.
              </p>
            </div>
            <Link
              to="/shop"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-scan-700 hover:text-scan-900 transition-colors"
            >
              <span>Shop all frames</span>
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {loading
              ? Array.from({ length: 4 }).map((_, i) => <CardSkeleton key={i} />)
              : featured.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    onTryOn={() => setTryOnProduct({ id: p.id, name: p.name, image: p.image })}
                  />
                ))}
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 5. HOW IT WORKS (3-Step Optical Lab)                      */}
      {/* ========================================================= */}
      <section className="border-t border-line bg-paper py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="text-xs font-bold uppercase tracking-widest text-scan-700">
              The Optical Algorithm
            </span>
            <h2 className="mt-1 font-display text-3xl sm:text-4xl text-ink font-semibold">
              Precision fit in three intuitive steps.
            </h2>
            <p className="mt-2 text-sm text-ink-600">
              No guessing sizes. No returns. Optical clarity backed by on-device computer vision.
            </p>
          </div>

          <div className="mt-10 grid gap-8 sm:grid-cols-3">
            {[
              {
                num: '01',
                title: 'Live 3D Face Mapping',
                desc: 'Scan privately in seconds. Radar calculates your interpupillary distance (IPD), temple width, and face silhouette.',
                icon: ScanFaceIcon
              },
              {
                num: '02',
                title: '5-Dimension Scoring',
                desc: 'Every catalogue frame is evaluated across shape harmony, dimensional fit, undertone complement, and popularity.',
                icon: CompassIcon
              },
              {
                num: '03',
                title: 'Photorealistic Live AR Try-On',
                desc: 'Preview frames with true 3D temple arms, ambient skin shadows, and anti-reflective lens coatings at 60 FPS.',
                icon: GlassesIcon
              }
            ].map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.num}
                  className="rounded-3xl border border-line bg-surface p-6 shadow-xs flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-display text-3xl font-bold text-scan-700">
                        {step.num}
                      </span>
                      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-scan-50 text-scan-700 border border-scan/20">
                        <Icon className="h-5 w-5" />
                      </span>
                    </div>
                    <h3 className="mt-4 font-display text-lg font-semibold text-ink">{step.title}</h3>
                    <p className="mt-2 text-xs sm:text-sm text-ink-600 leading-relaxed font-normal">
                      {step.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 6. TRENDING NOW                                           */}
      {/* ========================================================= */}
      <section className="py-16 sm:py-20 border-t border-line bg-surface">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-scan-700">
                Community Favorites
              </span>
              <h2 className="mt-1 font-display text-3xl sm:text-4xl text-ink font-semibold">
                Trending now
              </h2>
              <p className="mt-1 text-sm text-ink-500">
                Top-rated eyewear chosen by verified buyers this season.
              </p>
            </div>
            <Link
              to="/shop"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-scan-700 hover:text-scan-900 transition-colors"
            >
              <span>View all trending</span>
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {loading
              ? Array.from({ length: 4 }).map((_, i) => <CardSkeleton key={i} />)
              : trending
                  .slice(0, 4)
                  .map((p) => (
                    <ProductCard
                      key={p.id}
                      product={p}
                      onTryOn={() => setTryOnProduct({ id: p.id, name: p.name, image: p.image })}
                    />
                  ))}
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 7. LUXURY CRAFTSMANSHIP & OPTICAL INTEGRITY                */}
      {/* ========================================================= */}
      <section className="border-t border-line bg-paper py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-3xl border border-line bg-surface p-6 shadow-2xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-scan-50 text-scan-700 border border-scan/20">
                <LayersIcon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-base font-semibold text-ink">
                Plant-Based Acetate
              </h3>
              <p className="mt-1.5 text-xs text-ink-500 leading-relaxed">
                Hand-cut cotton-based cellulose acetate cured for durability, lightweight ergonomics, and deep lustrous finishes.
              </p>
            </div>

            <div className="rounded-3xl border border-line bg-surface p-6 shadow-2xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-scan-50 text-scan-700 border border-scan/20">
                <ZapIcon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-base font-semibold text-ink">
                Lightweight Titanium & Steel
              </h3>
              <p className="mt-1.5 text-xs text-ink-500 leading-relaxed">
                Corrosion-free, hypoallergenic metallic temples with precision five-barrel hinges built for a lifetime of daily wear.
              </p>
            </div>

            <div className="rounded-3xl border border-line bg-surface p-6 shadow-2xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-scan-50 text-scan-700 border border-scan/20">
                <EyeIcon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-base font-semibold text-ink">
                UV400 & Anti-Scratch Lenses
              </h3>
              <p className="mt-1.5 text-xs text-ink-500 leading-relaxed">
                Custom-edged with oleophobic anti-scratch coatings, 100% UV400 defense, and optional blue-light filtering.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 8. BOTTOM HERO CTA                                        */}
      {/* ========================================================= */}
      <section className="relative overflow-hidden bg-gradient-to-br from-scan-900 via-scan to-scan-800 py-16 sm:py-24 text-white">
        {/* Subtle decorative concentric rings */}
        <div className="pointer-events-none absolute -bottom-24 -right-24 h-96 w-96 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -bottom-36 -right-36 h-[32rem] w-[32rem] rounded-full border border-white/5" />

        <div className="relative mx-auto max-w-3xl px-4 text-center sm:px-6 lg:px-8">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-md">
            <SparklesIcon className="h-3.5 w-3.5" />
            <span>Informed Frame Selection</span>
          </div>

          <h2 className="mt-4 font-display text-3xl sm:text-5xl font-semibold tracking-tight text-white leading-tight">
            Stop guessing what suits your face.
          </h2>

          <p className="mt-4 text-sm sm:text-base text-white/80 max-w-xl mx-auto leading-relaxed">
            An on-device facial scan, transparent rule-based compatibility reasons, and a live 3D virtual try-on preview.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/scan"
              className="inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-white px-6 text-sm font-semibold text-scan-900 shadow-lift transition-all hover:bg-white/95 hover:scale-105"
            >
              <ScanFaceIcon className="h-4 w-4" />
              <span>Start my scan</span>
            </Link>

            <Link
              to="/shop"
              className="inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-white/30 bg-white/10 px-6 text-sm font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/20"
            >
              <span>Explore collection</span>
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Live Try-On Modal */}
      {tryOnProduct && (
        <TryOnModal
          productId={tryOnProduct.id}
          productName={tryOnProduct.name}
          image={tryOnProduct.image}
          onClose={() => setTryOnProduct(null)}
        />
      )}
    </div>
  );
}

function CardSkeleton() {
  return (
    <div className="animate-pulse overflow-hidden rounded-3xl border border-line bg-surface">
      <div className="aspect-square w-full bg-ink/5" />
      <div className="space-y-2 p-5">
        <div className="h-3 w-1/2 rounded bg-ink/5" />
        <div className="h-3 w-3/4 rounded bg-ink/5" />
      </div>
    </div>
  );
}
