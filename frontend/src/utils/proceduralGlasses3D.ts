import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { FrameShape, FrameMaterial } from '../types/product';
import framesMeta from '../data/framesMetadata.json';

interface FrameMetaEntry {
  file: string;
  width: number;
  height: number;
  opticalWidth: number;
  opticalHeight: number;
  opticalCenterX: number;
  opticalCenterY: number;
  hingeLeftX: number;
  hingeLeftY: number;
  hingeRightX: number;
  hingeRightY: number;
  defaultColorHex?: string;
}

const typedFramesMeta = framesMeta as Record<string, FrameMetaEntry>;

export interface Glasses3DParams {
  shape: FrameShape;
  material: FrameMaterial;
  colorHex: string;
  frameWidthMm?: number;
  lensTintHex?: string;
  lensOpacity?: number;
  modelUrl?: string;
}

/**
 * Creates an invisible 3D head occluder mesh.
 * Placed strictly behind the facial plane (Z < -15px).
 * ColorWrite is false, depthWrite is true.
 * When wearer rotates head left or right, temple arms recede behind the skull depth buffer.
 * It NEVER clips or obscures the front frames or bridge.
 */
export function createHeadOccluderMesh(unitScale: number = 120): THREE.Mesh {
  const geo = new THREE.SphereGeometry(1, 32, 24);
  // Ellipsoid scaled to human cranial proportions
  geo.scale(unitScale * 0.44, unitScale * 0.60, unitScale * 0.42);

  const mat = new THREE.MeshBasicMaterial({
    colorWrite: false,
    depthWrite: true
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'HeadOccluder';
  // Center is at Z = -0.58 * unitScale (-70px).
  // With Z-radius of 0.42 * unitScale (50px), front apex is at Z = -20px.
  // Glasses are at Z = 0, so occluder is ALWAYS safely behind front rims & bridge.
  mesh.position.set(0, -unitScale * 0.05, -unitScale * 0.58);
  mesh.renderOrder = 0;
  return mesh;
}

/**
 * Creates PBR material for frames based on product material and variant color.
 */
function getFrameMaterial(colorHex: string, material: FrameMaterial): THREE.Material {
  const col = new THREE.Color(colorHex);
  const isClear =
    colorHex.toLowerCase() === '#e6e1d6' ||
    colorHex.toLowerCase() === '#e2e8f0' ||
    colorHex.toLowerCase() === '#ffffff';

  if (material === 'metal' || material === 'titanium') {
    return new THREE.MeshStandardMaterial({
      color: col,
      metalness: 0.92,
      roughness: 0.22,
      depthTest: true
    });
  }

  if (isClear) {
    return new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transmission: 0.88,
      transparent: true,
      opacity: 0.95,
      roughness: 0.08,
      ior: 1.5,
      depthTest: true
    });
  }

  // Premium lustrous Italian acetate
  return new THREE.MeshStandardMaterial({
    color: col,
    metalness: 0.06,
    roughness: 0.26,
    depthTest: true
  });
}

/**
 * Creates semi-transparent AR lens material with subtle realistic reflection.
 */
function getLensMaterial(tintHex: string = '#1E293B', opacity: number = 0.25): THREE.Material {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(tintHex),
    transparent: true,
    opacity: Math.max(0.12, opacity),
    roughness: 0.04,
    metalness: 0.08,
    transmission: 0.72,
    ior: 1.52,
    depthWrite: false,
    depthTest: true
  });
}

/**
 * Builds the 3D procedural glasses model scaled in screen-space units (pixels).
 * Center (0, 0, 0) is the nasal bridge resting point.
 * Frame span: BASE_UNIT_WIDTH (120px).
 */
