import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import * as THREE from 'three';
import {
  CameraIcon,
  CameraOffIcon,
  RotateCcwIcon,
  SlidersIcon,
  SparklesIcon,
  UserXIcon,
  UploadIcon
} from 'lucide-react';
import { toast } from 'sonner';
import type { Product, ProductVariant, LensOption } from '../../types/product';
import { PRODUCTS } from '../../data/products';
import { useCamera } from '../../hooks/useCamera';
import { useFaceLandmarker } from '../../hooks/useFaceLandmarker';
import {
  buildTexturedGlassesModel,
  loadGltfGlassesModel,
  createHeadOccluderMesh,
  type Glasses3DParams
} from '../../utils/proceduralGlasses3D';
import { formatInr } from '../../utils/currency';

export interface ThreeGlassesViewerProps {
  product?: Product;
  selectedVariant?: ProductVariant;
  selectedLens?: LensOption;
  onProductChange?: (product: Product) => void;
  onClose?: () => void;
  className?: string;
  isModal?: boolean;
  engineMode?: '3d' | '2d';
  onToggleEngineMode?: () => void;
}

const BASE_UNIT_WIDTH = 120;

interface DemoModelFace {
  id: string;
  name: string;
  label: string;
  image: string;
  landmarks: {
    bridge: { x: number; y: number };
    eyeL: { x: number; y: number };
    eyeR: { x: number; y: number };
    noseTip: { x: number; y: number };
    chin: { x: number; y: number };
  };
}

const PRESET_MODELS: DemoModelFace[] = [
  {
    id: 'portrait-1',
    name: 'Aryan',
    label: 'Portrait • Diamond',
    image: '/models/aryan.jpg',
    landmarks: {
      bridge: { x: 0.51, y: 0.66 },
      eyeL: { x: 0.63, y: 0.68 },
      eyeR: { x: 0.39, y: 0.64 },
      noseTip: { x: 0.52, y: 0.82 },
      chin: { x: 0.52, y: 0.98 }
    }
  },
  {
    id: 'portrait-2',
    name: 'Model 1',
    label: 'Studio • Oval',
    image: '/models/model1.jpg',
    landmarks: {
      bridge: { x: 0.49, y: 0.45 },
      eyeL: { x: 0.59, y: 0.43 },
      eyeR: { x: 0.40, y: 0.43 },
      noseTip: { x: 0.49, y: 0.55 },
      chin: { x: 0.49, y: 0.79 }
    }
  },
  {
    id: 'portrait-3',
    name: 'Model 2',
    label: 'Studio • Square',
    image: '/models/model2.jpg',
    landmarks: {
      bridge: { x: 0.51, y: 0.43 },
      eyeL: { x: 0.61, y: 0.41 },
      eyeR: { x: 0.41, y: 0.41 },
      noseTip: { x: 0.51, y: 0.52 },
      chin: { x: 0.51, y: 0.76 }
    }
  }
];

