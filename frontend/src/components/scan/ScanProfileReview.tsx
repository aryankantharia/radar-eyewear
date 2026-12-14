import { useState } from 'react';
import {
  PencilIcon,
  CheckIcon,
  GlassesIcon,
  RulerIcon,
  PaletteIcon,
  CompassIcon,
  LayersIcon,
  ArrowRightIcon,
  ShieldCheckIcon,
  RefreshCwIcon,
  SlidersHorizontalIcon
} from 'lucide-react';
import type { FaceShape, FaceSizeCategory, SkinUndertone } from '../../types/faceProfile';
import type { FaceAnalysisResult } from '../../utils/faceAnalysis';
import { MONK_SCALE } from '../../data/monkScale';
import { FACE_SHAPE_GUIDANCE } from '../../utils/faceShapeCompatibility';

const SHAPE_OPTIONS: FaceShape[] = ['oval', 'round', 'square', 'heart', 'diamond', 'oblong'];

interface ScanProfileReviewProps {
  result: FaceAnalysisResult;
  method: 'scan' | 'manual';
  onConfirm: (edited: FaceAnalysisResult) => void;
  onRescan?: () => void;
}

export function ScanProfileReview({
  result,
  method,
  onConfirm,
  onRescan
}: ScanProfileReviewProps) {
  const [editing, setEditing] = useState(false);
  const [shape, setShape] = useState<FaceShape>(result.faceShape);
  const [size, setSize] = useState<FaceSizeCategory>(result.sizeCategory);
  const [undertone, setUndertone] = useState<SkinUndertone>(result.undertone);
  const [monkTone, setMonkTone] = useState(result.monkTone);

  const monkColor = MONK_SCALE.find((m) => m.level === monkTone)?.hex ?? '#D7BD96';
  const guidance = FACE_SHAPE_GUIDANCE[shape] || { bestShapes: [], reason: '' };

  const handleConfirm = () => {
    const width = { narrow: 124, medium: 136, wide: 148 }[size];
    onConfirm({
      ...result,
      faceShape: shape,
      sizeCategory: size,
      undertone,
      monkTone,
      measurements:
        size === result.sizeCategory
          ? result.measurements
          : { ...result.measurements, faceWidthMm: width }
    });
  };

  const confidencePct = Math.round((result.faceShapeConfidence || 0.9) * 100);

  return (
    <div className="w-full">
      {/* Page Header */}
      <div className="text-center sm:text-left mb-6 sm:mb-8">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-scan/20 bg-scan-50 px-3 py-1 text-xs font-semibold text-scan-800 shadow-2xs">
          <CheckIcon className="h-3.5 w-3.5 text-scan" />
          <span>{method === 'scan' ? 'Face Scan Complete' : 'Profile Created'}</span>
        </div>
        <h1 className="mt-2.5 font-display text-3xl sm:text-4xl text-ink font-semibold tracking-tight">
          Your Face Profile
        </h1>
        <p className="mt-2 max-w-2xl text-xs sm:text-sm text-ink-600 leading-relaxed">
          {method === 'scan'
            ? 'Review your derived facial proportions and optional Monk colour guidance. Estimates use relative image geometry scaled to a 63 mm average IPD baseline and can be adjusted below.'
            : 'Here is what you entered. You can adjust any measurements or color details below.'}
        </p>
      </div>

      {/* Main 2-Column Dashboard Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ========================================================= */}
        {/* LEFT COLUMN: MEASUREMENTS & OPTICAL GEOMETRY (7 cols)    */}
        {/* ========================================================= */}
        <div className="lg:col-span-7 space-y-5">
          <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-xs">
            {/* Card Header Bar */}
            <div className="flex items-center justify-between border-b border-line bg-paper/60 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-ink-700">
                  Optical Dimensions & Harmony
                </span>
              </div>
              <button
                onClick={() => setEditing((v) => !v)}
                className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  editing
                    ? 'border-scan bg-scan text-white shadow-2xs'
                    : 'border-line bg-surface text-scan-700 hover:bg-scan-50'
                }`}
              >
                {editing ? <CheckIcon className="h-3.5 w-3.5" /> : <PencilIcon className="h-3.5 w-3.5" />}
                <span>{editing ? 'Done Editing' : 'Fine-Tune'}</span>
              </button>
            </div>

            {!editing ? (
              <div className="p-5 space-y-4">
                {/* Top 2 Highlight Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* Face Shape Card */}
                  <div className="rounded-2xl border border-scan/20 bg-scan-50/70 p-4">
                    <div className="flex items-center justify-between text-xs font-medium text-scan-700">
                      <div className="flex items-center gap-1.5">
                        <CompassIcon className="h-3.5 w-3.5" />
                        <span>Face Shape</span>
                      </div>
                      <span className="rounded-md bg-white px-1.5 py-0.5 text-[10px] font-bold text-scan-800 shadow-2xs">
                        {confidencePct}% Confidence
                      </span>
                    </div>
                    <p className="mt-2 font-display text-2xl capitalize text-ink font-semibold">
                      {shape}
                    </p>
                    <p className="mt-1 text-xs text-ink-600 leading-snug">
                      {shape === 'square' && 'Prominent angular jaw with balanced forehead.'}
                      {shape === 'round' && 'Soft, curved jawline with proportional width.'}
                      {shape === 'oval' && 'Harmonious symmetry with gently curved contour.'}
                      {shape === 'heart' && 'Broader brow gracefully tapering to a pointed chin.'}
                      {shape === 'diamond' && 'Sculpted cheekbones with tapered forehead and chin.'}
                      {shape === 'oblong' && 'Elongated facial contour with clean vertical balance.'}
                    </p>
                  </div>

                  {/* Color & Complexion Card */}
                  <div className="rounded-2xl border border-amber-200/60 bg-amber-50/50 p-4">
                    <div className="flex items-center justify-between text-xs font-medium text-amber-800">
                      <div className="flex items-center gap-1.5">
                        <PaletteIcon className="h-3.5 w-3.5" />
                        <span>Color & Complexion</span>
                      </div>
                      <span className="text-[10px] uppercase font-bold text-amber-700">
                        {undertone}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <span
                        className="h-6 w-6 rounded-full border border-black/15 shadow-2xs shrink-0"
                        style={{ backgroundColor: monkColor }}
                      />
                      <p className="font-semibold text-sm capitalize text-ink">
                        {undertone} • Monk {monkTone}
                      </p>
                    </div>
                    <p className="mt-1.5 text-xs text-ink-600 leading-snug">
                      {undertone === 'warm' && 'Harmonizes with gold, tortoise, amber & warm olive.'}
                      {undertone === 'cool' && 'Complements silver, gunmetal, jet black & deep berry.'}
                      {undertone === 'neutral' && 'Pairs effortlessly with all metal and acetate hues.'}
                    </p>
                  </div>
                </div>

                {/* Computed Facial Measurements Box */}
                <div className="rounded-2xl border border-line bg-paper/60 p-4">
                  <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-ink-500 mb-3">
                    <div className="flex items-center gap-1.5">
                      <RulerIcon className="h-3.5 w-3.5 text-scan" />
                      <span>Computed Facial Measurements</span>
                    </div>
                    <span className="text-[10px] text-ink-400 font-mono">Relative (63 mm avg. IPD)</span>
                  </div>

                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="rounded-xl border border-line/60 bg-surface p-3 shadow-2xs">
                      <span className="text-[10px] uppercase font-semibold text-ink-400 block">
                        Face Width
                      </span>
                      <p className="mt-1 font-mono text-base font-bold text-ink">
                        {result.measurements.faceWidthMm} mm
                      </p>
                      <span className="mt-1 inline-block rounded-md bg-scan-50 px-1.5 py-0.5 text-[10px] capitalize text-scan-700 font-semibold">
                        {size} fit
                      </span>
                    </div>

                    <div className="rounded-xl border border-line/60 bg-surface p-3 shadow-2xs">
                      <span className="text-[10px] uppercase font-semibold text-ink-400 block">
                        Interpupillary (IPD)
                      </span>
                      <p className="mt-1 font-mono text-base font-bold text-ink">
                        {result.measurements.pupillaryDistanceMm} mm
                      </p>
                      <span className="mt-1 inline-block text-[10px] text-ink-500 font-medium">
                        Standard IPD
                      </span>
                    </div>

                    <div className="rounded-xl border border-line/60 bg-surface p-3 shadow-2xs">
                      <span className="text-[10px] uppercase font-semibold text-ink-400 block">
                        Face Height
                      </span>
                      <p className="mt-1 font-mono text-base font-bold text-ink">
                        {result.measurements.faceHeightMm} mm
                      </p>
                      <span className="mt-1 inline-block text-[10px] text-ink-500 font-medium">
                        Ratio {(result.measurements.faceHeightMm / (result.measurements.faceWidthMm || 1)).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* Fine-Tune Interactive Form */
              <div className="p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold uppercase tracking-wide text-ink-500 block mb-1.5">
                      Face Shape
                    </label>
                    <select
                      value={shape}
                      onChange={(e) => setShape(e.target.value as FaceShape)}
                      className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-xs sm:text-sm capitalize font-medium text-ink focus:outline-none focus:ring-2 focus:ring-scan/40"
                    >
                      {SHAPE_OPTIONS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold uppercase tracking-wide text-ink-500 block mb-1.5">
                      Size Category
                    </label>
                    <select
                      value={size}
                      onChange={(e) => setSize(e.target.value as FaceSizeCategory)}
                      className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-xs sm:text-sm capitalize font-medium text-ink focus:outline-none focus:ring-2 focus:ring-scan/40"
                    >
                      {(['narrow', 'medium', 'wide'] as FaceSizeCategory[]).map((s) => (
                        <option key={s} value={s}>
                          {s} ({s === 'narrow' ? '< 130mm' : s === 'medium' ? '130 - 142mm' : '> 142mm'})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-line/60">
                  <div>
                    <label className="text-xs font-semibold uppercase tracking-wide text-ink-500 block mb-1.5">
                      Undertone
                    </label>
                    <select
                      value={undertone}
                      onChange={(e) => setUndertone(e.target.value as SkinUndertone)}
                      className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-xs sm:text-sm capitalize font-medium text-ink focus:outline-none focus:ring-2 focus:ring-scan/40"
                    >
                      {(['warm', 'neutral', 'cool'] as SkinUndertone[]).map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold uppercase tracking-wide text-ink-500 block mb-1.5">
                      Monk Skin Tone Scale
                    </label>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {MONK_SCALE.map((tone) => (
                        <button
                          type="button"
                          key={tone.level}
                          onClick={() => setMonkTone(tone.level)}
                          className={`h-7 w-7 rounded-full border-2 transition-transform ${
                            monkTone === tone.level
                              ? 'scale-110 border-scan shadow-xs ring-2 ring-scan/30'
                              : 'border-transparent hover:scale-105'
                          }`}
                          style={{ backgroundColor: tone.hex }}
                          aria-label={tone.label}
                          aria-pressed={monkTone === tone.level}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ========================================================= */}
        {/* RIGHT COLUMN: STYLING STRATEGY & PRIMARY ACTION (5 cols) */}
        {/* ========================================================= */}
        <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-24">
          {/* Styling Advice Card */}
          <div className="rounded-3xl border border-scan/20 bg-gradient-to-br from-scan-50/80 via-surface to-paper p-5 shadow-xs">
            <div className="flex items-center gap-2 font-semibold text-scan-800 text-xs">
              <LayersIcon className="h-4 w-4 text-scan" />
              <span>Styling Advice for {shape.toUpperCase()} Faces:</span>
            </div>

            <p className="mt-2.5 text-xs sm:text-sm text-ink-700 leading-relaxed font-normal">
              {guidance.reason}.
            </p>

            {/* Recommended Silhouettes Tags */}
            <div className="mt-4 pt-3.5 border-t border-scan/15">
              <span className="text-[10px] font-bold uppercase tracking-wider text-scan-700 block mb-2">
                Flattering Silhouettes
              </span>
              <div className="flex flex-wrap gap-1.5">
                {guidance.bestShapes.map((best) => (
                  <span
                    key={best}
                    className="inline-flex items-center gap-1 rounded-lg border border-scan/25 bg-surface px-2.5 py-1 text-xs font-semibold text-scan-900 capitalize shadow-2xs"
                  >
                    <CheckIcon className="h-3 w-3 text-scan" />
                    <span>{best}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Primary Action & Continuation Box */}
          <div className="rounded-3xl border border-line bg-surface p-5 shadow-xs space-y-3">
            <button
              onClick={handleConfirm}
              className="group inline-flex h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full bg-scan px-6 text-sm font-semibold text-white shadow-lift transition-all hover:bg-scan-700 hover:shadow-md active:scale-[0.99]"
            >
              <GlassesIcon className="h-4 w-4 shrink-0 transition-transform group-hover:scale-110" />
              <span>See Matching Frames</span>
              <ArrowRightIcon className="h-4 w-4 shrink-0 text-white/80 transition-transform group-hover:translate-x-1" />
            </button>

            {/* Quick Actions */}
            <div className={`grid gap-2 ${onRescan ? 'grid-cols-2' : 'grid-cols-1'}`}>
              <button
                onClick={() => setEditing((v) => !v)}
                className="inline-flex !min-h-0 h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-paper/50 px-3 text-xs font-semibold text-scan-800 transition-colors hover:bg-paper"
              >
                <SlidersHorizontalIcon className="h-3.5 w-3.5 shrink-0" />
                <span>{editing ? 'Close fine-tune' : 'Adjust fit'}</span>
              </button>
              {onRescan && (
                <button
                  onClick={onRescan}
                  className="inline-flex !min-h-0 h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-paper/50 px-3 text-xs font-semibold text-ink-700 transition-colors hover:bg-paper"
                >
                  <RefreshCwIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>Re-scan</span>
                </button>
              )}
            </div>

            {/* Privacy Trust Micro-Notice */}
            <div className="flex items-start gap-2.5 rounded-2xl border border-line/60 bg-paper/60 px-3.5 py-2.5 text-left text-[11px] leading-snug text-ink-600">
              <ShieldCheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>Processed locally in memory. No photos or videos are stored.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
