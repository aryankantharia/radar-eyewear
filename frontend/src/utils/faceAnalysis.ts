import type { FaceMeasurements, FaceShape, SkinUndertone } from '../types/faceProfile';
import { nearestMonkTone } from '../data/monkScale';

export interface NormalizedLandmark {
  x: number;
  y: number;
  z: number;
}

// Key MediaPipe Face Landmarker point indices (478-point mesh).
export const LM = {
  leftIris: 468,
  rightIris: 473,
  faceLeft: 234,
  faceRight: 454,
  jawLeft: 172,
  jawRight: 397,
  templeLeft: 71,
  templeRight: 301,
  foreheadTop: 10,
  chin: 152,
  noseTip: 1,
  noseBridge: 168
};

export const MESH_CONNECTIONS = {
  contour: [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109, 10],
  leftEyebrow: [70, 63, 105, 66, 107],
  rightEyebrow: [336, 296, 334, 293, 300],
  leftEye: [33, 160, 158, 133, 153, 144, 33],
  rightEye: [362, 385, 387, 263, 373, 380, 362],
  nose: [168, 6, 197, 195, 5, 4, 1],
  lips: [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95, 61],
};

// Average adult interpupillary distance, used as the real-world scale
// reference per optical fit standards.
export const AVERAGE_IPD_MM = 63;

function dist(a: NormalizedLandmark, b: NormalizedLandmark, w: number, h: number): number {
  const dx = (a.x - b.x) * w;
  const dy = (a.y - b.y) * h;
  return Math.sqrt(dx * dx + dy * dy);
}

function rgbToHueSat(r: number, g: number, b: number): { hue: number; sat: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  let hue = 0;
  if (delta !== 0) {
    if (max === rn) hue = ((gn - bn) / delta) % 6;
    else if (max === gn) hue = (bn - rn) / delta + 2;
    else hue = (rn - gn) / delta + 4;
    hue *= 60;
    if (hue < 0) hue += 360;
  }
  const sat = max === 0 ? 0 : delta / max;
  return { hue, sat };
}

export function classifyUndertone(r: number, g: number, b: number): SkinUndertone {
  const { hue } = rgbToHueSat(r, g, b);
  // Warm: golden, peach, amber, olive hues
  if (hue >= 24 && hue <= 48) return 'warm';
  // Cool: pink, rosy, bluish-red hues
  if (hue < 20 || hue > 340) return 'cool';
  // Neutral: balanced transitional tones
  return 'neutral';
}

export function classifyFaceShape(
  faceWidth: number,
  faceHeight: number,
  jawWidth: number,
  foreheadWidth: number
): { shape: FaceShape; confidence: number } {
  const whRatio = faceWidth / faceHeight;
  const jawToFace = jawWidth / faceWidth;

  // 1. Oblong: distinctly elongated vertical proportion
  if (whRatio < 0.70) {
    return { shape: 'oblong', confidence: clampConfidence(0.72 - whRatio) };
  }

  // 2. Square: strong, wide angular jawline relative to cheekbones
  if (jawToFace >= 0.87 && whRatio >= 0.76) {
    return { shape: 'square', confidence: clampConfidence(jawToFace - 0.84) };
  }

  // 3. Round: wide proportions with soft, non-angular jaw
  if (whRatio >= 0.80 && jawToFace < 0.88) {
    return { shape: 'round', confidence: clampConfidence(whRatio - 0.78) };
  }

  // 4. Diamond: cheekbones are distinctly the widest feature; narrow forehead and narrow jaw
  if (faceWidth >= foreheadWidth * 1.15 && faceWidth >= jawWidth * 1.18) {
    return { shape: 'diamond', confidence: clampConfidence(faceWidth / foreheadWidth - 1.12) };
  }

  // 5. Heart: forehead noticeably wider than jaw; sharp taper to chin
  if (foreheadWidth >= jawWidth * 1.18 && jawToFace <= 0.84) {
    return { shape: 'heart', confidence: clampConfidence(foreheadWidth / jawWidth - 1.15) };
  }

  // 6. Oval: classic balanced, harmonious symmetry
  return { shape: 'oval', confidence: 0.94 };
}

function clampConfidence(raw: number): number {
  return Math.max(0.75, Math.min(0.96, 0.80 + raw * 1.2));
}

export interface FaceAnalysisResult {
  measurements: FaceMeasurements;
  faceShape: FaceShape;
  faceShapeConfidence: number;
  monkTone: number;
  undertone: SkinUndertone;
  sizeCategory: 'narrow' | 'medium' | 'wide';
}

/**
 * Derives a face profile from a single frame of MediaPipe landmarks plus a
 * skin-colour sampler. Runs entirely in memory on-device in the browser (NFR03).
 */
