import type { FaceProfile } from '../types/faceProfile';
export function validFaceProfile(value: unknown): value is FaceProfile {
  if(!value || typeof value !== 'object') return false;
  const p = value as FaceProfile;
  return p.consentGiven === true && ['oval','round','square','heart','diamond','oblong'].includes(p.faceShape)
    && ['narrow','medium','wide'].includes(p.sizeCategory) && ['warm','cool','neutral'].includes(p.undertone)
    && ['manual','scan'].includes(p.method) && Number.isInteger(p.monkTone) && p.monkTone >= 1 && p.monkTone <= 10
    && !!p.measurements && ['faceWidthMm','faceHeightMm','jawWidthMm','foreheadWidthMm','pupillaryDistanceMm'].every(k => Number.isFinite(p.measurements[k as keyof FaceProfile['measurements']]))
    && p.measurements.faceWidthMm >= 100 && p.measurements.faceWidthMm <= 190;
}
