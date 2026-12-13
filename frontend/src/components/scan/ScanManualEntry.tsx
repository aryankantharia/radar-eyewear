import React, { useState } from 'react';
import { CircleIcon, SquareIcon, TriangleIcon, DiamondIcon, RectangleHorizontalIcon, Rows3Icon } from 'lucide-react';
import type { FaceShape, FaceSizeCategory, SkinUndertone } from '../../types/faceProfile';
import type { FaceAnalysisResult } from '../../utils/faceAnalysis';
import { MONK_SCALE } from '../../data/monkScale';

const SHAPE_OPTIONS: {value: FaceShape;label: string;icon: React.ComponentType<{className?: string;}>;}[] = [
{ value: 'oval', label: 'Oval', icon: RectangleHorizontalIcon },
{ value: 'round', label: 'Round', icon: CircleIcon },
{ value: 'square', label: 'Square', icon: SquareIcon },
{ value: 'heart', label: 'Heart', icon: TriangleIcon },
{ value: 'diamond', label: 'Diamond', icon: DiamondIcon },
{ value: 'oblong', label: 'Oblong', icon: Rows3Icon }];


const SIZE_MEASUREMENTS: Record<FaceSizeCategory, {faceWidthMm: number;faceHeightMm: number;jawWidthMm: number;foreheadWidthMm: number;}> = {
  narrow: { faceWidthMm: 124, faceHeightMm: 172, jawWidthMm: 108, foreheadWidthMm: 112 },
  medium: { faceWidthMm: 136, faceHeightMm: 184, jawWidthMm: 118, foreheadWidthMm: 122 },
  wide: { faceWidthMm: 148, faceHeightMm: 194, jawWidthMm: 130, foreheadWidthMm: 132 }
};

interface ScanManualEntryProps {
  onComplete: (result: FaceAnalysisResult) => void;
}

export function ScanManualEntry({ onComplete }: ScanManualEntryProps) {
  const [shape, setShape] = useState<FaceShape>('oval');
  const [size, setSize] = useState<FaceSizeCategory>('medium');
  const [undertone, setUndertone] = useState<SkinUndertone>('neutral');
  const [monkTone, setMonkTone] = useState(5);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onComplete({
      measurements: { ...SIZE_MEASUREMENTS[size], pupillaryDistanceMm: 63 },
      faceShape: shape,
      faceShapeConfidence: 1,
      monkTone,
      undertone,
      sizeCategory: size
    });
  };

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-lg">
      <h1 className="font-display text-3xl text-ink">Tell us about your face</h1>
      <p className="mt-2 text-sm text-ink-500">
        No camera needed — your best guess is plenty. You can always refine this later.
      </p>

      <fieldset className="mt-7">
        <legend className="text-xs font-semibold uppercase tracking-wide text-ink-500">Face shape</legend>
        <div className="mt-3 grid grid-cols-3 gap-2.5">
          {SHAPE_OPTIONS.map(({ value, label, icon: Icon }) =>
          <button
            type="button"
            key={value}
            onClick={() => setShape(value)}
            className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-medium transition-colors duration-150 ${
            shape === value ? 'border-scan bg-scan-50 text-scan-700' : 'border-line text-ink-700 hover:bg-ink/5'}`
            }
            aria-pressed={shape === value}>
            
              <Icon className="h-5 w-5" />
              {label}
            </button>
          )}
        </div>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="text-xs font-semibold uppercase tracking-wide text-ink-500">Face size</legend>
        <div className="mt-3 grid grid-cols-3 gap-2.5">
          {(['narrow', 'medium', 'wide'] as FaceSizeCategory[]).map((s) =>
          <button
            type="button"
            key={s}
            onClick={() => setSize(s)}
            className={`rounded-xl border px-3 py-2.5 text-xs font-medium capitalize transition-colors duration-150 ${
            size === s ? 'border-scan bg-scan-50 text-scan-700' : 'border-line text-ink-700 hover:bg-ink/5'}`
            }
            aria-pressed={size === s}>
            
              {s}
            </button>
          )}
        </div>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="text-xs font-semibold uppercase tracking-wide text-ink-500">Skin tone</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {MONK_SCALE.map((tone) =>
          <button
            type="button"
            key={tone.level}
            onClick={() => setMonkTone(tone.level)}
            className={`h-9 w-9 rounded-full border-2 transition-transform duration-150 ${
            monkTone === tone.level ? 'scale-110 border-scan' : 'border-transparent hover:scale-105'}`
            }
            style={{ backgroundColor: tone.hex }}
            aria-label={tone.label}
            aria-pressed={monkTone === tone.level} />

          )}
        </div>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="text-xs font-semibold uppercase tracking-wide text-ink-500">Undertone</legend>
        <div className="mt-3 grid grid-cols-3 gap-2.5">
          {(['warm', 'neutral', 'cool'] as SkinUndertone[]).map((u) =>
          <button
            type="button"
            key={u}
            onClick={() => setUndertone(u)}
            className={`rounded-xl border px-3 py-2.5 text-xs font-medium capitalize transition-colors duration-150 ${
            undertone === u ? 'border-scan bg-scan-50 text-scan-700' : 'border-line text-ink-700 hover:bg-ink/5'}`
            }
            aria-pressed={undertone === u}>
            
              {u}
            </button>
          )}
        </div>
      </fieldset>

      <button
        type="submit"
        className="mt-8 inline-flex h-12 w-full items-center justify-center whitespace-nowrap rounded-full bg-scan px-6 text-sm font-semibold text-white transition-colors duration-150 hover:bg-scan-700">
        
        Review my profile
      </button>
    </form>);

}