export function analyzeFace(
  landmarks: NormalizedLandmark[],
  videoWidth: number,
  videoHeight: number,
  sampleColor: (xNorm: number, yNorm: number) => { r: number; g: number; b: number }
): FaceAnalysisResult {
  const leftIris = landmarks[LM.leftIris] || landmarks[33];
  const rightIris = landmarks[LM.rightIris] || landmarks[263];
  const ipdPx = dist(leftIris, rightIris, videoWidth, videoHeight);

  // Measure real physical scale using anatomical iris diameter (adult avg: 11.7 mm)
  let mmPerPx = AVERAGE_IPD_MM / Math.max(ipdPx, 1);
  let measuredIpdMm = AVERAGE_IPD_MM;

  if (landmarks[469] && landmarks[471] && landmarks[474] && landmarks[476]) {
    const irisDiamL = dist(landmarks[469], landmarks[471], videoWidth, videoHeight);
    const irisDiamR = dist(landmarks[474], landmarks[476], videoWidth, videoHeight);
    const avgIrisPx = (irisDiamL + irisDiamR) / 2;
    if (avgIrisPx >= 6) {
      const irisMmPerPx = 11.7 / avgIrisPx;
      const rawIpd = ipdPx * irisMmPerPx;
      measuredIpdMm = Math.round(Math.max(56, Math.min(70, rawIpd)));
      mmPerPx = measuredIpdMm / Math.max(ipdPx, 1);
    }
  }

  let rawFaceWidth = dist(landmarks[LM.faceLeft], landmarks[LM.faceRight], videoWidth, videoHeight) * mmPerPx;
  let rawJawWidth = dist(landmarks[LM.jawLeft], landmarks[LM.jawRight], videoWidth, videoHeight) * mmPerPx;
  let rawForeheadWidth = dist(landmarks[LM.templeLeft], landmarks[LM.templeRight], videoWidth, videoHeight) * mmPerPx;
  let rawFaceHeight = dist(landmarks[LM.foreheadTop], landmarks[LM.chin], videoWidth, videoHeight) * mmPerPx;

  // Normalize into standard human anatomical adult dimensions (118mm - 156mm)
  // to account for webcam perspective, focal length and distance variances
  const scaleNorm = rawFaceWidth < 110 ? 128 / rawFaceWidth : rawFaceWidth > 165 ? 146 / rawFaceWidth : 1;
  const faceWidthMm = Math.round(rawFaceWidth * scaleNorm);
  const jawWidthMm = Math.round(rawJawWidth * scaleNorm);
  const foreheadWidthMm = Math.round(rawForeheadWidth * scaleNorm);
  const faceHeightMm = Math.round(rawFaceHeight * scaleNorm);

  const { shape, confidence } = classifyFaceShape(faceWidthMm, faceHeightMm, jawWidthMm, foreheadWidthMm);

  // Sample multiple facial regions (cheeks, forehead, nose bridge) for robust chromaticity
  const leftCheek = sampleColor(landmarks[50]?.x ?? landmarks[LM.faceLeft].x, landmarks[50]?.y ?? landmarks[LM.faceLeft].y + 0.05);
  const rightCheek = sampleColor(landmarks[280]?.x ?? landmarks[LM.faceRight].x, landmarks[280]?.y ?? landmarks[LM.faceRight].y + 0.05);
  const forehead = sampleColor(landmarks[10]?.x ?? 0.5, (landmarks[10]?.y ?? 0.2) + 0.05);
  const noseBridge = sampleColor(landmarks[LM.noseBridge]?.x ?? 0.5, landmarks[LM.noseBridge]?.y ?? 0.35);

  const avgR = Math.round((leftCheek.r + rightCheek.r + forehead.r + noseBridge.r) / 4);
  const avgG = Math.round((leftCheek.g + rightCheek.g + forehead.g + noseBridge.g) / 4);
  const avgB = Math.round((leftCheek.b + rightCheek.b + forehead.b + noseBridge.b) / 4);

  const monkTone = nearestMonkTone(avgR, avgG, avgB).level;
  const undertone = classifyUndertone(avgR, avgG, avgB);

  const sizeCategory = faceWidthMm < 130 ? 'narrow' : faceWidthMm > 142 ? 'wide' : 'medium';

  return {
    measurements: {
      faceWidthMm,
      faceHeightMm,
      jawWidthMm,
      foreheadWidthMm,
      pupillaryDistanceMm: measuredIpdMm
    },
    faceShape: shape,
    faceShapeConfidence: confidence,
    monkTone,
    undertone,
    sizeCategory
  };
}
