import type { FrameShape } from '../types/product';
import type { FaceShape, FaceShapeGuidance } from '../types/faceProfile';

/** Classic optical styling guidance: which frame shapes flatter which face
 * shapes, and why. Used to explain (not just score) recommendations. */
export const FACE_SHAPE_GUIDANCE: Record<FaceShape, FaceShapeGuidance> = {
  round: {
    bestShapes: ['square', 'rectangle', 'geometric', 'cat-eye'],
    avoidShapes: ['round'],
    reason: 'angular lines add definition to soft, curved features'
  },
  square: {
    bestShapes: ['round', 'oval', 'cat-eye', 'rimless'],
    avoidShapes: ['square'],
    reason: 'rounded curves soften a strong jawline'
  },
  oval: {
    bestShapes: ['square', 'aviator', 'geometric', 'rectangle', 'cat-eye'],
    avoidShapes: [],
    reason: 'balanced proportions suit most frame silhouettes'
  },
  heart: {
    bestShapes: ['oval', 'round', 'rimless', 'cat-eye'],
    avoidShapes: ['aviator'],
    reason: 'lighter, bottom-weighted shapes balance a narrower chin'
  },
  diamond: {
    bestShapes: ['cat-eye', 'oval', 'rimless'],
    avoidShapes: ['geometric'],
    reason: 'frames with detail along the brow soften prominent cheekbones'
  },
  oblong: {
    bestShapes: ['round', 'square', 'aviator'],
    avoidShapes: ['rectangle'],
    reason: 'deeper frames with decorative temples shorten a longer face'
  }
};

export function shapeCompatibilityScore(
faceShape: FaceShape,
frameShape: FrameShape)
: {points: number;reason: string | null;} {
  const guidance = FACE_SHAPE_GUIDANCE[faceShape];
  if (guidance.bestShapes.includes(frameShape)) {
    return {
      points: 45,
      reason: `${capitalize(frameShape)} frames are a classic pairing for ${faceShape} faces — ${guidance.reason}.`
    };
  }
  if (guidance.avoidShapes.includes(frameShape)) {
    return { points: 10, reason: null };
  }
  return { points: 28, reason: null };
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}