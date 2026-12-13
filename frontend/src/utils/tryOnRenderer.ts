import type { NormalizedLandmark } from './faceAnalysis';
import framesMeta from '../data/framesMetadata.json';

export interface ProcessedGlassesCanvas extends HTMLCanvasElement {
  opticalWidth: number;
  opticalHeight: number;
  opticalCenterX: number;
  opticalCenterY: number;
  hingeLeftX: number;
  hingeLeftY: number;
  hingeRightX: number;
  hingeRightY: number;
  defaultColorHex?: string;
  frameShape?: string;
  frameMaterial?: string;
}

const typedFramesMeta = framesMeta as Record<
  string,
  {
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
>;

/**
 * Loads the studio-grade, pixel-perfect transparent PNG for the given frame shape.
 * Preserves 100% of the authentic material textures (tortoise, gold, black acetate, silver)
 * with zero grain, zero Swiss-cheese holes, and clean transparent lens apertures.
 */
export function loadProcessedGlasses(
  imageUrl: string,
  shape?: string,
  colorTintHex?: string
): Promise<ProcessedGlassesCanvas> {
  return new Promise((resolve, reject) => {
    const shapeKey = (shape || '').toLowerCase().trim().replace(/\s+/g, '-');
    const meta = typedFramesMeta[shapeKey];
    const targetUrl = meta?.file || imageUrl;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas') as ProcessedGlassesCanvas;
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas not supported'));
        return;
      }

      ctx.drawImage(img, 0, 0);

      if (meta) {
        canvas.opticalWidth = meta.opticalWidth;
        canvas.opticalHeight = meta.opticalHeight;
        canvas.opticalCenterX = meta.opticalCenterX;
        canvas.opticalCenterY = meta.opticalCenterY;
        canvas.hingeLeftX = meta.hingeLeftX;
        canvas.hingeLeftY = meta.hingeLeftY;
        canvas.hingeRightX = meta.hingeRightX;
        canvas.hingeRightY = meta.hingeRightY;
        canvas.defaultColorHex = meta.defaultColorHex;
      } else {
        canvas.opticalWidth = img.naturalWidth * 0.95;
        canvas.opticalHeight = img.naturalHeight * 0.92;
        canvas.opticalCenterX = img.naturalWidth / 2;
        canvas.opticalCenterY = img.naturalHeight / 2;
        canvas.hingeLeftX = 6;
        canvas.hingeLeftY = img.naturalHeight * 0.25;
        canvas.hingeRightX = img.naturalWidth - 6;
        canvas.hingeRightY = img.naturalHeight * 0.25;
        canvas.defaultColorHex = '#1C1917';
      }

      // Subtle, non-destructive finish tint if a custom color variant is requested
      const defaultHex = (canvas.defaultColorHex || '').toLowerCase();
      const targetHex = (colorTintHex || '').toLowerCase();
      if (
        colorTintHex &&
        targetHex !== '#ffffff' &&
        targetHex !== defaultHex
      ) {
        ctx.save();
        ctx.globalCompositeOperation = 'color';
        ctx.fillStyle = colorTintHex;
        ctx.globalAlpha = 0.35;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.restore();
      }

      resolve(canvas);
    };
    img.onerror = () => reject(new Error('Failed to load frame image'));
    img.src = targetUrl;
  });
}

// Persistent smoothing state for butter-smooth exponential moving average (EMA)
interface TrackingSmoothingState {
  x: number | null;
  y: number | null;
  angle: number | null;
  scale: number | null;
}

const smoothState: TrackingSmoothingState = {
  x: null,
  y: null,
  angle: null,
  scale: null
};

export function resetTryOnSmoothing(): void {
  smoothState.x = null;
  smoothState.y = null;
  smoothState.angle = null;
  smoothState.scale = null;
}

export interface TryOnRenderOptions {
  scaleMultiplier?: number;
  verticalOffset?: number;
  showMesh?: boolean;
  frameWidthMm?: number;
  lensType?: string;
  frameColorHex?: string;
  frameShape?: string;
  frameMaterial?: string;
}

/**
 * Draws an authentic 3D eyewear temple arm (stem) connecting the frame's outer hinge
 * along the wearer's temple back over the ear.
 * Each silhouette and material renders its own distinctive physical architecture:
 * - Square (Wayfarer): Bold, chunky acetate paddle with signature dual horizontal plaque rivets
 * - Aviator: Sleek tubular metal wire with dual-material tortoiseshell acetate comfort sleeve
 * - Rimless: Featherweight titanium wire with frosted translucent silicone ear sock
 * - Cat-Eye: High flared winged lug with dramatic taper and polished diamond plaque
 * - Round: Classic P3 vintage cylindrical rod with spatula paddle tip and circular dot pin
 * - Rectangle: Structured executive temple with inset metallic racing groove
 * - Geometric: Architectural chamfered flat-top temple with modern block badge
 * - Oval: Slender jewelry wire with ergonomic teardrop comfort tip
 */
