import type { FitRating } from '../../utils/recommendationEngine';

const STYLES: Record<FitRating, string> = {
  Great: 'bg-success-100 text-success',
  Okay: 'bg-warning-100 text-warning',
  Tight: 'bg-error-100 text-error'
  ,Loose: 'bg-error-100 text-error'
};

export function FitBadge({ rating }: {rating: FitRating;}) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${STYLES[rating]}`}>
      {rating} fit
    </span>);

}
