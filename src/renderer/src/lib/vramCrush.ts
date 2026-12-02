/**
 * Texture optimizer reducing memory footprint (quantizing colors, converting to 4-bit/8-bit/16-bit,
 * mipmap generation, and POT constraints) for VRAM Crush.
 */

export type VramColorFormat = 'rgba32' | 'rgb565' | 'rgba4444' | 'rgb332_8bit' | 'indexed_4bit';
export type VramDither = 'none' | 'floyd' | 'bayer';

export interface VramCrushSettings {
  format: VramColorFormat;
  dither: VramDither;
  powerOfTwo: boolean;
  potDimension: number; // 64, 128, 256, 512, 1024, 2048
  generateMipmaps: boolean;
}

export const DEFAULT_VRAM_SETTINGS: VramCrushSettings = {
  format: 'rgb565',
  dither: 'bayer',
  powerOfTwo: true,
  potDimension: 512,
  generateMipmaps: true,
};

export interface VramMemoryStats {
  origWidth: number;
  origHeight: number;
  crushedWidth: number;
  crushedHeight: number;
  uncompressedBytes: number;
  crushedBytes: number;
  savingsPercent: number;
  bitsPerPixel: number;
  mipLevels: number;
}

// 4x4 Bayer Matrix
const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

/**
 * Calculates VRAM memory footprint for a given dimension and format.
 */
export function calculateVramFootprint(
  width: number,
  height: number,
  format: VramColorFormat,
  includeMipmaps = true,
): { totalBytes: number; bpp: number; mipCount: number } {
  let bpp = 32;
  switch (format) {
    case 'rgba32':
      bpp = 32;
      break;
    case 'rgb565':
    case 'rgba4444':
      bpp = 16;
      break;
    case 'rgb332_8bit':
      bpp = 8;
      break;
    case 'indexed_4bit':
      bpp = 4;
      break;
  }

  let totalPixels = 0;
  let curW = width;
  let curH = height;
  let mipCount = 0;

  while (curW >= 1 && curH >= 1) {
    totalPixels += curW * curH;
    mipCount++;
    if (!includeMipmaps || (curW === 1 && curH === 1)) break;
    curW = Math.max(1, Math.floor(curW / 2));
    curH = Math.max(1, Math.floor(curH / 2));
  }

  const totalBytes = Math.ceil((totalPixels * bpp) / 8);
  return { totalBytes, bpp, mipCount };
}

/**
 * Quantizes an RGB color according to the target color format.
 */
function quantizePixel(
  r: number,
  g: number,
  b: number,
  a: number,
  format: VramColorFormat,
  ditherOffset: number,
): [number, number, number, number] {
  const dR = Math.max(0, Math.min(255, r + ditherOffset));
  const dG = Math.max(0, Math.min(255, g + ditherOffset));
  const dB = Math.max(0, Math.min(255, b + ditherOffset));

  switch (format) {
    case 'rgb565': {
      // 5 bits R (32 levels), 6 bits G (64 levels), 5 bits B (32 levels)
      const qr = Math.round(Math.round(dR / (255 / 31)) * (255 / 31));
      const qg = Math.round(Math.round(dG / (255 / 63)) * (255 / 63));
      const qb = Math.round(Math.round(dB / (255 / 31)) * (255 / 31));
      return [qr, qg, qb, 255];
    }
    case 'rgba4444': {
      // 4 bits each: 16 levels per channel
      const step = 255 / 15;
      const qr = Math.round(Math.round(dR / step) * step);
      const qg = Math.round(Math.round(dG / step) * step);
      const qb = Math.round(Math.round(dB / step) * step);
      const qa = Math.round(Math.round(a / step) * step);
      return [qr, qg, qb, qa];
    }
    case 'rgb332_8bit': {
      // 3 bits R (8 levels), 3 bits G (8 levels), 2 bits B (4 levels)
      const qr = Math.round(Math.round(dR / (255 / 7)) * (255 / 7));
      const qg = Math.round(Math.round(dG / (255 / 7)) * (255 / 7));
      const qb = Math.round(Math.round(dB / (255 / 3)) * (255 / 3));
      return [qr, qg, qb, 255];
    }
    case 'indexed_4bit': {
      // 16 color total palette approximation (1:2:1 RGB)
      const qr = Math.round(Math.round(dR / (255 / 3)) * (255 / 3));
      const qg = Math.round(Math.round(dG / (255 / 7)) * (255 / 7));
      const qb = Math.round(Math.round(dB / (255 / 1)) * (255 / 1));
      return [qr, qg, qb, 255];
    }
    default:
      return [r, g, b, a];
  }
}

/**
 * Optimizes image buffer into target VRAM format and returns crushed canvas and stats.
 */