export function buildGlassesModel(params: Glasses3DParams, targetWidth: number): THREE.Group {
  const group = new THREE.Group();
  group.name = `Glasses3D-${params.shape}`;

  const frameMat = getFrameMaterial(params.colorHex, params.material);
  const lensMat = getLensMaterial(params.lensTintHex, params.lensOpacity);
  const hardwareMat = new THREE.MeshStandardMaterial({
    color: params.colorHex.toUpperCase() === '#C9A24B' ? 0xe8c56a : 0xd1d5db,
    metalness: 0.92,
    roughness: 0.18,
    depthTest: true
  });

  const totalW = targetWidth; // 120
  const eyeOffset = totalW * 0.26; // 31.2px from center to each lens center
  const lensW = totalW * 0.38; // 45.6px lens width
  const templeLength = totalW * 0.92; // 110px temple length into -Z

  const s = params.shape;

  // Frame profile thickness (sleek luxury proportions, NOT heavy plumbing pipes)
  const isMetal = params.material === 'metal' || params.material === 'titanium' || s === 'aviator' || s === 'rimless';
  const tubeR = isMetal ? Math.max(0.9, totalW * 0.009) : Math.max(1.8, totalW * 0.017);

  if (s === 'aviator') {
    // -------------------------------------------------------------
    // AVIATOR: Classic teardrop wire frames, double brow bar & bridge
    // -------------------------------------------------------------
    const rx = lensW * 0.48;
    const ry = lensW * 0.44;

    [-eyeOffset, eyeOffset].forEach((sideX) => {
      // Teardrop shape
      const curve = new THREE.EllipseCurve(sideX, -ry * 0.15, rx, ry, 0, Math.PI * 2, false, 0);
      const pts = curve.getPoints(36).map((p) => new THREE.Vector3(p.x, p.y, 0));
      const rimGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 36, tubeR, 8, true);
      const rimMesh = new THREE.Mesh(rimGeo, frameMat);
      rimMesh.renderOrder = 1;
      group.add(rimMesh);

      // Lens
      const lensShape = new THREE.Shape();
      pts.forEach((p, i) => {
        if (i === 0) lensShape.moveTo(p.x - sideX, p.y);
        else lensShape.lineTo(p.x - sideX, p.y);
      });
      const lensMesh = new THREE.Mesh(new THREE.ShapeGeometry(lensShape), lensMat);
      lensMesh.position.set(sideX, 0, 0);
      lensMesh.renderOrder = 2;
      group.add(lensMesh);
    });

    // Top Brow Bar
    const topBarCurve = new THREE.LineCurve3(
      new THREE.Vector3(-eyeOffset + rx * 0.85, ry * 0.72, 0),
      new THREE.Vector3(eyeOffset - rx * 0.85, ry * 0.72, 0)
    );
    const topBar = new THREE.Mesh(new THREE.TubeGeometry(topBarCurve, 12, tubeR * 0.9, 8, false), frameMat);
    topBar.renderOrder = 1;
    group.add(topBar);

    // Lower Bridge (connecting inner rims directly over nose)
    const bridgeCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-eyeOffset + rx * 0.88, ry * 0.15, 0),
      new THREE.Vector3(0, ry * 0.35, 0),
      new THREE.Vector3(eyeOffset - rx * 0.88, ry * 0.15, 0)
    );
    const bridgeMesh = new THREE.Mesh(new THREE.TubeGeometry(bridgeCurve, 12, tubeR, 8, false), frameMat);
    bridgeMesh.renderOrder = 1;
    group.add(bridgeMesh);

    // Wire Temple Arms extending back into -Z
    [-eyeOffset - rx, eyeOffset + rx].forEach((hx) => {
      const armCurve = new THREE.CubicBezierCurve3(
        new THREE.Vector3(hx, ry * 0.3, 0),
        new THREE.Vector3(hx * 0.98, ry * 0.25, -templeLength * 0.4),
        new THREE.Vector3(hx * 0.95, ry * 0.1, -templeLength * 0.8),
        new THREE.Vector3(hx * 0.93, -ry * 0.5, -templeLength)
      );
      const arm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 24, tubeR, 8, false), frameMat);
      arm.renderOrder = 1;
      group.add(arm);
    });
  } else if (s === 'round' || s === 'oval') {
    // -------------------------------------------------------------
    // ROUND & OVAL: Arched bridge, round rims, refined temples
    // -------------------------------------------------------------
    const rx = lensW * 0.46;
    const ry = s === 'oval' ? lensW * 0.36 : lensW * 0.46;

    [-eyeOffset, eyeOffset].forEach((sideX) => {
      const curve = new THREE.EllipseCurve(sideX, -ry * 0.08, rx, ry, 0, Math.PI * 2, false, 0);
      const pts = curve.getPoints(36).map((p) => new THREE.Vector3(p.x, p.y, 0));
      const rimGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 36, tubeR, 8, true);
      const rimMesh = new THREE.Mesh(rimGeo, frameMat);
      rimMesh.renderOrder = 1;
      group.add(rimMesh);

      const lensShape = new THREE.Shape();
      pts.forEach((p, i) => {
        if (i === 0) lensShape.moveTo(p.x - sideX, p.y);
        else lensShape.lineTo(p.x - sideX, p.y);
      });
      const lensMesh = new THREE.Mesh(new THREE.ShapeGeometry(lensShape), lensMat);
      lensMesh.position.set(sideX, 0, 0);
      lensMesh.renderOrder = 2;
      group.add(lensMesh);
    });

    // Elegant Keyhole Bridge arching over nose
    const bridgeCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-eyeOffset + rx * 0.92, -ry * 0.08, 0),
      new THREE.Vector3(0, ry * 0.38, 0),
      new THREE.Vector3(eyeOffset - rx * 0.92, -ry * 0.08, 0)
    );
    const bridge = new THREE.Mesh(new THREE.TubeGeometry(bridgeCurve, 12, tubeR * 0.95, 8, false), frameMat);
    bridge.renderOrder = 1;
    group.add(bridge);

    // Temple Arms
    [-eyeOffset - rx, eyeOffset + rx].forEach((hx) => {
      const armCurve = new THREE.CubicBezierCurve3(
        new THREE.Vector3(hx, ry * 0.1, 0),
        new THREE.Vector3(hx * 0.98, ry * 0.08, -templeLength * 0.45),
        new THREE.Vector3(hx * 0.95, 0, -templeLength * 0.8),
        new THREE.Vector3(hx * 0.93, -ry * 0.5, -templeLength)
      );
      const arm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 24, tubeR * 0.95, 8, false), frameMat);
      arm.renderOrder = 1;
      group.add(arm);
    });
  } else if (s === 'cat-eye') {
    // -------------------------------------------------------------
    // CAT-EYE: Subtle upswept silhouette with arched bridge
    // -------------------------------------------------------------
    const rw = lensW * 0.92;
    const rh = lensW * 0.68;
    const hw = rw / 2;
    const hh = rh / 2;

    [-eyeOffset, eyeOffset].forEach((sideX, i) => {
      const isLeft = i === 0;
      const shape = new THREE.Shape();
      shape.moveTo(-hw, -hh);
      shape.lineTo(hw, -hh);
      shape.lineTo(hw + (isLeft ? 0 : hw * 0.22), hh + (isLeft ? 0 : hh * 0.25));
      shape.quadraticCurveTo(0, hh * 1.05, -hw - (isLeft ? hw * 0.22 : 0), hh + (isLeft ? hh * 0.25 : 0));
      shape.closePath();

      const pts = shape.getPoints(32).map((p) => new THREE.Vector3(p.x, p.y, 0));
      const rimGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 32, tubeR, 8, true);
      const rimMesh = new THREE.Mesh(rimGeo, frameMat);
      rimMesh.position.set(sideX, 0, 0);
      rimMesh.renderOrder = 1;
      group.add(rimMesh);

      const lensMesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), lensMat);
      lensMesh.position.set(sideX, 0, 0);
      lensMesh.renderOrder = 2;
      group.add(lensMesh);
    });

    const bridgeCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-eyeOffset + hw * 0.9, 0, 0),
      new THREE.Vector3(0, hh * 0.35, 0),
      new THREE.Vector3(eyeOffset - hw * 0.9, 0, 0)
    );
    const bridge = new THREE.Mesh(new THREE.TubeGeometry(bridgeCurve, 12, tubeR, 8, false), frameMat);
    bridge.renderOrder = 1;
    group.add(bridge);

    [-eyeOffset - hw * 1.15, eyeOffset + hw * 1.15].forEach((hx) => {
      const armCurve = new THREE.CubicBezierCurve3(
        new THREE.Vector3(hx, hh * 0.2, 0),
        new THREE.Vector3(hx * 0.98, hh * 0.15, -templeLength * 0.45),
        new THREE.Vector3(hx * 0.95, 0, -templeLength * 0.8),
        new THREE.Vector3(hx * 0.93, -hh * 0.5, -templeLength)
      );
      const arm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 24, tubeR, 8, false), frameMat);
      arm.renderOrder = 1;
      group.add(arm);
    });
  } else {
    // -------------------------------------------------------------
    // SQUARE (Wayfarer), RECTANGLE, GEOMETRIC, RIMLESS
    // Sleek tailored silhouette with seamless arched bridge
    // -------------------------------------------------------------
    const rw = lensW * 0.92;
    const rh = s === 'rectangle' ? lensW * 0.58 : lensW * 0.72;
    const hw = rw / 2;
    const hh = rh / 2;
    const r = Math.max(3, totalW * 0.025);

    [-eyeOffset, eyeOffset].forEach((sideX) => {
      const shape = new THREE.Shape();
      shape.moveTo(-hw + r, -hh);
      shape.lineTo(hw - r, -hh);
      shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
      shape.lineTo(hw, hh - r);
      shape.quadraticCurveTo(hw, hh, hw - r, hh);
      shape.lineTo(-hw + r, hh);
      shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
      shape.lineTo(-hw, -hh + r);
      shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

      const pts = shape.getPoints(32).map((p) => new THREE.Vector3(p.x, p.y, 0));
      const rimGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 32, tubeR, 8, true);
      const rimMesh = new THREE.Mesh(rimGeo, frameMat);
      rimMesh.position.set(sideX, -hh * 0.15, 0);
      rimMesh.renderOrder = 1;
      group.add(rimMesh);

      const lensMesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), lensMat);
      lensMesh.position.set(sideX, -hh * 0.15, 0);
      lensMesh.renderOrder = 2;
      group.add(lensMesh);
    });

    // Solid, perfectly positioned bridge connecting the inner rim edges
    const bridgeCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-eyeOffset + hw, hh * 0.25, 0),
      new THREE.Vector3(0, hh * 0.55, 0),
      new THREE.Vector3(eyeOffset - hw, hh * 0.25, 0)
    );
    const bridgeMesh = new THREE.Mesh(new THREE.TubeGeometry(bridgeCurve, 12, tubeR * 1.05, 8, false), frameMat);
    bridgeMesh.renderOrder = 1;
    group.add(bridgeMesh);

    // Refined Temple Arms with natural head curvature
    [-eyeOffset - hw, eyeOffset + hw].forEach((hx) => {
      const armCurve = new THREE.CubicBezierCurve3(
        new THREE.Vector3(hx, hh * 0.35, 0),
        new THREE.Vector3(hx * 0.98, hh * 0.28, -templeLength * 0.45),
        new THREE.Vector3(hx * 0.95, hh * 0.1, -templeLength * 0.8),
        new THREE.Vector3(hx * 0.93, -hh * 0.45, -templeLength)
      );
      const arm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 24, tubeR * 1.0, 8, false), frameMat);
      arm.renderOrder = 1;
      group.add(arm);

      // Embedded subtle metallic rivet pin (flush with frame, elegant jewel stud)
      const pinGeo = new THREE.CylinderGeometry(tubeR * 0.35, tubeR * 0.35, 0.6, 8);
      pinGeo.rotateX(Math.PI / 2);
      const pin = new THREE.Mesh(pinGeo, hardwareMat);
      pin.position.set(hx + (hx < 0 ? tubeR * 0.2 : -tubeR * 0.2), hh * 0.35, tubeR * 0.8);
      pin.renderOrder = 2;
      group.add(pin);
    });
  }

  return group;
}