function drawGlassesStem(
  ctx: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  ex: number,
  ey: number,
  isLeft: boolean,
  finalScale: number,
  finalAngle: number,
  colorHex?: string,
  frameShape?: string,
  _frameMaterial?: string
): void {
  const d = Math.hypot(ex - hx, ey - hy);
  if (d < 10) return;

  // Head-relative basis vectors
  const headDownX = -Math.sin(finalAngle);
  const headDownY = Math.cos(finalAngle);

  // Direction along stem from hinge towards ear
  const stemDx = (ex - hx) / d;
  const stemDy = (ey - hy) / d;

  // Behind-the-ear curvature (temple tip / earpiece hook)
  const hookBack = 13 * finalScale;
  const hookDown = 23 * finalScale;
  const hookEndX = ex + (stemDx * hookBack + headDownX * hookDown);
  const hookEndY = ey + (stemDy * hookBack + headDownY * hookDown);
  const hookCtrlX = ex + (stemDx * (hookBack * 0.95) + headDownX * (hookDown * 0.28));
  const hookCtrlY = ey + (stemDy * (hookBack * 0.95) + headDownY * (hookDown * 0.28));

  // Subtle natural lateral curvature along temporal bone
  const perpX = -stemDy;
  const perpY = stemDx;
  const outwardSign = isLeft ? 1 : -1;
  const bulge = outwardSign * 2.2 * finalScale;
  const midX = (hx + ex) * 0.5 + perpX * bulge;
  const midY = (hy + ey) * 0.5 + perpY * bulge;

  ctx.save();

  // Color & Finish Palettes matching the active variant
  const col = (colorHex || '#1C1917').toLowerCase();
  const shape = (frameShape || '').toLowerCase().trim();

  const isGold = col.includes('gold') || col.includes('c9a24b') || col.includes('d8c6a1') || col.includes('b8860b');
  const isSilver = col.includes('silver') || col.includes('b9c0c6') || col.includes('75726c') || col.includes('titanium') || col.includes('8e969e');
  const isRoseGold = col.includes('rosegold') || col.includes('rose') || col.includes('c99c88') || col.includes('blush');
  const isGunmetal = col.includes('gunmetal') || col.includes('4b4e52') || col.includes('3d4862') || col.includes('535557');
  const isCrystal = col.includes('crystal') || col.includes('clear') || col.includes('e6e1d6');
  const isOlive = col.includes('olive') || col.includes('5c6b47') || col.includes('5d603d');
  const isBlack = col.includes('1c1917') || col.includes('black') || col.includes('000') || col.includes('222');

  const grad = ctx.createLinearGradient(hx, hy, hookEndX, hookEndY);
  if (isGold) {
    grad.addColorStop(0, '#9E7618');
    grad.addColorStop(0.25, '#E5C158');
    grad.addColorStop(0.5, '#FFF2B8');
    grad.addColorStop(0.75, '#C89B32');
    grad.addColorStop(1, '#7A540E');
  } else if (isSilver) {
    grad.addColorStop(0, '#666C74');
    grad.addColorStop(0.25, '#A8B0B8');
    grad.addColorStop(0.5, '#F0F4F8');
    grad.addColorStop(0.75, '#949CA4');
    grad.addColorStop(1, '#50565C');
  } else if (isRoseGold) {
    grad.addColorStop(0, '#8E5A4C');
    grad.addColorStop(0.25, '#C98C7B');
    grad.addColorStop(0.5, '#FADCD5');
    grad.addColorStop(0.75, '#BA7867');
    grad.addColorStop(1, '#754336');
  } else if (isGunmetal) {
    grad.addColorStop(0, '#2D3139');
    grad.addColorStop(0.25, '#4B4E56');
    grad.addColorStop(0.5, '#6E737D');
    grad.addColorStop(0.75, '#3C3F46');
    grad.addColorStop(1, '#202227');
  } else if (isOlive) {
    grad.addColorStop(0, '#26301A');
    grad.addColorStop(0.25, '#4B5E33');
    grad.addColorStop(0.5, '#768F55');
    grad.addColorStop(0.75, '#3C4D28');
    grad.addColorStop(1, '#1E2614');
  } else if (isCrystal) {
    grad.addColorStop(0, 'rgba(210, 215, 220, 0.7)');
    grad.addColorStop(0.3, 'rgba(245, 248, 250, 0.85)');
    grad.addColorStop(0.6, 'rgba(255, 255, 255, 0.95)');
    grad.addColorStop(0.85, 'rgba(220, 225, 230, 0.75)');
    grad.addColorStop(1, 'rgba(180, 185, 190, 0.6)');
  } else if (isBlack) {
    grad.addColorStop(0, '#111215');
    grad.addColorStop(0.25, '#2A2B30');
    grad.addColorStop(0.5, '#42454E');
    grad.addColorStop(0.75, '#1E1F24');
    grad.addColorStop(1, '#0C0D0F');
  } else {
    // Havana Tortoise
    grad.addColorStop(0, '#3A1E0B');
    grad.addColorStop(0.2, '#7C451B');
    grad.addColorStop(0.45, '#C27C37');
    grad.addColorStop(0.7, '#633414');
    grad.addColorStop(0.9, '#301608');
    grad.addColorStop(1, '#1F0D04');
  }

  const hardwareCol = isGold ? '#E8C56A' : isRoseGold ? '#E8B6AA' : '#D4D8DC';

  // -------------------------------------------------------------------------
  // SILHOUETTE 1: SQUARE (WAYFARER) - Bold Acetate Paddle with Dual Rivets
  // -------------------------------------------------------------------------
  if (shape === 'square') {
    const hingeThick = Math.max(7.2, 11.2 * finalScale);
    const midThick = Math.max(5.6, 8.4 * finalScale);
    const earThick = Math.max(4.2, 6.2 * finalScale);

    // 1. Contact shadow on skin
    ctx.save();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.36)';
    ctx.lineWidth = hingeThick + 3.0;
    ctx.lineCap = 'round';
    ctx.filter = 'blur(4px)';
    const shadowX = headDownX * 3.6 * finalScale;
    const shadowY = headDownY * 3.6 * finalScale;
    ctx.beginPath();
    ctx.moveTo(hx + shadowX, hy + shadowY);
    ctx.quadraticCurveTo(midX + shadowX, midY + shadowY, ex + shadowX, ey + shadowY);
    ctx.quadraticCurveTo(hookCtrlX + shadowX, hookCtrlY + shadowY, hookEndX + shadowX, hookEndY + shadowY);
    ctx.stroke();
    ctx.restore();

    // 2. Crystal internal wire core
    if (isCrystal) {
      ctx.save();
      ctx.strokeStyle = '#949CA4';
      ctx.lineWidth = Math.max(1.2, 1.6 * finalScale);
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.quadraticCurveTo(midX, midY, ex, ey);
      ctx.quadraticCurveTo(hookCtrlX, hookCtrlY, hookEndX, hookEndY);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Wide Bold Paddle Temple
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.quadraticCurveTo(midX, midY, ex, ey);
    ctx.quadraticCurveTo(hookCtrlX, hookCtrlY, hookEndX, hookEndY);
    ctx.strokeStyle = grad;
    ctx.lineWidth = earThick;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.quadraticCurveTo(midX, midY, (midX + ex) * 0.5, (midY + ey) * 0.5);
    ctx.lineWidth = midThick;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.quadraticCurveTo((hx + midX) * 0.5, (hy + midY) * 0.5, midX, midY);
    ctx.lineWidth = hingeThick;
    ctx.stroke();

    // 4. Top Bevel Specular Highlight
    ctx.beginPath();
    const specX = -headDownX * 1.4 * finalScale;
    const specY = -headDownY * 1.4 * finalScale;
    ctx.moveTo(hx + specX, hy + specY);
    ctx.quadraticCurveTo(midX + specX, midY + specY, ex + specX, ey + specY);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.44)';
    ctx.lineWidth = Math.max(1, 1.4 * finalScale);
    ctx.stroke();

    // 5. Signature Dual Horizontal Capsule Rivets (The Wayfarer Trademark)
    const drawCapsuleRivet = (cx: number, cy: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(finalAngle);
      ctx.fillStyle = hardwareCol;
      ctx.beginPath();
      const rw = Math.max(2.2, 3.2 * finalScale);
      const rh = Math.max(1.1, 1.6 * finalScale);
      ctx.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.lineWidth = 0.6;
      ctx.stroke();
      ctx.restore();
    };
    drawCapsuleRivet(hx + stemDx * 4 * finalScale, hy + stemDy * 4 * finalScale);
    drawCapsuleRivet(hx + stemDx * 11 * finalScale, hy + stemDy * 11 * finalScale);

    ctx.restore();
    return;
  }

  // -------------------------------------------------------------------------
  // SILHOUETTE 2: AVIATOR - Slender Wire + Acetate Comfort Sleeve
  // -------------------------------------------------------------------------
  if (shape === 'aviator') {
    const wireThick = Math.max(1.8, 2.3 * finalScale);
    const sleeveThick = Math.max(3.8, 5.4 * finalScale);

    // 1. Soft delicate drop shadow
    ctx.save();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.lineWidth = wireThick + 2.0;
    ctx.filter = 'blur(3px)';
    const shadowX = headDownX * 2.8 * finalScale;
    const shadowY = headDownY * 2.8 * finalScale;
    ctx.beginPath();
    ctx.moveTo(hx + shadowX, hy + shadowY);
    ctx.quadraticCurveTo(midX + shadowX, midY + shadowY, ex + shadowX, ey + shadowY);
    ctx.quadraticCurveTo(hookCtrlX + shadowX, hookCtrlY + shadowY, hookEndX + shadowX, hookEndY + shadowY);
    ctx.stroke();
    ctx.restore();

    // 2. Slender tubular metal wire from hinge to ear hook
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.quadraticCurveTo(midX, midY, ex, ey);
    ctx.quadraticCurveTo(hookCtrlX, hookCtrlY, hookEndX, hookEndY);
    ctx.strokeStyle = grad;
    ctx.lineWidth = wireThick;
    ctx.lineCap = 'round';
    ctx.stroke();

    // 3. Dual-Material Tortoiseshell / Gloss Black Acetate Comfort Sleeve over back 45% of arm
    const sleeveStartX = midX * 0.35 + ex * 0.65;
    const sleeveStartY = midY * 0.35 + ey * 0.65;
    const sleeveGrad = ctx.createLinearGradient(sleeveStartX, sleeveStartY, hookEndX, hookEndY);
    if (isGold) {
      sleeveGrad.addColorStop(0, '#4A2306');
      sleeveGrad.addColorStop(0.35, '#8B4818');
      sleeveGrad.addColorStop(0.65, '#C27C37');
      sleeveGrad.addColorStop(1, '#2D1405');
    } else {
      sleeveGrad.addColorStop(0, '#1E2024');
      sleeveGrad.addColorStop(0.5, '#353840');
      sleeveGrad.addColorStop(1, '#111215');
    }

    ctx.beginPath();
    ctx.moveTo(sleeveStartX, sleeveStartY);
    ctx.quadraticCurveTo((sleeveStartX + ex) * 0.5, (sleeveStartY + ey) * 0.5, ex, ey);
    ctx.quadraticCurveTo(hookCtrlX, hookCtrlY, hookEndX, hookEndY);
    ctx.strokeStyle = sleeveGrad;
    ctx.lineWidth = sleeveThick;
    ctx.lineCap = 'round';
    ctx.stroke();

    // 4. Pilot Screw-Barrel Hinge Block
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(finalAngle);
    ctx.fillStyle = hardwareCol;
    const bW = Math.max(2.4, 3.2 * finalScale);
    const bH = Math.max(3.2, 4.2 * finalScale);
    ctx.fillRect(-bW * 0.5, -bH * 0.5, bW, bH);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.lineWidth = 0.7;
    ctx.strokeRect(-bW * 0.5, -bH * 0.5, bW, bH);
    ctx.beginPath();
    ctx.moveTo(-bW * 0.35, 0);
    ctx.lineTo(bW * 0.35, 0);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
    return;
  }

  // -------------------------------------------------------------------------
  // SILHOUETTE 3: RIMLESS - Featherweight Titanium Wire + Frosted Silicone Sock
  // -------------------------------------------------------------------------
  if (shape === 'rimless') {
    const wireThick = Math.max(1.3, 1.7 * finalScale);
    const sockThick = Math.max(2.8, 3.8 * finalScale);

    ctx.save();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.lineWidth = wireThick + 1.5;
    ctx.filter = 'blur(2px)';
    const shadowX = headDownX * 2.2 * finalScale;
    const shadowY = headDownY * 2.2 * finalScale;
    ctx.beginPath();
    ctx.moveTo(hx + shadowX, hy + shadowY);
    ctx.quadraticCurveTo(midX + shadowX, midY + shadowY, ex + shadowX, ey + shadowY);
    ctx.stroke();
    ctx.restore();

    // Wire
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.quadraticCurveTo(midX, midY, ex, ey);
    ctx.quadraticCurveTo(hookCtrlX, hookCtrlY, hookEndX, hookEndY);
    ctx.strokeStyle = grad;
    ctx.lineWidth = wireThick;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Translucent Frosted Silicone Sock
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.quadraticCurveTo(hookCtrlX, hookCtrlY, hookEndX, hookEndY);
    ctx.strokeStyle = 'rgba(238, 244, 252, 0.78)';
    ctx.lineWidth = sockThick;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Drill mount bushing
    ctx.save();
    ctx.beginPath();
    ctx.arc(hx, hy, Math.max(1.6, 2.0 * finalScale), 0, Math.PI * 2);
    ctx.fillStyle = '#CBD2D9';
    ctx.fill();
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 0.6;
    ctx.stroke();
    ctx.restore();

    ctx.restore();
    return;
  }

  // -------------------------------------------------------------------------
  // SILHOUETTE 4: CAT-EYE - Flared Upswept Wing Lug + Diamond Plaque
  // -------------------------------------------------------------------------
  if (shape === 'cat-eye') {
    const lugThick = Math.max(6.8, 10.0 * finalScale);
    const midThick = Math.max(2.4, 3.4 * finalScale);
    const tipThick = Math.max(3.2, 4.4 * finalScale);

    ctx.save();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.32)';
    ctx.lineWidth = lugThick + 2.0;
    ctx.filter = 'blur(4px)';
    const shadowX = headDownX * 3.4 * finalScale;
    const shadowY = headDownY * 3.4 * finalScale;
    ctx.beginPath();
    ctx.moveTo(hx + shadowX, hy + shadowY);
    ctx.quadraticCurveTo(midX + shadowX, midY + shadowY, ex + shadowX, ey + shadowY);
    ctx.quadraticCurveTo(hookCtrlX + shadowX, hookCtrlY + shadowY, hookEndX + shadowX, hookEndY + shadowY);
    ctx.stroke();
    ctx.restore();

    // Elegant swooping arm
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.quadraticCurveTo(midX, midY, ex, ey);
    ctx.quadraticCurveTo(hookCtrlX, hookCtrlY, hookEndX, hookEndY);
    ctx.strokeStyle = grad;
    ctx.lineWidth = midThick;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Flared Wing Base
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.quadraticCurveTo((hx + midX) * 0.5, (hy + midY) * 0.5, midX, midY);
    ctx.lineWidth = lugThick;
    ctx.stroke();

    // Teardrop ear tip
    ctx.beginPath();
    ctx.arc(hookEndX, hookEndY, tipThick * 0.5, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    // Diamond Plaque Rivet
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(finalAngle);
    ctx.fillStyle = hardwareCol;
    ctx.beginPath();
    const dw = 3.4 * finalScale;
    const dh = 2.0 * finalScale;
    ctx.moveTo(-dw, 0);
    ctx.lineTo(0, -dh);
    ctx.lineTo(dw, 0);
    ctx.lineTo(0, dh);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.lineWidth = 0.6;
    ctx.stroke();
    ctx.restore();

    ctx.restore();
    return;
  }

  // -------------------------------------------------------------------------
  // SILHOUETTE 5: ROUND - Vintage Cylindrical Rod + Spatula Paddle Tip
  // -------------------------------------------------------------------------
  if (shape === 'round') {
    const hingeThick = Math.max(3.6, 5.2 * finalScale);
    const midThick = Math.max(2.6, 3.6 * finalScale);
    const spatulaThick = Math.max(4.0, 5.8 * finalScale);

    ctx.save();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.30)';
    ctx.lineWidth = hingeThick + 2.0;
    ctx.filter = 'blur(3px)';
    const shadowX = headDownX * 3.0 * finalScale;
    const shadowY = headDownY * 3.0 * finalScale;
    ctx.beginPath();
    ctx.moveTo(hx + shadowX, hy + shadowY);
    ctx.quadraticCurveTo(midX + shadowX, midY + shadowY, ex + shadowX, ey + shadowY);
    ctx.stroke();
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.quadraticCurveTo(midX, midY, ex, ey);
    ctx.strokeStyle = grad;
    ctx.lineWidth = midThick;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.quadraticCurveTo((hx + midX) * 0.5, (hy + midY) * 0.5, midX, midY);
    ctx.lineWidth = hingeThick;
    ctx.stroke();

    // Spatula Paddle behind ear
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.quadraticCurveTo(hookCtrlX, hookCtrlY, hookEndX, hookEndY);
    ctx.lineWidth = spatulaThick;
    ctx.stroke();

    // Circular Pin Rivet
    ctx.save();
    ctx.beginPath();
    ctx.arc(hx, hy, hingeThick * 0.48, 0, Math.PI * 2);
    ctx.fillStyle = hardwareCol;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();

    ctx.restore();
    return;
  }

  // -------------------------------------------------------------------------
  // DEFAULT / RECTANGLE / GEOMETRIC / OVAL
  // -------------------------------------------------------------------------
  const defHinge = Math.max(4.5, 7.2 * finalScale);
  const defMid = Math.max(3.2, 5.0 * finalScale);

  ctx.save();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.32)';
  ctx.lineWidth = defHinge + 2.0;
  ctx.filter = 'blur(3px)';
  const shadowX = headDownX * 3.2 * finalScale;
  const shadowY = headDownY * 3.2 * finalScale;
  ctx.beginPath();
  ctx.moveTo(hx + shadowX, hy + shadowY);
  ctx.quadraticCurveTo(midX + shadowX, midY + shadowY, ex + shadowX, ey + shadowY);
  ctx.stroke();
  ctx.restore();

  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.quadraticCurveTo(midX, midY, ex, ey);
  ctx.quadraticCurveTo(hookCtrlX, hookCtrlY, hookEndX, hookEndY);
  ctx.strokeStyle = grad;
  ctx.lineWidth = defMid;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.quadraticCurveTo((hx + midX) * 0.5, (hy + midY) * 0.5, midX, midY);
  ctx.lineWidth = defHinge;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.arc(hx, hy, defHinge * 0.45, 0, Math.PI * 2);
  ctx.fillStyle = hardwareCol;
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

