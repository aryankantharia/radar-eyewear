import type { Product } from '../types/product';
import type { FaceProfile } from '../types/faceProfile';
import type { Order } from '../types/user';
import { shapeCompatibilityScore } from './faceShapeCompatibility';
import { bestVariantForUndertone } from './colorHarmony';

export type FitRating = 'Great' | 'Okay' | 'Tight' | 'Loose';

export interface Recommendation {
  product: Product;
  matchScore: number;
  fitRating: FitRating;
  reasons: string[];
  recommendedVariantId: string;
  breakdown: {shape: number; fit: number; colour: number; history: number; popularity: number};
}

export function getFitRating(frameWidthMm: number, faceWidthMm: number): FitRating {
  const diff = frameWidthMm - faceWidthMm;
  if (diff >= -2 && diff <= 6) return 'Great';
  if (Math.abs(diff) <= 10) return 'Okay';
  return diff < 0 ? 'Tight' : 'Loose';
}

function fitScore(rating: FitRating): {points: number;reason: string | null;} {
  if (rating === 'Great') {
    return { points: 25, reason: 'Frame width closely matches your estimated face width.' };
  }
  if (rating === 'Okay') {
    return { points: 12, reason: null };
  }
  return { points: 4, reason: null };
}

function purchaseHistoryScore(
product: Product,
orders: Order[],
catalogue: Product[])
: {points: number;reason: string | null;} {
  const ids = new Set(orders.flatMap(order => order.items.map(item => item.productId)));
  if(ids.size === 0) return {points: 7.5, reason: null};
  if(ids.has(product.id)) return {points: 0, reason: null};
  const previous = catalogue.filter(p => ids.has(p.id));
  if(previous.some(p => p.shape === product.shape || p.material === product.material)) {
    return {points: 15, reason: 'Shares a shape or material with a frame from your past demo orders.'};
  }
  return {points: 7.5, reason: null};
}

/**
 * Rule-based, explainable recommendation engine (BR04/BR05). Scores every
 * candidate product against a face profile, producing a 0-100 match score,
 * a fit rating, and human-readable reasons for the score.
 */
export function getRecommendations(
products: Product[],
faceProfile: FaceProfile,
pastOrders: Order[] = [],
limit = 12)
: Recommendation[] {
  const results: Recommendation[] = products.map((product) => {
    const reasons: string[] = [];

    const shape = shapeCompatibilityScore(faceProfile.faceShape, product.shape);
    if (shape.reason) reasons.push(shape.reason);

    const color = bestVariantForUndertone(product.variants, faceProfile.undertone);
    if (color.reason) reasons.push(color.reason);

    const fitRating = getFitRating(product.frameWidthMm, faceProfile.measurements.faceWidthMm);
    const fit = fitScore(fitRating);
    if (fit.reason) reasons.push(fit.reason);

    const history = purchaseHistoryScore(product, pastOrders, products);
    if (history.reason) reasons.push(history.reason);

    const breakdown = {shape: shape.points / 45 * 35, fit: fit.points, colour: color.points / 25 * 20, history: history.points, popularity: Math.max(0, Math.min(5, product.rating))};
    const rawScore = Object.values(breakdown).reduce((sum,n) => sum + n, 0);
    const matchScore = Math.max(0, Math.min(100, Math.round(rawScore)));

    if (reasons.length === 0) {
      reasons.push('A solid all-round option based on your face profile.');
    }

    return {
      product,
      matchScore,
      fitRating,
      breakdown,
      reasons: reasons.slice(0, 3),
      recommendedVariantId: color.variant.id
    };
  });

  return results.sort((a, b) => b.matchScore - a.matchScore).slice(0, limit);
}