export function ThreeGlassesViewer({
  product: initialProduct,
  selectedVariant: initialVariant,
  selectedLens: initialLens,
  onProductChange: _onProductChange,
  onClose,
  className = '',
  isModal = false
}: ThreeGlassesViewerProps) {

  // Active product from catalog (MUST be from available glasses on website)
  const [activeProduct, setActiveProduct] = useState<Product>(() => initialProduct || PRODUCTS[0]);
  const [activeVariant, setActiveVariant] = useState<ProductVariant>(() => {
    return initialVariant || (initialProduct || PRODUCTS[0]).variants[0];
  });
  const [activeLens, setActiveLens] = useState<LensOption>(() => {
    return initialLens || (initialProduct || PRODUCTS[0]).lensOptions[0];
  });

  // Keep in sync when parent updates product, variant, or lens
  useEffect(() => {
    if (initialProduct && initialProduct.id !== activeProduct.id) {
      setActiveProduct(initialProduct);
      setActiveVariant(initialVariant || initialProduct.variants[0]);
      setActiveLens(initialLens || initialProduct.lensOptions[0]);
      smoothRef.current.initialized = false;
    }
  }, [initialProduct, initialVariant, initialLens, activeProduct.id]);

  useEffect(() => {
    if (initialVariant && initialVariant.id !== activeVariant.id) {
      setActiveVariant(initialVariant);
    }
  }, [initialVariant, activeVariant.id]);

  useEffect(() => {
    if (initialLens && initialLens.id !== activeLens.id) {
      setActiveLens(initialLens);
    }
  }, [initialLens, activeLens.id]);

  // Calibration Controls
  const [scaleMultiplier, setScaleMultiplier] = useState(1.0);
  const [verticalOffset, setVerticalOffset] = useState(0.0);
  const [depthOffset, setDepthOffset] = useState(0.0);
  const [showFitAdjuster, setShowFitAdjuster] = useState(false);
  const [showTrackingMesh, setShowTrackingMesh] = useState(true);
  const [faceDetected, setFaceDetected] = useState(false);

  // Try-On Mode: Webcam vs Demo Model Face
  const [useModelFace, setUseModelFace] = useState(false);
  const [selectedModelIndex, setSelectedModelIndex] = useState(0);
  const [customPhotoUrl, setCustomPhotoUrl] = useState<string | null>(null);

  // Camera & FaceLandmarker via standard hooks
  const { videoRef, status: cameraStatus, start: startCamera, stop: stopCamera, reattach } = useCamera();
  const { landmarkerRef, status: landmarkerStatus } = useFaceLandmarker(cameraStatus === 'granted' || useModelFace);

  // Three.js References
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const meshCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.OrthographicCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const headGroupRef = useRef<THREE.Group | null>(null);
  const glassesMeshRef = useRef<THREE.Group | null>(null);
  const occluderMeshRef = useRef<THREE.Mesh | null>(null);
  const modelImgRef = useRef<HTMLImageElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const rafRef = useRef<number | null>(null);

  // Smoothing state for EMA interpolation
  const smoothRef = useRef({
    x: 0,
    y: 0,
    roll: 0,
    yaw: 0,
    pitch: 0,
    initialized: false
  });

  // Start camera on mount if not in model face mode
  useEffect(() => {
    if (!useModelFace) {
      startCamera();
    }
    return () => {
      stopCamera();
    };
  }, [startCamera, stopCamera, useModelFace]);

  // When camera status becomes granted, ensure reattach is called
  useEffect(() => {
    if (cameraStatus === 'granted' && !useModelFace) {
      reattach();
    }
  }, [cameraStatus, useModelFace, reattach]);

  // Active Model Face
  const currentModelFace = useMemo(() => {
    if (customPhotoUrl) {
      return {
        id: 'custom-photo',
        name: 'My Photo',
        label: 'Uploaded Photo',
        image: customPhotoUrl,
        landmarks: PRESET_MODELS[0].landmarks
      };
    }
    return PRESET_MODELS[selectedModelIndex] || PRESET_MODELS[0];
  }, [selectedModelIndex, customPhotoUrl]);

  // 1. Initialize Three.js Orthographic Scene
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true
    });
    renderer.setPixelRatio(1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // Orthographic Camera: 1 Three.js unit = 1 pixel
    const camera = new THREE.OrthographicCamera(-320, 320, 240, -240, 0.1, 3000);
    camera.position.set(0, 0, 1000);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    // Realistic Three-Point Studio Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.4);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
    keyLight.position.set(200, 300, 400);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 1.0);
    fillLight.position.set(-250, -100, 300);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffedd5, 1.5);
    rimLight.position.set(0, 400, -300);
    scene.add(rimLight);

    // Parent Head Group
    const headGroup = new THREE.Group();
    headGroup.name = 'HeadGroup';
    scene.add(headGroup);
    headGroupRef.current = headGroup;

    return () => {
      renderer.dispose();
      scene.clear();
    };
  }, []);

  // 2. Rebuild 3D Model when product, variant, or lens changes
  const rebuildGlasses = useCallback(() => {
    const headGroup = headGroupRef.current;
    if (!headGroup) return;

    let cancelled = false;

    const disposeGroup = (grp: THREE.Group | null) => {
      if (!grp) return;
      headGroup.remove(grp);
      grp.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material?.dispose();
        }
      });
    };

    // Clean up old meshes
    disposeGroup(glassesMeshRef.current);
    glassesMeshRef.current = null;

    if (occluderMeshRef.current) {
      headGroup.remove(occluderMeshRef.current);
      occluderMeshRef.current.geometry?.dispose();
      (occluderMeshRef.current.material as THREE.Material)?.dispose();
      occluderMeshRef.current = null;
    }

    // Build head occluder
    const occluder = createHeadOccluderMesh(BASE_UNIT_WIDTH);
    headGroup.add(occluder);
    occluderMeshRef.current = occluder;

    // Build 3D glasses model matching product silhouette & active variant
    const params: Glasses3DParams = {
      shape: activeProduct.shape,
      material: activeProduct.material,
      colorHex: activeVariant?.colorHex || '#1C1917',
      frameWidthMm: activeProduct.frameWidthMm,
      lensTintHex:
        activeLens?.id === 'blue-light'
          ? '#3B82F6'
          : activeLens?.id === 'photochromic'
            ? '#4A3B2C'
            : '#1E293B',
      lensOpacity: activeLens?.id === 'standard' ? 0.20 : 0.45,
      modelUrl: activeProduct.tags?.find((t) => t.startsWith('model:'))?.slice(6) || undefined
    };

    // Show studio-textured fallback immediately, then swap in real GLTF 3D model once loaded
    const fallback = buildTexturedGlassesModel(params, BASE_UNIT_WIDTH);
    headGroup.add(fallback);
    glassesMeshRef.current = fallback;

    loadGltfGlassesModel(params, BASE_UNIT_WIDTH)
      .then((gltfGroup) => {
        if (cancelled || headGroupRef.current !== headGroup) return;
        disposeGroup(glassesMeshRef.current);
        headGroup.add(gltfGroup);
        glassesMeshRef.current = gltfGroup;
      })
      .catch(() => {
        // Keep studio-textured fallback if GLTF fails to load
      });

    return () => {
      cancelled = true;
    };
  }, [activeProduct, activeVariant, activeLens]);

  // Trigger rebuild when product, variant, or lens changes
  useEffect(() => {
    const cleanup = rebuildGlasses();
    return () => {
      cleanup?.();
    };
  }, [rebuildGlasses]);

  // 3. Main Tracking & Render Loop (handles both live webcam and model face mode)
  useEffect(() => {
    let active = true;

    const loop = () => {
      if (!active) return;

      const canvas = canvasRef.current;
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const camera = cameraRef.current;
      const headGroup = headGroupRef.current;

      if (!canvas || !renderer || !scene || !camera || !headGroup) {
        rafRef.current = requestAnimationFrame(loop);
        return;
      }

      if (useModelFace) {
        // =========================================================
        // MODEL FACE / DEMO MODE
        // =========================================================
        const img = modelImgRef.current;
        const W = img?.clientWidth || canvas.parentElement?.clientWidth || 640;
        const H = img?.clientHeight || canvas.parentElement?.clientHeight || 480;

        if (canvas.width !== W || canvas.height !== H) {
          canvas.width = W;
          canvas.height = H;
          renderer.setSize(W, H, false);
          camera.left = -W / 2;
          camera.right = W / 2;
          camera.top = H / 2;
          camera.bottom = -H / 2;
          camera.updateProjectionMatrix();
        }

        const lm = currentModelFace.landmarks;
        let bridgeX = lm.bridge.x * W - W / 2;
        let eyeLx = lm.eyeL.x * W;
        let eyeLy = (0.5 - lm.eyeL.y) * H;
        let eyeRx = lm.eyeR.x * W;
        let eyeRy = (0.5 - lm.eyeR.y) * H;
        let dx = eyeLx - eyeRx;
        let dy = eyeLy - eyeRy;
        let eyeSpan = Math.hypot(dx, (lm.eyeL.y - lm.eyeR.y) * H);
        let noseX = lm.noseTip.x * W;
        let midEyeY_screen = ((lm.eyeL.y + lm.eyeR.y) / 2) * H;
        let noseY_screen = lm.noseTip.y * H;
        let chinY_screen = lm.chin.y * H;

        // Attempt real-time MediaPipe 478pt landmark inference on model photo if available
        const landmarker = landmarkerRef.current;
        if (landmarker && modelImgRef.current && modelImgRef.current.complete) {
          try {
            landmarker.setOptions({ runningMode: 'IMAGE' });
            const dynamicRes = landmarker.detect(modelImgRef.current);
            const dynamicLm = dynamicRes?.faceLandmarks?.[0];
            if (dynamicLm && dynamicLm.length >= 468) {
              const b = dynamicLm[168] || dynamicLm[6];
              const l = dynamicLm[263] || dynamicLm[0];
              const r = dynamicLm[33] || dynamicLm[0];
              const n = dynamicLm[1] || dynamicLm[168];
              const c = dynamicLm[152] || dynamicLm[1];
              bridgeX = b.x * W - W / 2;
              eyeLx = l.x * W;
              eyeLy = (0.5 - l.y) * H;
              eyeRx = r.x * W;
              eyeRy = (0.5 - r.y) * H;
              dx = eyeLx - eyeRx;
              dy = eyeLy - eyeRy;
              eyeSpan = Math.hypot(dx, (l.y - r.y) * H);
              noseX = n.x * W;
              midEyeY_screen = ((l.y + r.y) / 2) * H;
              noseY_screen = n.y * H;
              chinY_screen = c.y * H;
            }
          } catch {
            // Silently fall back to calibrated preset
          }
        }

        const frameRatio = (activeProduct.frameWidthMm || 136) / 136;
        const currentTargetWidth = (eyeSpan * 1.44 * frameRatio) * scaleMultiplier;
        const targetScale = currentTargetWidth / BASE_UNIT_WIDTH;

        headGroup.scale.set(targetScale, targetScale, targetScale);
        const targetRoll = Math.atan2(dy, dx);
        const midEyeX = (eyeLx + eyeRx) / 2;
        const midEyeY = (eyeLy + eyeRy) / 2;
        const targetYaw = Math.max(-0.55, Math.min(0.55, ((noseX - midEyeX) / (eyeSpan * 0.45))));
        const faceH = Math.max(chinY_screen - midEyeY_screen, 40);
        const pitchRatio = (noseY_screen - midEyeY_screen) / faceH;
        const targetPitch = Math.max(-0.22, Math.min(0.22, (0.42 - pitchRatio) * 1.1));

        headGroup.position.set(
          bridgeX,
          midEyeY + (verticalOffset * 8),
          depthOffset * 8
        );
        headGroup.rotation.set(targetPitch, targetYaw, targetRoll);
        headGroup.visible = true;
        setFaceDetected(true);
      } else {
        // =========================================================
        // LIVE WEBCAM MODE
        // =========================================================
        if (cameraStatus !== 'granted') {
          rafRef.current = requestAnimationFrame(loop);
          return;
        }

        const video = videoRef.current;
        if (!video || video.readyState < 2) {
          rafRef.current = requestAnimationFrame(loop);
          return;
        }

        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          renderer.setSize(video.videoWidth, video.videoHeight, false);

          camera.left = -video.videoWidth / 2;
          camera.right = video.videoWidth / 2;
          camera.top = video.videoHeight / 2;
          camera.bottom = -video.videoHeight / 2;
          camera.updateProjectionMatrix();
        }

        const W = canvas.width;
        const H = canvas.height;
        const landmarker = landmarkerRef.current;

        if (landmarker) {
          let results: any = null;
          try {
            landmarker.setOptions({ runningMode: 'VIDEO' });
            results = landmarker.detectForVideo(video, performance.now());
          } catch {
            // ignore
          }

          const landmarks = results?.faceLandmarks?.[0];

          if (landmarks && landmarks.length >= 468) {
            setFaceDetected(true);
            headGroup.visible = true;

            const bridge = landmarks[168] || landmarks[6];
            const eyeL = landmarks[263] || landmarks[0];
            const eyeR = landmarks[33] || landmarks[0];
            const irisL = landmarks[473] || eyeL;
            const irisR = landmarks[468] || eyeR;
            const noseTip = landmarks[1] || landmarks[168];
            const chin = landmarks[152] || landmarks[1];

            const avgIrisXNorm = (irisL.x + irisR.x) / 2;
            const avgIrisYNorm = (irisL.y + irisR.y) / 2;
            const anchorX = (bridge.x * 0.55 + avgIrisXNorm * 0.45) * W - W / 2;
            const anchorY = (0.5 - avgIrisYNorm) * H;

            const eyeLx = eyeL.x * W;
            const eyeLy = (0.5 - eyeL.y) * H;
            const eyeRx = eyeR.x * W;
            const eyeRy = (0.5 - eyeR.y) * H;

            const dx = eyeLx - eyeRx;
            const dy = eyeLy - eyeRy;
            const eyeSpan = Math.hypot(dx, (eyeL.y - eyeR.y) * H);

            const frameRatio = (activeProduct.frameWidthMm || 136) / 136;
            const currentTargetWidth = (eyeSpan * 1.54 * frameRatio) * scaleMultiplier;
            const targetScale = currentTargetWidth / BASE_UNIT_WIDTH;

            headGroup.scale.set(targetScale, targetScale, targetScale);

            const targetRoll = Math.atan2(dy, dx);
            const midEyeX = (eyeLx + eyeRx) / 2;
            const noseX = noseTip.x * W;
            const targetYaw = Math.max(-0.55, Math.min(0.55, ((noseX - midEyeX) / (eyeSpan * 0.45))));

            const midEyeY_screen = ((eyeL.y + eyeR.y) / 2) * H;
            const noseY_screen = noseTip.y * H;
            const chinY_screen = chin.y * H;
            const faceH = Math.max(chinY_screen - midEyeY_screen, 40);
            const pitchRatio = (noseY_screen - midEyeY_screen) / faceH;
            const targetPitch = Math.max(-0.22, Math.min(0.22, (0.42 - pitchRatio) * 1.1));

            const s = smoothRef.current;
            if (!s.initialized) {
              s.x = anchorX;
              s.y = anchorY;
              s.roll = targetRoll;
              s.yaw = targetYaw;
              s.pitch = targetPitch;
              s.initialized = true;
            } else {
              const alpha = 0.35;
              s.x = s.x * (1 - alpha) + anchorX * alpha;
              s.y = s.y * (1 - alpha) + anchorY * alpha;

              let dRoll = targetRoll - s.roll;
              while (dRoll > Math.PI) dRoll -= Math.PI * 2;
              while (dRoll < -Math.PI) dRoll += Math.PI * 2;
              s.roll = s.roll + dRoll * alpha;

              s.yaw = s.yaw * (1 - alpha) + targetYaw * alpha;
              s.pitch = s.pitch * (1 - alpha) + targetPitch * alpha;
            }

            headGroup.position.set(
              s.x,
              s.y + (verticalOffset * 8) + Math.round(eyeSpan * 0.08),
              depthOffset * 8
            );

            headGroup.rotation.set(s.pitch, s.yaw, s.roll);

            // Optional face-tracking mesh overlay
            const meshCanvas = meshCanvasRef.current;
            if (meshCanvas) {
              if (meshCanvas.width !== W || meshCanvas.height !== H) {
                meshCanvas.width = W;
                meshCanvas.height = H;
              }
              const mctx = meshCanvas.getContext('2d');
              if (mctx) {
                mctx.clearRect(0, 0, W, H);
                if (showTrackingMesh) {
                  mctx.strokeStyle = 'rgba(77, 124, 15, 0.55)';
                  mctx.lineWidth = 1.5;
                  const contour = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109, 10];
                  mctx.beginPath();
                  contour.forEach((idx, i) => {
                    const pt = landmarks[idx] || landmarks[0];
                    if (i === 0) mctx.moveTo(pt.x * W, pt.y * H);
                    else mctx.lineTo(pt.x * W, pt.y * H);
                  });
                  mctx.stroke();

                  mctx.fillStyle = 'rgba(132, 204, 22, 0.9)';
                  [33, 263, 468, 473, 168, 1, 152].forEach((idx) => {
                    const pt = landmarks[idx];
                    if (pt) {
                      mctx.beginPath();
                      mctx.arc(pt.x * W, pt.y * H, 2.5, 0, Math.PI * 2);
                      mctx.fill();
                    }
                  });
                }
              }
            }
          } else {
            setFaceDetected(false);
            headGroup.visible = false;
            const meshCanvas = meshCanvasRef.current;
            if (meshCanvas) {
              const mctx = meshCanvas.getContext('2d');
              mctx?.clearRect(0, 0, meshCanvas.width, meshCanvas.height);
            }
          }
        }
      }

      renderer.render(scene, camera);
      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);

    return () => {
      active = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [
    useModelFace,
    currentModelFace,
    cameraStatus,
    scaleMultiplier,
    verticalOffset,
    depthOffset,
    showTrackingMesh,
    activeProduct.frameWidthMm
  ]);

  // Snapshot Capture (works for both live webcam and model face)
  const handleCaptureSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const offscreen = document.createElement('canvas');
    const ctx = offscreen.getContext('2d');
    if (!ctx) return;

    if (useModelFace) {
      const img = modelImgRef.current;
      if (!img) return;
      offscreen.width = canvas.width;
      offscreen.height = canvas.height;

      ctx.save();
      ctx.translate(offscreen.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0, offscreen.width, offscreen.height);
      ctx.drawImage(canvas, 0, 0, offscreen.width, offscreen.height);
      ctx.restore();
    } else {
      const video = videoRef.current;
      if (!video) return;
      offscreen.width = video.videoWidth || 1280;
      offscreen.height = video.videoHeight || 720;

      ctx.save();
      ctx.translate(offscreen.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(video, 0, 0, offscreen.width, offscreen.height);
      ctx.drawImage(canvas, 0, 0, offscreen.width, offscreen.height);
      ctx.restore();
    }

    const dataUrl = offscreen.toDataURL('image/png');
    const link = document.createElement('a');
    link.download = `radar-3d-${activeProduct.id}-${Date.now()}.png`;
    link.href = dataUrl;
    link.click();

    toast.success(`Captured snapshot of ${activeProduct.name}!`);
  };

  // Photo Upload Handler
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setCustomPhotoUrl(reader.result);
          setUseModelFace(true);
          toast.success('Uploaded photo applied for 3D Try-On!');
        }
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className={`relative flex flex-col h-full w-full overflow-hidden bg-ink-950 text-white ${className}`}>
      {/* Top Header Bar */}
      <div className="z-20 flex items-center justify-between gap-2 border-b border-white/10 bg-black/75 px-3.5 py-2.5 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary-600 text-white shadow-xs">
            <SparklesIcon className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate font-display text-xs font-semibold text-white sm:text-sm">
              {activeProduct.name} • 3D Try-On
            </h3>
            <p className="truncate text-[10px] text-ink-300 sm:text-[11px]">
              {activeProduct.brand} • {activeProduct.frameWidthMm}mm • {formatInr(activeProduct.price)}
            </p>
          </div>
        </div>

        {/* Clean, Uniform Single-Row Header Controls */}
        <div className="flex shrink-0 items-center gap-1.5">
          {/* 3D WebGL Badge */}
          <span className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-primary-600 px-2.5 text-[11px] font-semibold text-white shadow-xs">
            <SparklesIcon className="h-3 w-3 shrink-0" />
            <span>3D WebGL</span>
          </span>

          {/* Tracking On Toggle */}
          <button
            onClick={() => setShowTrackingMesh((v) => !v)}
            className={`inline-flex !min-h-0 h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[11px] font-medium transition-all ${
              showTrackingMesh
                ? 'bg-primary-600 text-white shadow-xs'
                : 'border border-white/20 bg-white/10 text-white/90 hover:bg-white/20'
            }`}
            title="Toggle facial landmark tracking overlay"
          >
            <span>{showTrackingMesh ? 'Tracking On' : 'Tracking Off'}</span>
          </button>

          {/* Fit Calibration Toggle */}
          <button
            onClick={() => setShowFitAdjuster((v) => !v)}
            className={`inline-flex !min-h-0 h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[11px] font-medium transition-all ${
              showFitAdjuster
                ? 'bg-primary-600 text-white'
                : 'border border-white/20 bg-white/10 text-white/90 hover:bg-white/20'
            }`}
            title="Calibrate frame width and vertical fit"
          >
            <SlidersIcon className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">Fit</span>
          </button>

          {/* Snapshot Button */}
          <button
            onClick={handleCaptureSnapshot}
            className="inline-flex !min-h-0 h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-white px-3 text-[11px] font-bold text-ink shadow-sm transition-transform hover:scale-105 active:scale-95"
            title="Take a snapshot with glasses"
          >
            <CameraIcon className="h-3.5 w-3.5 shrink-0 text-ink" />
            <span>Snapshot</span>
          </button>

          {!isModal && onClose && (
            <button
              onClick={onClose}
              className="ml-0.5 inline-flex !min-h-0 h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-300 transition-colors hover:bg-white/10 hover:text-white"
              aria-label="Close try-on"
            >
              <RotateCcwIcon className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Model Face Selector Bar (visible when in Model Face mode) */}
      {useModelFace && (
        <div className="z-20 flex items-center justify-between gap-2 border-b border-white/10 bg-amber-950/40 px-3.5 py-1.5 backdrop-blur-md">
          <div className="flex items-center gap-1.5 overflow-x-auto text-xs py-0.5">
            <span className="text-[10px] uppercase tracking-wider font-semibold text-amber-300 mr-1 shrink-0">
              Model:
            </span>
            {PRESET_MODELS.map((m, idx) => (
              <button
                key={m.id}
                onClick={() => {
                  setCustomPhotoUrl(null);
                  setSelectedModelIndex(idx);
                }}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-all shrink-0 ${
                  !customPhotoUrl && selectedModelIndex === idx
                    ? 'bg-amber-500 text-white font-semibold'
                    : 'bg-black/40 text-amber-100 hover:bg-black/60'
                }`}
              >
                {m.name}
              </button>
            ))}

            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-white hover:bg-white/20 shrink-0"
            >
              <UploadIcon className="h-3 w-3" />
              <span>Upload Photo</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handlePhotoUpload}
            />
          </div>

          <button
            onClick={() => {
              setUseModelFace(false);
              startCamera();
            }}
            className="text-[10px] text-amber-200 underline hover:text-white shrink-0"
          >
            Switch to Live Camera
          </button>
        </div>
      )}

      {/* Main Viewport Container */}
      <div
        className={
          isModal
            ? 'relative flex-1 overflow-hidden bg-black min-h-[340px]'
            : 'relative aspect-[4/3] w-full overflow-hidden bg-black'
        }
      >
        {/* Unified Mirrored Feed: Both video/image and canvas mirror synchronously */}
        <div className="absolute inset-0" style={{ transform: 'scaleX(-1)' }}>
          {useModelFace ? (
            <img
              ref={modelImgRef}
              src={currentModelFace.image}
              alt={currentModelFace.name}
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              onLoadedMetadata={(e) => {
                const v = e.target as HTMLVideoElement;
                v.play().catch(() => {});
              }}
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}

          <canvas
            ref={canvasRef}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
          <canvas
            ref={meshCanvasRef}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
        </div>

        {/* Loading / Error States for Webcam Mode */}
        {!useModelFace && cameraStatus === 'requesting' && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/85 p-6 text-center">
            <div className="h-10 w-10 animate-spin rounded-full border-3 border-primary-500 border-t-transparent" />
            <p className="mt-4 font-display text-sm font-semibold text-white">
              Starting High-Res 3D Camera...
            </p>
            <p className="mt-1 text-xs text-ink-300">
              100% on-device WebGL tracking. Your camera images stay in your browser.
            </p>
            <button
              onClick={() => setUseModelFace(true)}
              className="mt-4 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
            >
              Or Try with Model Faces
            </button>
          </div>
        )}

        {!useModelFace && cameraStatus === 'denied' && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/90 p-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-500/20 text-red-400">
              <UserXIcon className="h-6 w-6" />
            </div>
            <h4 className="mt-3 font-display text-base font-semibold text-white">
              Camera Access Denied
            </h4>
            <p className="mt-1 max-w-sm text-xs text-ink-300">
              Please allow camera permissions in your browser address bar to try on glasses in 3D.
            </p>
            <div className="mt-4 flex items-center gap-3">
              <button
                onClick={startCamera}
                className="rounded-full bg-primary-600 px-5 py-2 text-xs font-semibold text-white hover:bg-primary-700"
              >
                Retry Camera
              </button>
              <button
                onClick={() => setUseModelFace(true)}
                className="rounded-full border border-white/20 bg-white/10 px-5 py-2 text-xs font-semibold text-white hover:bg-white/20"
              >
                Try on Model Face
              </button>
            </div>
          </div>
        )}

        {!useModelFace && cameraStatus === 'unavailable' && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/90 p-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/20 text-amber-400">
              <CameraOffIcon className="h-6 w-6" />
            </div>
            <h4 className="mt-3 font-display text-base font-semibold text-white">
              Webcam Not Detected or In Use
            </h4>
            <p className="mt-1 max-w-sm text-xs text-ink-300">
              Your camera could not be accessed. You can still experience our full 3D Virtual Try-On using realistic model portraits.
            </p>
            <div className="mt-4 flex items-center gap-3">
              <button
                onClick={startCamera}
                className="rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20"
              >
                Retry Camera
              </button>
              <button
                onClick={() => setUseModelFace(true)}
                className="rounded-full bg-primary-600 px-5 py-2 text-xs font-semibold text-white hover:bg-primary-700"
              >
                Try on Model Face
              </button>
            </div>
          </div>
        )}

        {/* Live Face Detection Guidance Pill */}
        {!useModelFace && cameraStatus === 'granted' && !faceDetected && (
          <div className="pointer-events-none absolute top-4 left-1/2 z-20 -translate-x-1/2 rounded-full border border-amber-500/40 bg-amber-950/80 px-3.5 py-1.5 text-xs font-medium text-amber-200 backdrop-blur-md">
            Position your face in the center of the camera
          </div>
        )}

        {/* MediaPipe Model Loading Badge */}
        {!useModelFace && cameraStatus === 'granted' && landmarkerStatus === 'loading' && (
          <div className="pointer-events-none absolute bottom-4 left-4 z-20 flex items-center gap-2 rounded-full bg-black/70 px-3 py-1 text-[11px] text-white/80 backdrop-blur-md border border-white/10">
            <span className="h-2 w-2 rounded-full bg-primary-500 animate-pulse" />
            <span>Loading face tracking...</span>
          </div>
        )}

        {/* Fit Adjuster Panel */}
        {showFitAdjuster && (
          <div className="absolute top-4 right-4 z-30 w-64 rounded-2xl border border-white/15 bg-ink-950/90 p-3.5 text-xs shadow-2xl backdrop-blur-md animate-in fade-in duration-100">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <span className="font-semibold text-white">Calibrate 3D Fit</span>
              <button
                onClick={() => {
                  setScaleMultiplier(1.0);
                  setVerticalOffset(0.0);
                  setDepthOffset(0.0);
                }}
                className="text-[10px] text-ink-400 hover:text-white"
              >
                Reset
              </button>
            </div>

            <div className="mt-2.5 space-y-2.5">
              <div>
                <div className="flex justify-between text-[11px] text-ink-300">
                  <span>Frame Width</span>
                  <span>{Math.round(scaleMultiplier * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0.85"
                  max="1.20"
                  step="0.01"
                  value={scaleMultiplier}
                  onChange={(e) => setScaleMultiplier(parseFloat(e.target.value))}
                  className="mt-1 w-full accent-primary-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-ink-300">
                  <span>Height Offset</span>
                  <span>
                    {verticalOffset > 0 ? `+${verticalOffset.toFixed(1)}` : verticalOffset.toFixed(1)}
                  </span>
                </div>
                <input
                  type="range"
                  min="-2.0"
                  max="2.0"
                  step="0.1"
                  value={verticalOffset}
                  onChange={(e) => setVerticalOffset(parseFloat(e.target.value))}
                  className="mt-1 w-full accent-primary-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-ink-300">
                  <span>Depth (Z)</span>
                  <span>{depthOffset > 0 ? `+${depthOffset.toFixed(1)}` : depthOffset.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min="-2.0"
                  max="2.0"
                  step="0.1"
                  value={depthOffset}
                  onChange={(e) => setDepthOffset(parseFloat(e.target.value))}
                  className="mt-1 w-full accent-primary-500"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