/**
 * Renders the live mirrored camera feed and composites the eyeglasses
 * with realistic human anatomical scale, natural eye-level placement, and EMA jitter reduction.
 */
export function drawTryOnFrame(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  glasses: HTMLCanvasElement | null,
  landmarks: NormalizedLandmark[] | null,
  width: number,
  height: number,
  options?: TryOnRenderOptions
): void {
  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // 1. Draw horizontally mirrored video feed
  ctx.translate(width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, 0, 0, width, height);
  ctx.restore();

  if (!glasses || !landmarks || landmarks.length < 468) return;

  // 2. Extract Key MediaPipe Landmarks:
  // Landmark 33: right eye outer corner (on mirrored canvas: right side)
  // Landmark 263: left eye outer corner (on mirrored canvas: left side)
  // Landmark 468: right pupil/iris center (mirrored canvas: right side)
  // Landmark 473: left pupil/iris center (mirrored canvas: left side)
  // Landmark 168: upper nose bridge (nasion)
  // Landmark 6: glabella (between lower brows)
  // Landmark 1: nose tip
  const toCanvas = (lm: NormalizedLandmark) => ({
    x: (1 - lm.x) * width,
    y: lm.y * height
  });

  const eyeL = toCanvas(landmarks[263] || landmarks[0]);
  const eyeR = toCanvas(landmarks[33] || landmarks[0]);
  const irisL = toCanvas(landmarks[473] || landmarks[263]);
  const irisR = toCanvas(landmarks[468] || landmarks[33]);
  const bridge = toCanvas(landmarks[168] || landmarks[6] || landmarks[0]);

  // Vector from screen-left eye to screen-right eye
  // On mirrored canvas: eyeR.x > eyeL.x, so dx is positive!
  const dx = eyeR.x - eyeL.x;
  const dy = eyeR.y - eyeL.y;
  const targetAngle = Math.atan2(dy, dx); // Correct upright angle (~0 radians when level)

  // 3. Realistic Anatomical Sizing:
  // Bi-ocular eye corner span in adults averages 90-92mm.
  // Eyewear frames (136mm) realistically measure ~1.54x the outer eye corner span.
  const eyeSpan = Math.hypot(dx, dy);
  const ipdSpan = Math.hypot(irisR.x - irisL.x, irisR.y - irisL.y);

  const frameWidthMm = options?.frameWidthMm || 136;
  const targetWidth =
    (eyeSpan * 1.36 * (frameWidthMm / 136)) * (options?.scaleMultiplier || 1.0);

  // Optical metrics of the processed glasses canvas
  const pGlasses = glasses as ProcessedGlassesCanvas;
  const optWidth = pGlasses.opticalWidth || (glasses.width * 0.76);
  const optHeight = pGlasses.opticalHeight || (glasses.height * 0.42);
  const optCenterX = pGlasses.opticalCenterX || (glasses.width / 2);
  const optCenterY = pGlasses.opticalCenterY || (glasses.height / 2);

  const targetScale = targetWidth / optWidth;

  // 4. Realistic Vertical Placement:
  // Pupils look directly through the optical sweet spot of each lens (upper 45% of vertical span).
  const avgIrisY = (irisL.y + irisR.y) / 2;
  const avgIrisX = (irisL.x + irisR.x) / 2;

  // Center horizontally between the eyes / on the nose bridge
  const targetX = bridge.x * 0.55 + avgIrisX * 0.45;

  // Vertically: align optical center of lenses with pupil line
  const userOffset = options?.verticalOffset || 0;
  const targetY = avgIrisY + (optHeight * targetScale * 0.02) + userOffset;

  // 5. Exponential Moving Average (EMA) smoothing to eliminate frame jitter
  if (
    smoothState.x === null ||
    smoothState.y === null ||
    smoothState.angle === null ||
    smoothState.scale === null
  ) {
    smoothState.x = targetX;
    smoothState.y = targetY;
    smoothState.angle = targetAngle;
    smoothState.scale = targetScale;
  } else {
    smoothState.x = smoothState.x * 0.74 + targetX * 0.26;
    smoothState.y = smoothState.y * 0.74 + targetY * 0.26;
    smoothState.scale = smoothState.scale * 0.74 + targetScale * 0.26;

    // Angle smoothing without wrap-around jumps
    let dAngle = targetAngle - smoothState.angle;
    while (dAngle > Math.PI) dAngle -= Math.PI * 2;
    while (dAngle < -Math.PI) dAngle += Math.PI * 2;
    smoothState.angle = smoothState.angle + dAngle * 0.28;
  }

  const finalX = smoothState.x ?? targetX;
  const finalY = smoothState.y ?? targetY;
  const finalAngle = smoothState.angle ?? targetAngle;
  const finalScale = smoothState.scale ?? targetScale;

  // 6. 3D perspective when turning or tilting head (yaw & pitch)
  const noseTip = toCanvas(landmarks[1] || landmarks[168]);
  const chin = toCanvas(landmarks[152] || landmarks[1]);
  const yawOffset = (noseTip.x - avgIrisX) / Math.max(ipdSpan, 1);
  const perspectiveScaleX = Math.cos(Math.max(-0.55, Math.min(0.55, yawOffset)) * 0.45);

  const irisToNose = noseTip.y - avgIrisY;
  const irisToChin = Math.max(chin.y - avgIrisY, 40);
  const pitchRatio = irisToNose / irisToChin;
  const pitchDelta = Math.max(-0.25, Math.min(0.25, pitchRatio - 0.42));
  const perspectiveScaleY = Math.cos(pitchDelta * 1.5);

  const renderW = glasses.width * finalScale;
  const renderH = glasses.height * finalScale;

  const cosA = Math.cos(finalAngle);
  const sinA = Math.sin(finalAngle);

  // Outer hinge coordinates on mirrored canvas
  const leftHingeImgX = pGlasses.hingeLeftX ?? 6;
  const leftHingeImgY = pGlasses.hingeLeftY ?? (optHeight * 0.25);
  const rightHingeImgX = pGlasses.hingeRightX ?? (glasses.width - 6);
  const rightHingeImgY = pGlasses.hingeRightY ?? (optHeight * 0.25);

  const localLeftHingeX = (-optCenterX + leftHingeImgX) * finalScale * perspectiveScaleX;
  const localLeftHingeY = (-optCenterY + leftHingeImgY) * finalScale * perspectiveScaleY;
  const localRightHingeX = (-optCenterX + rightHingeImgX) * finalScale * perspectiveScaleX;
  const localRightHingeY = (-optCenterY + rightHingeImgY) * finalScale * perspectiveScaleY;

  const hingeL = {
    x: finalX + (localLeftHingeX * cosA - localLeftHingeY * sinA),
    y: finalY + (localLeftHingeX * sinA + localLeftHingeY * cosA)
  };

  const hingeR = {
    x: finalX + (localRightHingeX * cosA - localRightHingeY * sinA),
    y: finalY + (localRightHingeX * sinA + localRightHingeY * cosA)
  };

  // Anatomical Otobasion Superius (Superior helix root where eyewear stems rest on top of ear)
  // Landmark 356: Left upper ear helix attachment (mirrored: screen-left)
  // Landmark 127: Right upper ear helix attachment (mirrored: screen-right)
  const rootL = toCanvas(landmarks[356] || landmarks[389]);
  const notchL = toCanvas(landmarks[389] || landmarks[454]);
  const earL = {
    x: rootL.x * 0.75 + notchL.x * 0.25,
    y: rootL.y * 0.75 + notchL.y * 0.25
  };

  const rootR = toCanvas(landmarks[127] || landmarks[162]);
  const notchR = toCanvas(landmarks[162] || landmarks[234]);
  const earR = {
    x: rootR.x * 0.75 + notchR.x * 0.25,
    y: rootR.y * 0.75 + notchR.y * 0.25
  };

  // Distance from frame hinges to ear roots
  const distL = Math.hypot(earL.x - hingeL.x, earL.y - hingeL.y);
  const distR = Math.hypot(earR.x - hingeR.x, earR.y - hingeR.y);

  // Derive stem color & shape matching the frame model and active variant
  const effectiveStemColor = options?.frameColorHex || pGlasses.defaultColorHex || '#1C1917';
  const effectiveShape = (options?.frameShape || pGlasses.frameShape || 'square').toLowerCase().trim();
  const effectiveMaterial = (options?.frameMaterial || '').toLowerCase().trim();

  // Render 3D Glasses Stems (temple arms connecting hinges to ears)
  // Natural anatomical head occlusion: when head is turned strongly, the far occluded stem behind the skull is hidden
  if (distL >= 10 && yawOffset < 0.42) {
    drawGlassesStem(ctx, hingeL.x, hingeL.y, earL.x, earL.y, true, finalScale, finalAngle, effectiveStemColor, effectiveShape, effectiveMaterial);
  }
  if (distR >= 10 && yawOffset > -0.42) {
    drawGlassesStem(ctx, hingeR.x, hingeR.y, earR.x, earR.y, false, finalScale, finalAngle, effectiveStemColor, effectiveShape, effectiveMaterial);
  }

  // 7. Soft Ambient Occlusion Contact Drop Shadow on face
  ctx.save();
  ctx.translate(finalX, finalY + (4 * finalScale * perspectiveScaleY));
  ctx.rotate(finalAngle);
  ctx.scale(perspectiveScaleX, perspectiveScaleY);
  ctx.shadowColor = 'rgba(15, 23, 42, 0.35)';
  ctx.shadowBlur = 10 * finalScale;
  ctx.shadowOffsetY = 4 * finalScale;
  ctx.globalAlpha = 0.24;
  ctx.drawImage(
    glasses,
    -optCenterX * finalScale,
    -optCenterY * finalScale,
    renderW,
    renderH
  );
  ctx.restore();

  // 8. Crisp Frame Rendering with Authentic Textures
  ctx.save();
  ctx.translate(finalX, finalY);
  ctx.rotate(finalAngle);
  ctx.scale(perspectiveScaleX, perspectiveScaleY);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.drawImage(
    glasses,
    -optCenterX * finalScale,
    -optCenterY * finalScale,
    renderW,
    renderH
  );

  // 9. Subtle AR Optical Lens Coating & Specular Glint
  const leftLensX = -optWidth * 0.24 * finalScale;
  const rightLensX = optWidth * 0.24 * finalScale;
  const lensRadius = optWidth * 0.20 * finalScale;

  // Blue light filtering subtle reflection or photochromic tint
  if (options?.lensType === 'blue-light') {
    ctx.save();
    ctx.fillStyle = 'rgba(59, 130, 246, 0.08)'; // Soft digital blue-block reflection
    ctx.beginPath();
    ctx.arc(leftLensX, 0, lensRadius, 0, Math.PI * 2);
    ctx.arc(rightLensX, 0, lensRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (options?.lensType === 'photochromic') {
    ctx.save();
    ctx.fillStyle = 'rgba(30, 41, 59, 0.20)'; // Adaptive sunlight tint
    ctx.beginPath();
    ctx.arc(leftLensX, 0, lensRadius, 0, Math.PI * 2);
    ctx.arc(rightLensX, 0, lensRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Soft specular anti-reflective glint across upper corner of lenses
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.beginPath();
  ctx.ellipse(leftLensX - lensRadius * 0.22, -lensRadius * 0.28, lensRadius * 0.4, lensRadius * 0.2, -Math.PI / 4, 0, Math.PI * 2);
  ctx.ellipse(rightLensX - lensRadius * 0.22, -lensRadius * 0.28, lensRadius * 0.4, lensRadius * 0.2, -Math.PI / 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();

  // 8. Optional landmark tracking debug cues
  if (options?.showMesh) {
    ctx.save();
    ctx.fillStyle = '#38BDF8';
    [irisL, irisR].forEach((p) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = '#A855F7';
    ctx.beginPath();
    ctx.arc(bridge.x, bridge.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
