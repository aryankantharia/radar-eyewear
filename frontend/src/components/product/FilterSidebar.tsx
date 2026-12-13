import type { FrameShape, Gender } from '../../types/product';
import { formatInr } from '../../utils/currency';

const SHAPES: {value: FrameShape;label: string;}[] = [
{ value: 'round', label: 'Round' },
{ value: 'square', label: 'Square' },
{ value: 'rectangle', label: 'Rectangle' },
{ value: 'cat-eye', label: 'Cat-eye' },
{ value: 'aviator', label: 'Aviator' },
{ value: 'oval', label: 'Oval' },
{ value: 'geometric', label: 'Geometric' },
{ value: 'rimless', label: 'Rimless' }];


const GENDERS: {value: Gender;label: string;}[] = [
{ value: 'women', label: "Women's" },
{ value: 'men', label: "Men's" },
{ value: 'unisex', label: 'Unisex' }];


interface FilterSidebarProps {
  selectedShapes: FrameShape[];
  onToggleShape: (shape: FrameShape) => void;
  selectedGenders: Gender[];
  onToggleGender: (gender: Gender) => void;
  maxPrice: number;
  onMaxPriceChange: (price: number) => void;
  onClear: () => void;
}

export function FilterSidebar({
  selectedShapes,
  onToggleShape,
  selectedGenders,
  onToggleGender,
  maxPrice,
  onMaxPriceChange,
  onClear
}: FilterSidebarProps) {
  const hasActiveFilters = selectedShapes.length > 0 || selectedGenders.length > 0 || maxPrice < 20000;

  return (
    <div className="space-y-7">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-ink">Filters</h2>
        {hasActiveFilters &&
        <button onClick={onClear} className="text-xs font-medium text-accent-600 hover:underline">
            Clear all
          </button>
        }
      </div>

      <fieldset>
        <legend className="text-xs font-semibold uppercase tracking-wide text-ink-500">Frame shape</legend>
        <div className="mt-3 space-y-2.5">
          {SHAPES.map((shape) =>
          <label key={shape.value} className="flex cursor-pointer items-center gap-2.5 text-sm text-ink-700">
              <input
              type="checkbox"
              checked={selectedShapes.includes(shape.value)}
              onChange={() => onToggleShape(shape.value)}
              className="h-4 w-4 rounded border-line text-accent-600 focus:ring-accent-600" />
            
              {shape.label}
            </label>
          )}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-xs font-semibold uppercase tracking-wide text-ink-500">Fit</legend>
        <div className="mt-3 space-y-2.5">
          {GENDERS.map((g) =>
          <label key={g.value} className="flex cursor-pointer items-center gap-2.5 text-sm text-ink-700">
              <input
              type="checkbox"
              checked={selectedGenders.includes(g.value)}
              onChange={() => onToggleGender(g.value)}
              className="h-4 w-4 rounded border-line text-accent-600 focus:ring-accent-600" />
            
              {g.label}
            </label>
          )}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-xs font-semibold uppercase tracking-wide text-ink-500">
          Max price: {formatInr(maxPrice)}
        </legend>
        <input
          type="range"
          min={10000}
          max={20000}
          step={1000}
          value={maxPrice}
          onChange={(e) => onMaxPriceChange(Number(e.target.value))}
          className="mt-3 w-full accent-accent-600"
          aria-label="Maximum price" />
        
      </fieldset>
    </div>);

}
