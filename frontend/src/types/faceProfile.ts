import type { FrameShape } from './product';

export type FaceShape = 'oval' | 'round' | 'square' | 'heart' | 'diamond' | 'oblong';

export type SkinUndertone = 'warm' | 'cool' | 'neutral';

export type FaceSizeCategory = 'narrow' | 'medium' | 'wide';

export type ProfileMethod = 'scan' | 'manual';

export interface FaceMeasurements {
  faceWidthMm: number;
  faceHeightMm: number;
  jawWidthMm: number;
  foreheadWidthMm: number;
  pupillaryDistanceMm: number;
}

export interface FaceProfile {
  faceShape: FaceShape;
  faceShapeConfidence: number; // 0-1
  measurements: FaceMeasurements;
  sizeCategory: FaceSizeCategory;
  monkTone: number; // 1-10
  undertone: SkinUndertone;
  method: ProfileMethod;
  consentGiven: boolean;
  createdAt: string;
}

export interface FaceShapeGuidance {
  bestShapes: FrameShape[];
  avoidShapes: FrameShape[];
  reason: string;
}