/**
 * Procedural surface imperfection & roughness map generator for Grunge Engine.
 */

import { seededNoise2D } from './noise';

export interface GrungeParams {
  seed: number;
  overallIntensity: number; // 0 to 100
  invertMap: boolean; // false = roughness (rough = white), true = glossiness
  scratchesDensity: number; // 0 to 100
  scratchesLength: number; // 10 to 200
  dustDensity: number; // 0 to 100
  grimeScale: number; // 10 to 100
  grimeCoverage: number; // 0 to 100
  stainsCount: number; // 0 to 50
  contrast: number; // 50 to 200
}

export const DEFAULT_GRUNGE_PARAMS: GrungeParams = {
  seed: 777,
  overallIntensity: 65,
  invertMap: false,
  scratchesDensity: 40,
  scratchesLength: 80,
  dustDensity: 50,
  grimeScale: 40,
  grimeCoverage: 50,
  stainsCount: 15,
  contrast: 100,
};

function createRng(seed: number) {
  let s = Math.abs(seed) % 2147483647;
  if (s === 0) s = 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Generates procedural surface imperfections onto a canvas.
 */
export function generateGrungeCanvas(
  canvas: HTMLCanvasElement,
  params: GrungeParams,
): void {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;

  const rng = createRng(params.seed);

  // 1. Base dark background (smooth surface = 0.1-0.2 base roughness)
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(0, 0, w, h);

  // 2. Grime layer using procedural noise
  if (params.grimeCoverage > 0) {
    const grimeImg = ctx.createImageData(w, h);
    const gData = grimeImg.data;
    const scale = params.grimeScale;
    const thresh = (100 - params.grimeCoverage) / 100;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const nx = x / scale;
        const ny = y / scale;
        // 2 octaves of seeded noise
        const n1 = (seededNoise2D(nx, ny, params.seed) + 1) * 0.5;
        const n2 = (seededNoise2D(nx * 2, ny * 2, params.seed + 100) + 1) * 0.25;
        const val = n1 + n2;

        const pIdx = (y * w + x) * 4;
        if (val > thresh) {
          const intensity = Math.round(((val - thresh) / (1 - thresh)) * 80);
          gData[pIdx] = intensity;
          gData[pIdx + 1] = intensity;
          gData[pIdx + 2] = intensity;
          gData[pIdx + 3] = intensity;
        }
      }
    }

    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = w;
    tempCanvas.height = h;
    const tctx = tempCanvas.getContext('2d')!;
    tctx.putImageData(grimeImg, 0, 0);

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.drawImage(tempCanvas, 0, 0);
    ctx.restore();
  }

  // 3. Water Stains & Coffee-Ring Decals
  if (params.stainsCount > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    for (let i = 0; i < params.stainsCount; i++) {
      const cx = rng() * w;
      const cy = rng() * h;
      const radius = 10 + rng() * 45;

      const grad = ctx.createRadialGradient(cx, cy, radius * 0.7, cx, cy, radius);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.02)');
      grad.addColorStop(0.85, 'rgba(255, 255, 255, 0.08)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0.28)'); // Rim

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 4. Scratches
  if (params.scratchesDensity > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    const scratchCount = Math.round((params.scratchesDensity / 100) * 80);
    for (let i = 0; i < scratchCount; i++) {
      const sx = rng() * w;
      const sy = rng() * h;
      const angle = rng() * Math.PI * 2;
      const len = 10 + rng() * params.scratchesLength;
      const ex = sx + Math.cos(angle) * len;
      const ey = sy + Math.sin(angle) * len;

      ctx.strokeStyle = `rgba(255, 255, 255, ${(0.2 + rng() * 0.4).toFixed(2)})`;
      ctx.lineWidth = 0.5 + rng() * 1.5;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      // Slight bend
      const mx = (sx + ex) / 2 + (rng() - 0.5) * 6;
      const my = (sy + ey) / 2 + (rng() - 0.5) * 6;
      ctx.quadraticCurveTo(mx, my, ex, ey);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 5. Dust specks
  if (params.dustDensity > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    const dustCount = Math.round((params.dustDensity / 100) * 1200);
    for (let i = 0; i < dustCount; i++) {
      const dx = rng() * w;
      const dy = rng() * h;
      const rad = 0.5 + rng() * 1.5;

      ctx.fillStyle = `rgba(255, 255, 255, ${(0.3 + rng() * 0.7).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(dx, dy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 6. Post-processing: Contrast & Inversion
  const finalImg = ctx.getImageData(0, 0, w, h);
  const data = finalImg.data;
  const co = params.contrast / 100;
  const intensityScale = params.overallIntensity / 100;

  for (let i = 0; i < data.length; i += 4) {
    let lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    lum = (lum - 128) * co + 128;
    lum *= intensityScale;
    lum = Math.max(0, Math.min(255, lum));

    if (params.invertMap) {
      lum = 255 - lum;
    }

    data[i] = Math.round(lum);
    data[i + 1] = Math.round(lum);
    data[i + 2] = Math.round(lum);
    data[i + 3] = 255;
  }

  ctx.putImageData(finalImg, 0, 0);
}
