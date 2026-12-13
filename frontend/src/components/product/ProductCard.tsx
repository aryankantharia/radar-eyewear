import { useState } from 'react';
import { Link } from '../../navigation';
import { StarIcon, GlassesIcon, ChevronDownIcon, ChevronUpIcon, CheckCircle2Icon, RulerIcon } from 'lucide-react';
import type { Product } from '../../types/product';
import type { FitRating } from '../../utils/recommendationEngine';
import { MatchScoreBadge } from './MatchScoreBadge';
import { FitBadge } from './FitBadge';
import { formatInr } from '../../utils/currency';

interface ScoreBreakdown {
  shape: number;
  fit: number;
  colour: number;
  history: number;
  popularity: number;
}

interface ProductCardProps {
  product: Product;
  matchScore?: number;
  fitRating?: FitRating;
  reasons?: string[];
  breakdown?: ScoreBreakdown;
  recommendedVariantId?: string;
  onTryOn?: () => void;
  onCompare?: () => void;
}

export function ProductCard({
  product,
  matchScore,
  fitRating,
  reasons,
  breakdown,
  recommendedVariantId,
  onTryOn,
  onCompare
}: ProductCardProps) {
  const [showBreakdown, setShowBreakdown] = useState(false);

  // Identify recommended variant if available
  const recVariant = product.variants.find((v) => v.id === recommendedVariantId) || product.variants[0];

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-3xl border border-line bg-surface transition-all duration-200 hover:shadow-lift">
      <div className="relative aspect-square w-full overflow-hidden bg-[#F4EFE6]">
        {matchScore !== undefined && (
          <div className="absolute left-3 top-3 z-10">
            <MatchScoreBadge score={matchScore} />
          </div>
        )}

        <Link to={`/product/${product.id}`} aria-label={`View ${product.name}`}>
          <img
            src={product.image}
            alt={`${product.name} eyeglasses, ${product.shape} shape`}
            className="h-full w-full object-contain p-6 transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.04]"
            loading="lazy"
          />
        </Link>

        {onTryOn && (
          <button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onTryOn();
            }}
            className="absolute right-3 top-3 z-10 flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-scan-700 shadow-soft transition-colors duration-150 hover:bg-scan hover:text-white"
          >
            <GlassesIcon className="h-3.5 w-3.5" />
            Try on
          </button>
        )}

        {fitRating && (
          <div className="absolute bottom-3 left-3 z-10">
            <FitBadge rating={fitRating} />
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
              {product.brand}
            </p>
            <h3 className="mt-0.5 text-sm font-semibold text-ink">
              <Link to={`/product/${product.id}`} className="hover:text-scan-700">
                {product.name}
              </Link>
            </h3>
          </div>
          <div className="flex shrink-0 items-center gap-1 pt-0.5 text-xs font-medium text-ink-600">
            <StarIcon className="h-3.5 w-3.5 fill-warning text-warning" />
            <span>{product.rating}</span>
          </div>
        </div>

        {/* Highlight reasons & badges */}
        {reasons && reasons.length > 0 && (
          <div className="mt-2.5 space-y-1.5">
            <p className="line-clamp-2 text-xs text-ink-600 leading-relaxed font-normal">
              {reasons[0]}
            </p>
            {reasons.length > 1 && !showBreakdown && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowBreakdown(true)}
                  className="flex items-center gap-1 text-[11px] font-medium text-scan-700 hover:underline"
                >
                  <span>Why this matches</span>
                  <ChevronDownIcon className="h-3 w-3" />
                </button>
                {onCompare && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onCompare();
                    }}
                    className="flex items-center gap-1 text-[11px] font-medium text-ink-500 hover:text-ink hover:underline"
                  >
                    <RulerIcon className="h-3 w-3" />
                    <span>Compare</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Detailed Match Breakdown Drawer */}
        {showBreakdown && (
          <div className="mt-3 rounded-2xl border border-scan/20 bg-scan-50/50 p-3 text-xs text-ink-700">
            <div className="flex items-center justify-between pb-1.5 border-b border-scan/10">
              <span className="font-semibold text-scan-800 text-[11px] uppercase tracking-wider">
                Optical Fit Match
              </span>
              <button
                type="button"
                onClick={() => setShowBreakdown(false)}
                className="text-ink-400 hover:text-ink"
              >
                <ChevronUpIcon className="h-3.5 w-3.5" />
              </button>
            </div>

            <ul className="mt-2 space-y-1 text-[11px]">
              {reasons?.map((reason, idx) => (
                <li key={idx} className="flex items-start gap-1.5 text-ink-600">
                  <CheckCircle2Icon className="mt-0.5 h-3 w-3 shrink-0 text-scan-600" />
                  <span>{reason}</span>
                </li>
              ))}
            </ul>

            {breakdown && (
              <div className="mt-2.5 pt-2 border-t border-scan/10 grid grid-cols-3 gap-1.5 text-center text-[10px]">
                <div className="rounded-lg bg-white/70 p-1">
                  <span className="text-ink-400 block">Shape</span>
                  <span className="font-semibold text-ink">{Math.round(breakdown.shape)}/35</span>
                </div>
                <div className="rounded-lg bg-white/70 p-1">
                  <span className="text-ink-400 block">Fit</span>
                  <span className="font-semibold text-ink">{Math.round(breakdown.fit)}/25</span>
                </div>
                <div className="rounded-lg bg-white/70 p-1">
                  <span className="text-ink-400 block">Colour</span>
                  <span className="font-semibold text-ink">{Math.round(breakdown.colour)}/20</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Recommended Finish indicator if specified */}
        {recVariant && (
          <div className="mt-3 flex items-center gap-1.5 text-[11px] text-ink-500">
            <span className="text-[10px] uppercase font-semibold text-ink-400">Recommended:</span>
            <span
              className="h-2.5 w-2.5 rounded-full border border-black/10"
              style={{ backgroundColor: recVariant.colorHex }}
            />
            <span className="font-medium text-ink">{recVariant.colorName}</span>
          </div>
        )}

        <div className="mt-auto flex items-center justify-between pt-4 border-t border-line/60">
          <div>
            <span className="text-base font-semibold text-ink">{formatInr(product.price)}</span>
            <span className="block text-[10px] text-ink-400 font-mono">{product.frameWidthMm}mm frame</span>
          </div>
          <div className="flex items-center gap-1">
            {product.variants.slice(0, 3).map((v) => (
              <span
                key={v.id}
                className={`h-4 w-4 rounded-full border transition-transform ${
                  v.id === recommendedVariantId
                    ? 'ring-2 ring-scan ring-offset-1 scale-110'
                    : 'border-black/10'
                }`}
                style={{ backgroundColor: v.colorHex }}
                title={`${v.colorName} (${v.colorTone})`}
              />
            ))}
          </div>
        </div>
      </div>
    </article>
  );
}