/**
 * Builds a hybrid 3D eyewear model:
 * - Front frame: high-resolution studio transparent PNG texture mapped onto a 3D plane
 *   (with optional variant finish tinting & lens tinting).
 * - Temple arms: sleek 3D Three.js tubes anchored at exact hinge coordinates from
 *   framesMetadata.json, occluded behind the skull by createHeadOccluderMesh().
 */
export function buildTexturedGlassesModel(
  params: Glasses3DParams,
  targetWidth: number
): THREE.Group {
  const shapeKey = (params.shape || 'square').toLowerCase().trim().replace(/\s+/g, '-');
  const meta = typedFramesMeta[shapeKey];
  if (!meta) {
    return buildGlassesModel(params, targetWidth);
  }

  const group = new THREE.Group();
  group.name = `Glasses3D-Textured-${shapeKey}`;

  const scale = targetWidth / meta.opticalWidth;
  const planeW = meta.width * scale;
  const planeH = meta.height * scale;

  // Center plane so opticalCenter aligns with (0, 0, 0)
  const offsetX = (meta.width / 2 - meta.opticalCenterX) * scale;
  const offsetY = (meta.opticalCenterY - meta.height / 2) * scale;

  const texCanvas = document.createElement('canvas');
  texCanvas.width = meta.width;
  texCanvas.height = meta.height;
  const texture = new THREE.CanvasTexture(texCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  const frontMat = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    alphaTest: 0.03,
    side: THREE.DoubleSide,
    depthTest: true,
    depthWrite: false
  });

  const frontPlane = new THREE.Mesh(new THREE.PlaneGeometry(planeW, planeH), frontMat);
  frontPlane.position.set(offsetX, offsetY, 0);
  frontPlane.renderOrder = 2;
  group.add(frontPlane);

  // Load studio frame PNG and apply subtle finish tint if different from default
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const ctx = texCanvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, texCanvas.width, texCanvas.height);
    ctx.drawImage(img, 0, 0, texCanvas.width, texCanvas.height);

    const defaultHex = (meta.defaultColorHex || '').toLowerCase();
    const targetHex = (params.colorHex || '').toLowerCase();
    if (targetHex && targetHex !== '#ffffff' && targetHex !== defaultHex) {
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = params.colorHex;
      ctx.globalAlpha = 0.52;
      ctx.fillRect(0, 0, texCanvas.width, texCanvas.height);
      ctx.restore();
    }
    texture.needsUpdate = true;
  };
  img.src = meta.file;

  // Sleek 3D temple arms anchored to exact hinge coordinates
  const frameMat = getFrameMaterial(params.colorHex, params.material);
  const isMetal =
    params.material === 'metal' ||
    params.material === 'titanium' ||
    params.shape === 'aviator' ||
    params.shape === 'rimless';
  const tubeR = isMetal ? Math.max(0.85, targetWidth * 0.008) : Math.max(1.45, targetWidth * 0.013);
  const templeLength = targetWidth * 0.90;

  const hinges = [
    {
      x: (meta.hingeLeftX - meta.opticalCenterX) * scale + 1.2,
      y: (meta.opticalCenterY - meta.hingeLeftY) * scale
    },
    {
      x: (meta.hingeRightX - meta.opticalCenterX) * scale - 1.2,
      y: (meta.opticalCenterY - meta.hingeRightY) * scale
    }
  ];

  hinges.forEach(({ x: hx, y: hy }) => {
    const armCurve = new THREE.CubicBezierCurve3(
      new THREE.Vector3(hx, hy, -1.5),
      new THREE.Vector3(hx * 0.99, hy, -templeLength * 0.45),
      new THREE.Vector3(hx * 0.96, hy - targetWidth * 0.02, -templeLength * 0.8),
      new THREE.Vector3(hx * 0.94, hy - targetWidth * 0.10, -templeLength)
    );
    const arm = new THREE.Mesh(
      new THREE.TubeGeometry(armCurve, 20, tubeR, 8, false),
      frameMat
    );
    arm.renderOrder = 1;
    group.add(arm);
  });

  return group;
}

