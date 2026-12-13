import { useEffect, useRef, useState } from 'react';
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import type { NormalizedLandmark } from '../utils/faceAnalysis';

export interface FaceLandmarkerResult {
  faceLandmarks?: NormalizedLandmark[][];
  facialTransformationMatrixes?: { data: Float32Array | number[] }[];
}

export interface Landmarker {
  detectForVideo(video: HTMLVideoElement, timestamp: number): FaceLandmarkerResult;
  detect(image: HTMLImageElement | HTMLCanvasElement): FaceLandmarkerResult;
  setOptions(options: { runningMode?: 'IMAGE' | 'VIDEO' }): Promise<void> | void;
  close(): void;
}

export type LandmarkerStatus = 'loading' | 'ready' | 'error';

const CDN_WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.17/wasm';
const REMOTE_MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

/**
 * Loads Google's open-source MediaPipe Face Landmarker model fully on-device.
 * Prefers local WASM binaries and offline models, with seamless CDN fallback.
 * No camera frames or biometric data ever leave the client (NFR03).
 */
export function useFaceLandmarker(enabled = true, numFaces = 1) {
  const landmarkerRef = useRef<Landmarker | null>(null);
  const [status, setStatus] = useState<LandmarkerStatus>('loading');

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    setStatus('loading');

    const timeout = window.setTimeout(() => {
      cancelled = true;
      setStatus('error');
    }, 20000);

    (async () => {
      try {
        let vision: any;
        try {
          vision = await FilesetResolver.forVisionTasks('/wasm');
        } catch {
          vision = await FilesetResolver.forVisionTasks(CDN_WASM_URL);
        }

        const createWithDelegate = async (delegate: 'GPU' | 'CPU') => {
          const baseOpts = {
            modelAssetPath: '/models/face_landmarker.task',
            delegate
          };
          try {
            return await FaceLandmarker.createFromOptions(vision, {
              baseOptions: baseOpts,
              runningMode: 'VIDEO',
              numFaces,
              outputFacialTransformationMatrixes: true
            });
          } catch {
            return await FaceLandmarker.createFromOptions(vision, {
              baseOptions: {
                modelAssetPath: REMOTE_MODEL_URL,
                delegate
              },
              runningMode: 'VIDEO',
              numFaces,
              outputFacialTransformationMatrixes: true
            });
          }
        };

        let landmarker: Landmarker;
        try {
          landmarker = (await createWithDelegate('GPU')) as unknown as Landmarker;
        } catch {
          if (cancelled) return;
          landmarker = (await createWithDelegate('CPU')) as unknown as Landmarker;
        }

        if (cancelled) {
          landmarker.close();
          return;
        }

        landmarkerRef.current = landmarker;
        setStatus('ready');
      } catch {
        if (!cancelled) setStatus('error');
      } finally {
        window.clearTimeout(timeout);
      }
    })();

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
      landmarkerRef.current?.close();
      landmarkerRef.current = null;
    };
  }, [enabled, numFaces]);

  return { landmarkerRef, status };
}
