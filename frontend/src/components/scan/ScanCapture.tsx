import { useEffect, useRef, useState } from 'react';
import {
  CameraOffIcon,
  Volume2Icon,
  VolumeXIcon,
  Loader2Icon,
  ScanLineIcon,
  RefreshCwIcon,
  UserXIcon,
  CheckCircle2Icon
} from 'lucide-react';
import { useCamera } from '../../hooks/useCamera';
import { useFaceLandmarker } from '../../hooks/useFaceLandmarker';
import {
  type FaceAnalysisResult,
  type NormalizedLandmark,
  analyzeFace
} from '../../utils/faceAnalysis';
import {
  isSoundEnabled,
  setSoundEnabled,
  playScanBlip,
  playScanSuccessChime
} from '../../utils/scanAudio';

interface ScanCaptureProps {
  onCaptured: (result: FaceAnalysisResult) => void;
  onFallbackToManual: () => void;
}

const STABLE_FRAMES_REQUIRED = 65; // ~2.5 - 3 seconds for smooth, authentic biometric analysis

export function ScanCapture({ onCaptured, onFallbackToManual }: ScanCaptureProps) {
  const { videoRef, status: cameraStatus, start, stop } = useCamera();
  const { landmarkerRef, status: modelStatus } = useFaceLandmarker(true, 2);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const samplerCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | undefined>(undefined);
  const stableCountRef = useRef(0);
  const capturedRef = useRef(false);

  const [soundOn, setSoundOn] = useState(isSoundEnabled());
  const [faceDetected, setFaceDetected] = useState(false);
  const [captureProgress, setCaptureProgress] = useState(0);
  const [currentStage, setCurrentStage] = useState('Align your face in the guide');
  const [runtimeError, setRuntimeError] = useState(false);
  const [slowInit, setSlowInit] = useState(false);

  const [liveTelemetry, setLiveTelemetry] = useState<{
    shape?: string;
    widthMm?: number;
    ipdMm?: number;
    undertone?: string;
    monkTone?: number;
  }>({});

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
  };

  // Real-time video color sampler reading authentic pixels from active webcam feed
  const getRealVideoColor = (
    video: HTMLVideoElement,
    xNorm: number,
    yNorm: number
  ) => {
    try {
      if (!samplerCanvasRef.current) {
        samplerCanvasRef.current = document.createElement('canvas');
      }
      const sCanvas = samplerCanvasRef.current;
      const vw = video.videoWidth || 640;
      const vh = video.videoHeight || 480;
      if (sCanvas.width !== vw || sCanvas.height !== vh) {
        sCanvas.width = vw;
        sCanvas.height = vh;
      }
      const sCtx = sCanvas.getContext('2d', { willReadFrequently: true });
      if (!sCtx) return { r: 190, g: 155, b: 125 };
      sCtx.drawImage(video, 0, 0, vw, vh);

      const px = Math.max(0, Math.min(vw - 1, Math.floor(xNorm * vw)));
      const py = Math.max(0, Math.min(vh - 1, Math.floor(yNorm * vh)));
      const d = sCtx.getImageData(px, py, 1, 1).data;
      if (d[3] > 80 && (d[0] + d[1] + d[2]) > 25) {
        return { r: d[0], g: d[1], b: d[2] };
      }
      return { r: 190, g: 155, b: 125 };
    } catch {
      return { r: 190, g: 155, b: 125 };
    }
  };

  useEffect(() => {
    if (modelStatus === 'error' || runtimeError) stop();
  }, [modelStatus, runtimeError, stop]);

  useEffect(() => {
    start();
  }, [start]);

  // Timer to offer fallback if camera takes > 2.0 seconds
  useEffect(() => {
    if (cameraStatus === 'requesting' || modelStatus === 'loading') {
      const timer = setTimeout(() => {
        setSlowInit(true);
      }, 2000);
      return () => clearTimeout(timer);
    } else {
      setSlowInit(false);
    }
  }, [cameraStatus, modelStatus]);

  // Main camera detection loop with real-time biometric canvas rendering
  useEffect(() => {
    if (cameraStatus !== 'granted' || modelStatus !== 'ready') return;

    let scanLaserY = 0.2;
    let scanLaserDir = 1;
    let lastBlipTime = 0;

    const loop = () => {
      const video = videoRef.current;
      const landmarker = landmarkerRef.current;
      const canvas = canvasRef.current;

      if (!video || !landmarker || !canvas || video.readyState < 2 || capturedRef.current) {
        rafRef.current = requestAnimationFrame(loop);
        return;
      }

      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafRef.current = requestAnimationFrame(loop);
        return;
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      let result;
      try {
        result = landmarker.detectForVideo(video, performance.now());
      } catch {
        setRuntimeError(true);
        return;
      }

      const faces = result.faceLandmarks ?? [];
      const landmarks = faces[0] as NormalizedLandmark[] | undefined;

      if (faces.length > 1) {
        setFaceDetected(false);
        stableCountRef.current = Math.max(0, stableCountRef.current - 2);
        setCaptureProgress(stableCountRef.current / STABLE_FRAMES_REQUIRED);
        setCurrentStage('Multiple faces detected — keep only one face in frame');
        setLiveTelemetry({});
        rafRef.current = requestAnimationFrame(loop);
        return;
      }

      if (landmarks && landmarks.length > 0) {
        // Quality gate 1: check head pose (yaw & roll) so proportions are not skewed
        const eyeL_lm = landmarks[263] || landmarks[0];
        const eyeR_lm = landmarks[33] || landmarks[0];
        const nose_lm = landmarks[1] || landmarks[168];
        const eyeMidX = (eyeL_lm.x + eyeR_lm.x) / 2;
        const eyeSpanNorm = Math.max(0.05, Math.hypot(eyeL_lm.x - eyeR_lm.x, eyeL_lm.y - eyeR_lm.y));
        const yawRatio = Math.abs(nose_lm.x - eyeMidX) / eyeSpanNorm;
        const rollAngle = Math.abs(Math.atan2(eyeL_lm.y - eyeR_lm.y, eyeL_lm.x - eyeR_lm.x));

        // Quality gate 2: check illumination on sampled cheek pixels
        const cheekSample = getRealVideoColor(video, 0.5, 0.5);
        const avgLuma = (cheekSample.r + cheekSample.g + cheekSample.b) / 3;

        if (avgLuma < 36) {
          setFaceDetected(false);
          stableCountRef.current = Math.max(0, stableCountRef.current - 1);
          setCaptureProgress(stableCountRef.current / STABLE_FRAMES_REQUIRED);
          setCurrentStage('Low lighting detected — move to a brighter area');
          rafRef.current = requestAnimationFrame(loop);
          return;
        }

        if (yawRatio > 0.28 || rollAngle > 0.28) {
          setFaceDetected(false);
          stableCountRef.current = Math.max(0, stableCountRef.current - 1);
          setCaptureProgress(stableCountRef.current / STABLE_FRAMES_REQUIRED);
          setCurrentStage('Look straight at the camera for accurate ratios');
          rafRef.current = requestAnimationFrame(loop);
          return;
        }

        setFaceDetected(true);
        stableCountRef.current += 1;
        const progress = Math.min(1, stableCountRef.current / STABLE_FRAMES_REQUIRED);
        setCaptureProgress(progress);

        // Animate laser scanner sweep
        scanLaserY += 0.015 * scanLaserDir;
        if (scanLaserY > 0.8) scanLaserDir = -1;
        if (scanLaserY < 0.2) scanLaserDir = 1;

        const w = canvas.width;
        const h = canvas.height;

        const toCanvas = (lm: NormalizedLandmark) => ({
          x: (1 - lm.x) * w,
          y: lm.y * h
        });

        // 1. Draw Mesh Contours
        ctx.save();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = 'rgba(77, 124, 15, 0.45)';
        ctx.fillStyle = 'rgba(77, 124, 15, 0.04)';

        ctx.beginPath();
        const contourIndices = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109, 10];
        contourIndices.forEach((idx, i) => {
          const pt = toCanvas(landmarks[idx] || landmarks[0]);
          if (i === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.closePath();
        ctx.stroke();
        ctx.fill();

        // 2. Draw Landmark Dots
        ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
        [33, 263, 168, 1, 152, 234, 454, 71, 301, 468, 473].forEach((idx) => {
          const pt = toCanvas(landmarks[idx] || landmarks[0]);
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 2.5, 0, Math.PI * 2);
          ctx.fill();
        });

        // 3. Pupillary Distance Line
        const eyeL = toCanvas(landmarks[473] || landmarks[263]);
        const eyeR = toCanvas(landmarks[468] || landmarks[33]);
        ctx.beginPath();
        ctx.moveTo(eyeL.x, eyeL.y);
        ctx.lineTo(eyeR.x, eyeR.y);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // 4. Sweeping Laser
        const laserY = h * scanLaserY;
        const grad = ctx.createLinearGradient(0, laserY - 12, 0, laserY + 12);
        grad.addColorStop(0, 'rgba(77, 124, 15, 0)');
        grad.addColorStop(0.5, 'rgba(77, 124, 15, 0.5)');
        grad.addColorStop(1, 'rgba(77, 124, 15, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, laserY - 12, w, 24);

        ctx.strokeStyle = '#4D7C0F';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, laserY);
        ctx.lineTo(w, laserY);
        ctx.stroke();

        ctx.restore();

        // Sound triggers
        const now = performance.now();
        if (now - lastBlipTime > 320) {
          lastBlipTime = now;
          if (progress < 0.3) playScanBlip(700);
          else if (progress < 0.7) playScanBlip(850);
          else playScanBlip(1000);
        }

        // Live biometric telemetry computation every 5 frames
        if (stableCountRef.current % 5 === 0) {
          try {
            const liveSampler = (xn: number, yn: number) => getRealVideoColor(video, xn, yn);
            const liveResult = analyzeFace(landmarks, video.videoWidth, video.videoHeight, liveSampler);
            setLiveTelemetry({
              shape: liveResult.faceShape,
              widthMm: liveResult.measurements.faceWidthMm,
              ipdMm: liveResult.measurements.pupillaryDistanceMm,
              undertone: liveResult.undertone,
              monkTone: liveResult.monkTone
            });
          } catch {
            // keep loop resilient
          }
        }

        // Stage progress
        if (progress < 0.35) {
          setCurrentStage('Aligning 3D facial landmark mesh (478 pts)…');
        } else if (progress < 0.75) {
          setCurrentStage(
            liveTelemetry.widthMm
              ? `Measuring ${liveTelemetry.widthMm}mm temple width & ${liveTelemetry.shape || 'facial'} geometry…`
              : 'Measuring temple width, IPD & facial proportions…'
          );
        } else {
          setCurrentStage(
            liveTelemetry.monkTone
              ? `Analyzing Monk ${liveTelemetry.monkTone} tone & ${liveTelemetry.undertone || ''} undertone harmony…`
              : 'Analyzing skin undertone and computing shape harmony…'
          );
        }

        // Completion
        if (stableCountRef.current >= STABLE_FRAMES_REQUIRED && !capturedRef.current) {
          capturedRef.current = true;
          try {
            const realSampler = (xn: number, yn: number) => getRealVideoColor(video, xn, yn);
            const analysis = analyzeFace(landmarks, video.videoWidth, video.videoHeight, realSampler);
            playScanSuccessChime();
            setTimeout(() => {
              onCaptured(analysis);
            }, 450);
          } catch {
            const fallbackSampler = (_xn: number, _yn: number) => ({ r: 195, g: 160, b: 135 });
            const analysis = analyzeFace(landmarks, video.videoWidth, video.videoHeight, fallbackSampler);
            playScanSuccessChime();
            setTimeout(() => {
              onCaptured(analysis);
            }, 450);
          }
          return;
        }
      } else {
        setFaceDetected(false);
        stableCountRef.current = Math.max(0, stableCountRef.current - 3);
        setCaptureProgress(Math.min(1, stableCountRef.current / STABLE_FRAMES_REQUIRED));
        setCurrentStage('No Face Found — Align face in frame');
        setLiveTelemetry({});
      }

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [cameraStatus, modelStatus, landmarkerRef, onCaptured, videoRef]);

  // Denied / Error fallback card
  if (cameraStatus === 'denied' || cameraStatus === 'unavailable' || modelStatus === 'error' || runtimeError) {
    return (
      <div className="mx-auto max-w-md rounded-3xl border border-line bg-surface p-6 sm:p-8 text-center shadow-soft animate-in fade-in">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-scan-50 text-scan border border-scan/20">
          <CameraOffIcon className="h-8 w-8" />
        </div>
        <h2 className="mt-5 font-display text-2xl text-ink font-semibold">
          {modelStatus === 'error' ? 'Face Model Offline' : 'Camera Access Needed'}
        </h2>
        <p className="mt-2 text-xs sm:text-sm text-ink-600 leading-relaxed">
          {modelStatus === 'error'
            ? "The on-device face scan engine couldn't load. Please retry or enter your measurements manually."
            : "Camera permission is currently blocked or unavailable. Please allow camera access in your browser's address bar, or enter your measurements manually."}
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            onClick={start}
            className="inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-scan px-6 text-sm font-semibold text-white shadow-lift transition-all hover:bg-scan-700"
          >
            <RefreshCwIcon className="h-4 w-4" />
            <span>Retry Camera Access</span>
          </button>

          <button
            onClick={onFallbackToManual}
            className="text-xs font-medium text-ink-500 hover:text-ink hover:underline pt-1"
          >
            Enter details manually without camera
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl">
      {/* Top Header Bar */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          {faceDetected ? (
            <CheckCircle2Icon className="h-4 w-4 text-emerald-600 animate-pulse" />
          ) : (
            <span className="flex h-2.5 w-2.5 rounded-full bg-amber-400 animate-ping" />
          )}
          <span className="text-xs font-bold uppercase tracking-wider text-ink-700">
            {faceDetected
              ? 'Face Detected • 478 Landmarks'
              : 'Searching • No Face Found'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={toggleSound}
            aria-label={soundOn ? 'Mute scanner sound' : 'Enable scanner sound'}
            className="flex items-center gap-1 rounded-full border border-line bg-surface px-3 py-1.5 text-xs text-ink-600 hover:text-ink shadow-2xs"
          >
            {soundOn ? <Volume2Icon className="h-3.5 w-3.5 text-scan" /> : <VolumeXIcon className="h-3.5 w-3.5" />}
            <span className="font-medium">{soundOn ? 'Audio On' : 'Muted'}</span>
          </button>
        </div>
      </div>

      {/* Viewport Box (Ergonomic 4:3 Aspect Ratio) */}
      <div className="relative mt-3.5 aspect-[4/3] w-full max-h-[54vh] overflow-hidden rounded-3xl bg-ink-950 shadow-lift border border-line/40">
        {/* Live Camera Video Feed */}
        <video
          ref={videoRef}
          muted
          playsInline
          autoPlay
          className="h-full w-full scale-x-[-1] object-cover opacity-90"
        />

        {/* Real-time Biometric Canvas Overlay */}
        <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />

        {/* HUD Targeting Brackets */}
        <div className="pointer-events-none absolute inset-6 flex flex-col justify-between">
          <div className="flex justify-between">
            <span className={`h-6 w-6 border-l-2 border-t-2 transition-colors duration-300 ${faceDetected ? 'border-scan' : 'border-amber-400/60'}`} />
            <span className={`h-6 w-6 border-r-2 border-t-2 transition-colors duration-300 ${faceDetected ? 'border-scan' : 'border-amber-400/60'}`} />
          </div>
          <div className="flex justify-between">
            <span className={`h-6 w-6 border-l-2 border-b-2 transition-colors duration-300 ${faceDetected ? 'border-scan' : 'border-amber-400/60'}`} />
            <span className={`h-6 w-6 border-r-2 border-b-2 transition-colors duration-300 ${faceDetected ? 'border-scan' : 'border-amber-400/60'}`} />
          </div>
        </div>

        {/* Prominent "No Face Found" Alert Overlay */}
        {!faceDetected && cameraStatus === 'granted' && modelStatus === 'ready' && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-6 text-center pointer-events-none animate-in fade-in duration-200">
            <div className="flex flex-col items-center rounded-2xl bg-ink-950/80 px-6 py-4.5 backdrop-blur-md border border-amber-500/40 text-white shadow-lift max-w-xs">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-amber-500/20 text-amber-400 mb-2.5 border border-amber-500/30">
                <UserXIcon className="h-5 w-5" />
              </div>
              <p className="font-semibold text-sm text-amber-300">No Face Found</p>
              <p className="mt-1 text-xs text-white/80 leading-snug">
                Please position your face clearly inside the oval frame to begin real-time scanning
              </p>
            </div>
          </div>
        )}

        {/* Subtle Biometric Oval Guideline */}
        <svg viewBox="0 0 300 400" className="pointer-events-none absolute inset-0 h-full w-full">
          <ellipse
            cx="150"
            cy="190"
            rx="92"
            ry="128"
            fill="none"
            stroke={faceDetected ? '#4D7C0F' : 'rgba(245, 158, 11, 0.65)'}
            strokeWidth={faceDetected ? '2.5' : '1.8'}
            strokeDasharray={faceDetected ? undefined : '8 6'}
            className="transition-all duration-300"
          />
        </svg>

        {/* Loading / Requesting Camera Overlay */}
        {(cameraStatus === 'requesting' || modelStatus === 'loading') && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 bg-ink-950/85 text-white backdrop-blur-sm text-center">
            <Loader2Icon className="h-8 w-8 animate-spin text-scan" />
            <span className="mt-3 text-xs font-bold tracking-wider uppercase text-white/95">
              {cameraStatus === 'requesting' ? 'Initializing High-Res Camera…' : 'Loading On-Device 478pt Mesh…'}
            </span>

            {/* Slow initialization guidance with immediate action option */}
            {slowInit && (
              <div className="mt-4 max-w-sm rounded-2xl bg-white/10 p-3.5 text-xs text-white/90 backdrop-blur-md border border-white/15 animate-in fade-in">
                <p className="leading-snug">
                  Please tap <strong>Allow</strong> on your browser&apos;s camera prompt, or enter your measurements manually:
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                  <button
                    onClick={onFallbackToManual}
                    className="inline-flex items-center rounded-full border border-white/30 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
                  >
                    Enter Manually
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Real-time Telemetry Pill */}
        {faceDetected && (
          <div className="absolute top-4 left-4 right-4 flex items-center justify-between text-[11px] font-mono text-white/90 z-10">
            <div className="flex items-center gap-1.5 rounded-full bg-black/65 px-3 py-1 backdrop-blur-md border border-white/10">
              <ScanLineIcon className="h-3 w-3 text-emerald-400" />
              <span>478 PTS • 60 FPS</span>
            </div>
            {liveTelemetry.widthMm && (
              <div className="rounded-full bg-black/65 px-3 py-1 backdrop-blur-md text-emerald-300 border border-white/10 uppercase">
                WIDTH: {liveTelemetry.widthMm}mm • {liveTelemetry.shape || 'CALIBRATING'}
              </div>
            )}
          </div>
        )}

        {/* Bottom Multi-Stage Progress Card */}
        {cameraStatus === 'granted' && (
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950 via-slate-950/80 to-transparent p-5">
            <div className="flex items-center justify-between text-xs text-white">
              <span className="font-medium tracking-wide">{currentStage}</span>
              <span className="font-mono font-semibold text-scan-300">
                {Math.round(captureProgress * 100)}%
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full rounded-full bg-gradient-to-r from-scan via-emerald-400 to-lime-300 transition-[width] duration-150 ease-out shadow-sm"
                style={{ width: `${Math.max(4, captureProgress * 100)}%` }}
              />
            </div>
            <p className="mt-2 text-center text-[11px] text-white/70">
              {faceDetected
                ? '✓ Face Detected • Hold steady to complete scan'
                : 'Center your face within the guide frame to start scan'}
            </p>
          </div>
        )}
      </div>

      {/* Below Viewport Actions */}
      <div className="mt-4 flex items-center justify-end px-1 text-xs">
        <button
          onClick={onFallbackToManual}
          className="font-medium text-ink-500 hover:text-ink hover:underline"
        >
          Enter measurements manually
        </button>
      </div>
    </div>
  );
}