export function crushVram(
  sourceCanvas: HTMLCanvasElement,
  settings: VramCrushSettings,
): {
  canvas: HTMLCanvasElement;
  stats: VramMemoryStats;
  mipCanvases: HTMLCanvasElement[];
} {
  const origW = sourceCanvas.width;
  const origH = sourceCanvas.height;

  let targetW = origW;
  let targetH = origH;

  if (settings.powerOfTwo) {
    targetW = settings.potDimension;
    targetH = settings.potDimension;
  }

  // Draw into working canvas
  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(sourceCanvas, 0, 0, targetW, targetH);

  const imgData = ctx.getImageData(0, 0, targetW, targetH);
  const data = imgData.data;

  // Apply Quantization & Dithering
  if (settings.format !== 'rgba32') {
    if (settings.dither === 'floyd') {
      // Floyd-Steinberg error diffusion
      const errors = new Float32Array(targetW * targetH * 3);

      for (let y = 0; y < targetH; y++) {
        for (let x = 0; x < targetW; x++) {
          const idx = (y * targetW + x) * 4;
          const eIdx = (y * targetW + x) * 3;

          const r = Math.max(0, Math.min(255, data[idx] + errors[eIdx]));
          const g = Math.max(0, Math.min(255, data[idx + 1] + errors[eIdx + 1]));
          const b = Math.max(0, Math.min(255, data[idx + 2] + errors[eIdx + 2]));
          const a = data[idx + 3];

          const [qr, qg, qb, qa] = quantizePixel(r, g, b, a, settings.format, 0);

          data[idx] = qr;
          data[idx + 1] = qg;
          data[idx + 2] = qb;
          data[idx + 3] = qa;

          const errR = r - qr;
          const errG = g - qg;
          const errB = b - qb;

          // Distribute errors
          const addErr = (nx: number, ny: number, factor: number) => {
            if (nx >= 0 && nx < targetW && ny >= 0 && ny < targetH) {
              const neIdx = (ny * targetW + nx) * 3;
              errors[neIdx] += errR * factor;
              errors[neIdx + 1] += errG * factor;
              errors[neIdx + 2] += errB * factor;
            }
          };

          addErr(x + 1, y, 7 / 16);
          addErr(x - 1, y + 1, 3 / 16);
          addErr(x, y + 1, 5 / 16);
          addErr(x + 1, y + 1, 1 / 16);
        }
      }
    } else {
      // None or Bayer
      for (let y = 0; y < targetH; y++) {
        for (let x = 0; x < targetW; x++) {
          const idx = (y * targetW + x) * 4;
          let ditherOffset = 0;

          if (settings.dither === 'bayer') {
            const bayerVal = BAYER_4X4[y % 4][x % 4];
            ditherOffset = (bayerVal / 16 - 0.5) * 20;
          }

          const [qr, qg, qb, qa] = quantizePixel(
            data[idx],
            data[idx + 1],
            data[idx + 2],
            data[idx + 3],
            settings.format,
            ditherOffset,
          );

          data[idx] = qr;
          data[idx + 1] = qg;
          data[idx + 2] = qb;
          data[idx + 3] = qa;
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  // Mipmap generation
  const mipCanvases: HTMLCanvasElement[] = [canvas];
  if (settings.generateMipmaps) {
    let mw = Math.floor(targetW / 2);
    let mh = Math.floor(targetH / 2);
    let prevCanvas = canvas;

    while (mw >= 1 && mh >= 1) {
      const mip = document.createElement('canvas');
      mip.width = mw;
      mip.height = mh;
      const mctx = mip.getContext('2d')!;
      mctx.imageSmoothingEnabled = true;
      mctx.drawImage(prevCanvas, 0, 0, mw, mh);
      mipCanvases.push(mip);

      prevCanvas = mip;
      if (mw === 1 && mh === 1) break;
      mw = Math.max(1, Math.floor(mw / 2));
      mh = Math.max(1, Math.floor(mh / 2));
    }
  }

  // Memory calculation
  const origUsage = calculateVramFootprint(origW, origH, 'rgba32', settings.generateMipmaps);
  const crushedUsage = calculateVramFootprint(targetW, targetH, settings.format, settings.generateMipmaps);
  const savings = Math.max(0, Math.round(((origUsage.totalBytes - crushedUsage.totalBytes) / origUsage.totalBytes) * 100));

  const stats: VramMemoryStats = {
    origWidth: origW,
    origHeight: origH,
    crushedWidth: targetW,
    crushedHeight: targetH,
    uncompressedBytes: origUsage.totalBytes,
    crushedBytes: crushedUsage.totalBytes,
    savingsPercent: savings,
    bitsPerPixel: crushedUsage.bpp,
    mipLevels: mipCanvases.length,
  };

  return { canvas, stats, mipCanvases };
}