const SHAPE_TO_GLTF_PATH: Record<string, string> = {
  round: '/models/glasses/glasses-7.glb',
  oval: '/models/glasses/glasses-6.glb',
  square: '/models/glasses/glasses-5c.glb',
  rectangle: '/models/glasses/glasses-5c.glb',
  aviator: '/models/glasses/glasses-11c.glb',
  'cat-eye': '/models/glasses/glasses-12.glb',
  geometric: '/models/glasses/glasses-7c.glb',
  rimless: '/models/glasses/glasses-1-.glb'
};

const gltfCache = new Map<string, THREE.Group>();
const gltfLoader = new GLTFLoader();

/**
 * Loads a 3D .glb eyewear model, ensures it faces +Z toward the camera with
 * temple arms extending into -Z, and normalizes its bounding box to `targetWidth` (120px)
 * centered on the nasal bridge (z = 0).
 */
export async function loadGltfGlassesModel(
  params: Glasses3DParams,
  targetWidth: number
): Promise<THREE.Group> {
  const shapeKey = (params.shape || 'square').toLowerCase().trim().replace(/\s+/g, '-');
  const url = params.modelUrl || SHAPE_TO_GLTF_PATH[shapeKey] || SHAPE_TO_GLTF_PATH.square;

  let template = gltfCache.get(url);
  if (!template) {
    const gltf = await gltfLoader.loadAsync(url);
    const raw = gltf.scene;
    raw.updateMatrixWorld(true);

    let rawBox = new THREE.Box3().setFromObject(raw);
    let rawSize = rawBox.getSize(new THREE.Vector3());

    // If a model was exported facing sideways, rotate 90deg so widest span is along X
    if (rawSize.z > rawSize.x * 1.35) {
      raw.rotation.y = Math.PI / 2;
      raw.updateMatrixWorld(true);
      rawBox = new THREE.Box3().setFromObject(raw);
      rawSize = rawBox.getSize(new THREE.Vector3());
    }

    const normScale = targetWidth / Math.max(rawSize.x, 0.0001);
    raw.scale.multiplyScalar(normScale);
    raw.updateMatrixWorld(true);

    const scaledBox = new THREE.Box3().setFromObject(raw);
    const scaledCenter = scaledBox.getCenter(new THREE.Vector3());

    // Place front lenses at z = 0, temple arms extending into -Z, centered on X/Y
    raw.position.set(
      -scaledCenter.x,
      -scaledCenter.y,
      -scaledBox.max.z
    );

    const wrapper = new THREE.Group();
    wrapper.name = `Glasses3D-GLTF-${shapeKey}`;
    wrapper.add(raw);
    gltfCache.set(url, wrapper);
    template = wrapper;
  }

  const clone = template.clone(true);
  const tintColor = params.colorHex ? new THREE.Color(params.colorHex) : null;

  clone.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      mesh.renderOrder = 2;
      if (mesh.material) {
        const mats = Array.isArray(mesh.material)
          ? mesh.material.map((m) => m.clone())
          : [mesh.material.clone()];

        mats.forEach((mat) => {
          const stdMat = mat as THREE.MeshPhysicalMaterial;
          const isLens =
            stdMat.transparent === true ||
            (typeof stdMat.opacity === 'number' && stdMat.opacity < 0.95) ||
            (typeof stdMat.transmission === 'number' && stdMat.transmission > 0.1) ||
            mat.name.toLowerCase().includes('glass') ||
            mat.name.toLowerCase().includes('lens');

          if (!isLens && tintColor && stdMat.color) {
            stdMat.color.lerp(tintColor, 0.72);
            stdMat.needsUpdate = true;
          }
        });

        mesh.material = Array.isArray(mesh.material) ? mats : mats[0];
      }
    }
  });
  return clone;
}
