import { useEffect, useRef, useState } from 'react';
import {
  CameraOffIcon,
  SparklesIcon,
  Volume2Icon,
  VolumeXIcon,
  Loader2Icon,
  ScanLineIcon,
  Maximize2Icon,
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

interface DemoProfileOption {
  id: string;
  name: string;
  avatar: string;
  result: FaceAnalysisResult;
  description: string;
}

const DEMO_PROFILES: DemoProfileOption[] = [
  {
    id: 'priya',
    name: 'Priya',
    avatar: '👩🏽',
    description: 'Oval face • Medium • Warm undertone • Monk 4',
    result: {
      faceShape: 'oval',
      faceShapeConfidence: 0.94,
      measurements: {
        faceWidthMm: 134,
        faceHeightMm: 185,
        jawWidthMm: 116,
        foreheadWidthMm: 122,
        pupillaryDistanceMm: 63
      },
      sizeCategory: 'medium',
      monkTone: 4,
      undertone: 'warm'
    }
  },
  {
    id: 'marcus',
    name: 'Marcus',
    avatar: '👨🏿',
    description: 'Square face • Wide • Cool undertone • Monk 7',
    result: {
      faceShape: 'square',
      faceShapeConfidence: 0.92,
      measurements: {
        faceWidthMm: 146,
        faceHeightMm: 182,
        jawWidthMm: 138,
        foreheadWidthMm: 134,
        pupillaryDistanceMm: 65
      },
      sizeCategory: 'wide',
      monkTone: 7,
      undertone: 'cool'
    }
  },
  {
    id: 'elena',
    name: 'Elena',
    avatar: '👩🏻',
    description: 'Heart face • Narrow • Cool undertone • Monk 2',
    result: {
      faceShape: 'heart',
      faceShapeConfidence: 0.91,
      measurements: {
        faceWidthMm: 125,
        faceHeightMm: 176,
        jawWidthMm: 104,
        foreheadWidthMm: 126,
        pupillaryDistanceMm: 62
      },
      sizeCategory: 'narrow',
      monkTone: 2,
      undertone: 'cool'
    }
  },
  {
    id: 'aarav',
    name: 'Aarav',
    avatar: '👨🏽',
    description: 'Round face • Medium • Warm undertone • Monk 5',
    result: {
      faceShape: 'round',
      faceShapeConfidence: 0.89,
      measurements: {
        faceWidthMm: 138,
        faceHeightMm: 174,
        jawWidthMm: 124,
        foreheadWidthMm: 126,
        pupillaryDistanceMm: 63
      },
      sizeCategory: 'medium',
      monkTone: 5,
      undertone: 'warm'
    }
  },
  {
    id: 'kai',
    name: 'Kai',
    avatar: '🧑🏼',
    description: 'Diamond face • Medium • Neutral undertone • Monk 3',
    result: {
      faceShape: 'diamond',
      faceShapeConfidence: 0.90,
      measurements: {
        faceWidthMm: 136,
        faceHeightMm: 188,
        jawWidthMm: 110,
        foreheadWidthMm: 114,
        pupillaryDistanceMm: 63
      },
      sizeCategory: 'medium',
      monkTone: 3,
      undertone: 'neutral'
    }
  }
];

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
  const [showDemoModal, setShowDemoModal] = useState(false);
  const [isSimulatingDemo, setIsSimulatingDemo] = useState(false);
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

  // Handle instant demo profile simulation
  const handleSelectDemo = (demo: DemoProfileOption) => {
    setShowDemoModal(false);
    setIsSimulatingDemo(true);
    let step = 0;
    const totalSteps = 36;

    const interval = window.setInterval(() => {
      step += 1;
      const progress = step / totalSteps;
      setCaptureProgress(progress);
      setFaceDetected(true);

      if (progress < 0.25) {
        setCurrentStage('Aligning 3D facial landmark mesh (478 pts)…');
        setLiveTelemetry({ shape: 'Calibrating…', widthMm: demo.result.measurements.faceWidthMm, ipdMm: 63 });
      } else if (progress < 0.6) {
        setCurrentStage('Computing temple width, jaw angle & facial proportions…');
        setLiveTelemetry({
          shape: demo.result.faceShape,
          widthMm: demo.result.measurements.faceWidthMm,
          ipdMm: demo.result.measurements.pupillaryDistanceMm
        });
        if (step % 7 === 0) playScanBlip(820);
      } else if (progress < 0.9) {
        setCurrentStage('Evaluating skin chromaticity, Monk Scale & undertone…');
        setLiveTelemetry({
          shape: demo.result.faceShape,
          widthMm: demo.result.measurements.faceWidthMm,
          ipdMm: demo.result.measurements.pupillaryDistanceMm,
          undertone: demo.result.undertone,
          monkTone: demo.result.monkTone
        });
        if (step % 7 === 0) playScanBlip(950);
      } else {
        setCurrentStage('Calibrating optical geometry & synthesis complete!');
      }

      if (step >= totalSteps) {
        window.clearInterval(interval);
        playScanSuccessChime();
        setTimeout(() => {
          onCaptured(demo.result);
        }, 400);
      }
    }, 55);
  };

  // Holographic canvas animation during demo simulation
  useEffect(() => {
    if (!isSimulatingDemo) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    let sweepY = 0.2;
    let sweepDir = 1;

    const renderSim = () => {
      if (canvas.width !== 640 || canvas.height !== 480) {
        canvas.width = 640;
        canvas.height = 480;
      }
      const w = canvas.width;
      const h = canvas.height;

      ctx.clearRect(0, 0, w, h);

      ctx.save();
      // Grid
      ctx.strokeStyle = 'rgba(77, 124, 15, 0.12)';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += 36) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Facial wireframe silhouette
      const cx = w / 2;
      const cy = h * 0.48;
      const rx = 100;
      const ry = 140;

      ctx.strokeStyle = 'rgba(77, 124, 15, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Feature dots
      ctx.fillStyle = '#4D7C0F';
      const simPoints = [
        { x: cx - 40, y: cy - 22 },
        { x: cx + 40, y: cy - 22 },
        { x: cx - 36, y: cy - 20 },
        { x: cx + 36, y: cy - 20 },
        { x: cx, y: cy + 12 },
        { x: cx - 26, y: cy + 50 },
        { x: cx + 26, y: cy + 50 },
        { x: cx, y: cy + 54 },
        { x: cx - 82, y: cy - 25 },
        { x: cx + 82, y: cy - 25 },
        { x: cx - 68, y: cy + 62 },
        { x: cx + 68, y: cy + 62 },
        { x: cx, y: cy + 115 }
      ];

      simPoints.forEach((pt) => {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 3, 0, Math.PI * 2);
        ctx.fill();
      });

      // Eye line
      ctx.beginPath();
      ctx.moveTo(cx - 48, cy - 22);
      ctx.lineTo(cx + 48, cy - 22);
      ctx.strokeStyle = 'rgba(77, 124, 15, 0.7)';
      ctx.stroke();

      // Sweeping laser
      sweepY += 0.018 * sweepDir;
      if (sweepY > 0.82) sweepDir = -1;
      if (sweepY < 0.18) sweepDir = 1;

      const laserPixelY = h * sweepY;
      const laserGrad = ctx.createLinearGradient(0, laserPixelY - 14, 0, laserPixelY + 14);
      laserGrad.addColorStop(0, 'rgba(77, 124, 15, 0)');
      laserGrad.addColorStop(0.5, 'rgba(77, 124, 15, 0.55)');
      laserGrad.addColorStop(1, 'rgba(77, 124, 15, 0)');

      ctx.fillStyle = laserGrad;
      ctx.fillRect(0, laserPixelY - 14, w, 28);

      ctx.strokeStyle = '#4D7C0F';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, laserPixelY);
      ctx.lineTo(w, laserPixelY);
      ctx.stroke();

      ctx.restore();

      animId = requestAnimationFrame(renderSim);
    };

    animId = requestAnimationFrame(renderSim);
    return () => cancelAnimationFrame(animId);
  }, [isSimulatingDemo]);

  // Main camera detection loop with real-time biometric canvas rendering
  useEffect(() => {
    if (cameraStatus !== 'granted' || modelStatus !== 'ready' || isSimulatingDemo) return;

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
  }, [cameraStatus, modelStatus, landmarkerRef, onCaptured, videoRef, isSimulatingDemo]);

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
            ? "The on-device face scan engine couldn't load. You can try our Instant AI Scan Demo with realistic face profiles or enter details manually."
            : "Camera permission is currently blocked or unavailable. You can allow it in your browser's address bar, or immediately experience the AI recommendation engine with our instant demo profiles."}
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            onClick={() => setShowDemoModal(true)}
            className="inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-scan px-6 text-sm font-semibold text-white shadow-lift transition-all hover:bg-scan-700 hover:shadow-md"
          >
            <SparklesIcon className="h-4 w-4" />
            <span>Choose an Instant Demo Face</span>
          </button>

          <button
            onClick={start}
            className="flex items-center justify-center gap-2 rounded-full border border-line bg-paper px-6 py-3 text-xs font-semibold text-ink-700 hover:bg-surface"
          >
            <RefreshCwIcon className="h-3.5 w-3.5 text-scan" />
            <span>Retry Camera Access</span>
          </button>

          <button
            onClick={onFallbackToManual}
            className="text-xs font-medium text-ink-500 hover:text-ink hover:underline pt-1"
          >
            Enter details manually without camera
          </button>
        </div>

        {/* Demo Modal */}
        {showDemoModal && renderDemoModal()}
      </div>
    );
  }

  function renderDemoModal() {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in">
        <div className="w-full max-w-md rounded-3xl bg-surface p-6 shadow-lift text-left border border-line">
          <div className="flex items-center justify-between border-b border-line pb-4">
            <div>
              <h3 className="font-display text-xl text-ink font-semibold">Test Instant Scan Demo</h3>
              <p className="text-xs text-ink-500">Pick any face shape to test real-time optical recommendations</p>
            </div>
            <button
              onClick={() => setShowDemoModal(false)}
              className="rounded-full p-1.5 text-ink-500 hover:bg-paper"
            >
              ✕
            </button>
          </div>

          <div className="mt-4 space-y-2.5">
            {DEMO_PROFILES.map((demo) => (
              <button
                key={demo.id}
                onClick={() => handleSelectDemo(demo)}
                className="flex w-full items-center gap-3.5 rounded-2xl border border-line bg-paper p-3.5 text-left transition-all hover:border-scan hover:bg-scan-50"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface text-2xl shadow-xs">
                  {demo.avatar}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-ink text-sm">{demo.name}</p>
                    <span className="rounded-full bg-scan-100 px-2 py-0.5 text-[10px] font-semibold text-scan-800 capitalize">
                      {demo.result.faceShape}
                    </span>
                  </div>
                  <p className="text-xs text-ink-500 truncate mt-0.5">{demo.description}</p>
                </div>
                <Maximize2Icon className="h-4 w-4 text-scan opacity-60" />
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl">
      {/* Top Header Bar */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          {faceDetected || isSimulatingDemo ? (
            <CheckCircle2Icon className="h-4 w-4 text-emerald-600 animate-pulse" />
          ) : (
            <span className="flex h-2.5 w-2.5 rounded-full bg-amber-400 animate-ping" />
          )}
          <span className="text-xs font-bold uppercase tracking-wider text-ink-700">
            {faceDetected || isSimulatingDemo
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
          <button
            onClick={() => setShowDemoModal(true)}
            className="flex items-center gap-1.5 rounded-full border border-scan/30 bg-scan-50 px-3.5 py-1.5 text-xs font-semibold text-scan-800 hover:bg-scan-100 shadow-2xs transition-colors"
          >
            <SparklesIcon className="h-3.5 w-3.5 text-scan" />
            <span>Demo Faces</span>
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
            <span className={`h-6 w-6 border-l-2 border-t-2 transition-colors duration-300 ${faceDetected || isSimulatingDemo ? 'border-scan' : 'border-amber-400/60'}`} />
            <span className={`h-6 w-6 border-r-2 border-t-2 transition-colors duration-300 ${faceDetected || isSimulatingDemo ? 'border-scan' : 'border-amber-400/60'}`} />
          </div>
          <div className="flex justify-between">
            <span className={`h-6 w-6 border-l-2 border-b-2 transition-colors duration-300 ${faceDetected || isSimulatingDemo ? 'border-scan' : 'border-amber-400/60'}`} />
            <span className={`h-6 w-6 border-r-2 border-b-2 transition-colors duration-300 ${faceDetected || isSimulatingDemo ? 'border-scan' : 'border-amber-400/60'}`} />
          </div>
        </div>

        {/* Prominent "No Face Found" Alert Overlay */}
        {!faceDetected && !isSimulatingDemo && cameraStatus === 'granted' && modelStatus === 'ready' && (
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
            stroke={faceDetected || isSimulatingDemo ? '#4D7C0F' : 'rgba(245, 158, 11, 0.65)'}
            strokeWidth={faceDetected || isSimulatingDemo ? '2.5' : '1.8'}
            strokeDasharray={faceDetected || isSimulatingDemo ? undefined : '8 6'}
            className="transition-all duration-300"
          />
        </svg>

        {/* Loading / Requesting Camera Overlay */}
        {(cameraStatus === 'requesting' || modelStatus === 'loading') && !isSimulatingDemo && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 bg-ink-950/85 text-white backdrop-blur-sm text-center">
            <Loader2Icon className="h-8 w-8 animate-spin text-scan" />
            <span className="mt-3 text-xs font-bold tracking-wider uppercase text-white/95">
              {cameraStatus === 'requesting' ? 'Initializing High-Res Camera…' : 'Loading On-Device 478pt Mesh…'}
            </span>

            {/* Slow initialization guidance with immediate action options */}
            {slowInit && (
              <div className="mt-4 max-w-sm rounded-2xl bg-white/10 p-3.5 text-xs text-white/90 backdrop-blur-md border border-white/15 animate-in fade-in">
                <p className="leading-snug">
                  Please tap <strong>Allow</strong> on your browser&apos;s camera prompt, or proceed immediately without camera:
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                  <button
                    onClick={() => setShowDemoModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-scan px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-scan-700 transition-colors"
                  >
                    <SparklesIcon className="h-3 w-3" />
                    <span>Try Demo Face</span>
                  </button>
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
        {(faceDetected || isSimulatingDemo) && (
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
        {(cameraStatus === 'granted' || isSimulatingDemo) && (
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
              {faceDetected || isSimulatingDemo
                ? '✓ Face Detected • Hold steady to complete scan'
                : 'Center your face within the guide frame to start scan'}
            </p>
          </div>
        )}
      </div>

      {/* Below Viewport Actions */}
      <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-3 px-1 text-xs">
        <button
          onClick={() => setShowDemoModal(true)}
          className="inline-flex items-center gap-2 rounded-full border border-scan/25 bg-scan-50 px-4 py-2 font-semibold text-scan-800 hover:bg-scan-100 transition-colors shadow-2xs"
        >
          <SparklesIcon className="h-3.5 w-3.5 text-scan" />
          <span>Instant Demo Profiles (Priya, Marcus, Elena, Kai)</span>
        </button>

        <button
          onClick={onFallbackToManual}
          className="font-medium text-ink-500 hover:text-ink hover:underline"
        >
          Enter measurements manually
        </button>
      </div>

      {/* Demo Selection Modal */}
      {showDemoModal && renderDemoModal()}
    </div>
  );
}
