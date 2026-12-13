import type { ColorTone, ProductVariant } from '../types/product';
import type { SkinUndertone } from '../types/faceProfile';

/** Picks the best-matching colour variant of a product for a given
 * undertone, and explains why in plain language. */
export function bestVariantForUndertone(
variants: ProductVariant[],
undertone: SkinUndertone)
: {variant: ProductVariant;points: number;reason: string | null;} {
  const exact = variants.find((v) => v.colorTone === undertone);
  const neutral = variants.find((v) => v.colorTone === 'neutral');
  const fallback = variants[0];
  if(undertone === 'neutral') return {variant: neutral ?? fallback, points:25, reason:'Your neutral undertone leaves the colour choice open.'};

  if (exact) {
    return {
      variant: exact,
      points: 25,
      reason: undertoneReason(undertone, exact.colorName)
    };
  }
  if (neutral) {
    return { variant: neutral, points: 16, reason: null };
  }
  return { variant: fallback, points: 10, reason: null };
}

function undertoneReason(undertone: SkinUndertone, colorName: string): string {
  if (undertone === 'warm') {
    return `${colorName} sits in warm gold and brown tones that complement a warm undertone.`;
  }
  if (undertone === 'cool') {
    return `${colorName} sits in cool silver and dark tones that complement a cool undertone.`;
  }
  return `${colorName} is a versatile neutral that suits a balanced undertone.`;
}

export const UNDERTONE_LABEL: Record<ColorTone, string> = {
  warm: 'Warm',
  cool: 'Cool',
  neutral: 'Neutral'
};
