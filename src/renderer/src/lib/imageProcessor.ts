/**
 * Multi-operation image processing pipeline algorithms for Image Processor tool.
 */

export type RotationDegrees = 0 | 90 | 180 | 270;
export type CropMode = 'contain' | 'cover' | 'stretch';

export interface ProcessorPipelineSettings {
  resizeMode: 'none' | 'nearest' | 'pot' | 'custom';
  cropMode: CropMode;
  targetWidth: number;
  targetHeight: number;
  potDimension: number; // 8..2048
  autoTrimAlpha: boolean;
  paddingPx: number; // 0 to 128
  flipH: boolean;
  flipV: boolean;
  rotation: RotationDegrees;
  brightness: number; // -100 to 100
  contrast: number; // 0 to 200
  saturation: number; // 0 to 200
  grayscale: boolean;
  invert: boolean;
  tintEnabled: boolean;
  tintColor: string;
  tintOpacity: number; // 0 to 100
  thresholdEnabled: boolean;
  thresholdValue: number; // 0 to 255
  filter: 'none' | 'blur' | 'sharpen' | 'edge' | 'emboss';
}

export const DEFAULT_PIPELINE_SETTINGS: ProcessorPipelineSettings = {
  resizeMode: 'none',
  cropMode: 'stretch',
  targetWidth: 512,
  targetHeight: 512,
  potDimension: 512,
  autoTrimAlpha: false,
  paddingPx: 0,
  flipH: false,
  flipV: false,
  rotation: 0,
  brightness: 0,
  contrast: 100,
  saturation: 100,
  grayscale: false,
  invert: false,
  tintEnabled: false,
  tintColor: '#0e70c0',
  tintOpacity: 50,
  thresholdEnabled: false,
  thresholdValue: 128,
  filter: 'none',
};

/**
 * 3x3 Convolution filter implementation.
 */
export function applyConvolution(
  srcData: ImageData,
  kernel: number[],
  divisor?: number,
  offset = 0,
): ImageData {
  const w = srcData.width;
  const h = srcData.height;
  const out = new ImageData(w, h);
  const src = srcData.data;
  const dest = out.data;

  const div = divisor !== undefined ? divisor : kernel.reduce((a, b) => a + b, 0) || 1;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0;

      for (let ky = -1; ky <= 1; ky++) {
        const py = Math.min(h - 1, Math.max(0, y + ky));
        for (let kx = -1; kx <= 1; kx++) {
          const px = Math.min(w - 1, Math.max(0, x + kx));
          const pIdx = (py * w + px) * 4;
          const kWeight = kernel[(ky + 1) * 3 + (kx + 1)];

          r += src[pIdx] * kWeight;
          g += src[pIdx + 1] * kWeight;
          b += src[pIdx + 2] * kWeight;
        }
      }

      const outIdx = (y * w + x) * 4;
      dest[outIdx] = Math.max(0, Math.min(255, Math.round(r / div + offset)));
      dest[outIdx + 1] = Math.max(0, Math.min(255, Math.round(g / div + offset)));
      dest[outIdx + 2] = Math.max(0, Math.min(255, Math.round(b / div + offset)));
      dest[outIdx + 3] = src[outIdx + 3]; // Preserve alpha
    }
  }

  return out;
}

const KERNEL_BLUR = [
  1, 2, 1,
  2, 4, 2,
  1, 2, 1,
];

const KERNEL_SHARPEN = [
  0, -1, 0,
  -1, 5, -1,
  0, -1, 0,
];

const KERNEL_EDGE = [
  -1, -1, -1,
  -1, 8, -1,
  -1, -1, -1,
];

const KERNEL_EMBOSS = [
  -2, -1, 0,
  -1, 1, 1,
  0, 1, 2,
];

/**
 * Runs the full configured pipeline over an image canvas.
 */
function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function parseHexColor(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 0,
      parseInt(clean[1] + clean[1], 16) || 0,
      parseInt(clean[2] + clean[2], 16) || 0,
    ];
  }
  if (clean.length >= 6) {
    return [
      parseInt(clean.slice(0, 2), 16) || 0,
      parseInt(clean.slice(2, 4), 16) || 0,
      parseInt(clean.slice(4, 6), 16) || 0,
    ];
  }
  return [255, 255, 255];
}

export function rotateSettingsCW90(
  s: ProcessorPipelineSettings,
): ProcessorPipelineSettings {
  return {
    ...s,
    rotation: ((s.rotation + 90) % 360) as RotationDegrees,
    flipH: s.flipV,
    flipV: s.flipH,
  };
}

export function rotateSettingsCCW90(
  s: ProcessorPipelineSettings,
): ProcessorPipelineSettings {
  return {
    ...s,
    rotation: ((s.rotation + 270) % 360) as RotationDegrees,
    flipH: s.flipV,
    flipV: s.flipH,
  };
}

export function transformImageData(
  srcData: ImageData,
  flipH: boolean,
  flipV: boolean,
  rotation: RotationDegrees,
): ImageData {
  const w = srcData.width;
  const h = srcData.height;
  const outW = rotation === 90 || rotation === 270 ? h : w;
  const outH = rotation === 90 || rotation === 270 ? w : h;
  const out = new ImageData(outW, outH);
  const src = srcData.data;
  const dst = out.data;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let rx = x;
      let ry = y;
      if (rotation === 90) {
        rx = h - 1 - y;
        ry = x;
      } else if (rotation === 180) {
        rx = w - 1 - x;
        ry = h - 1 - y;
      } else if (rotation === 270) {
        rx = y;
        ry = w - 1 - x;
      }

      const dx = flipH ? outW - 1 - rx : rx;
      const dy = flipV ? outH - 1 - ry : ry;

      const sIdx = (y * w + x) * 4;
      const dIdx = (dy * outW + dx) * 4;
      dst[dIdx] = src[sIdx];
      dst[dIdx + 1] = src[sIdx + 1];
      dst[dIdx + 2] = src[sIdx + 2];
      dst[dIdx + 3] = src[sIdx + 3];
    }
  }

  return out;
}

function trimAlphaBounds(sourceCanvas: HTMLCanvasElement): HTMLCanvasElement {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const ctx = sourceCanvas.getContext('2d', { willReadFrequently: true })!;
  const data = ctx.getImageData(0, 0, w, h).data;

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return sourceCanvas;
  }

  const outW = maxX - minX + 1;
  const outH = maxY - minY + 1;
  if (outW === w && outH === h) return sourceCanvas;

  const out = document.createElement('canvas');
  out.width = outW;
  out.height = outH;
  out.getContext('2d')!.drawImage(sourceCanvas, minX, minY, outW, outH, 0, 0, outW, outH);
  return out;
}

function addUniformPadding(sourceCanvas: HTMLCanvasElement, pad: number): HTMLCanvasElement {
  const p = Math.max(0, Math.round(pad));
  if (p === 0) return sourceCanvas;
  const out = document.createElement('canvas');
  out.width = sourceCanvas.width + p * 2;
  out.height = sourceCanvas.height + p * 2;
  out.getContext('2d')!.drawImage(sourceCanvas, p, p);
  return out;
}

export function runImageProcessorPipeline(
  sourceCanvas: HTMLCanvasElement,
  settings: ProcessorPipelineSettings,
): HTMLCanvasElement {
  // 1. Spatial Transforms (Flip H/V & Exact Pixel Rotation)
  let transformedCanvas = sourceCanvas;
  if (settings.flipH || settings.flipV || settings.rotation !== 0) {
    const srcCtx = sourceCanvas.getContext('2d', { willReadFrequently: true })!;
    const rawData = srcCtx.getImageData(
      0,
      0,
      sourceCanvas.width,
      sourceCanvas.height,
    );
    const tData = transformImageData(
      rawData,
      settings.flipH,
      settings.flipV,
      settings.rotation,
    );
    transformedCanvas = document.createElement('canvas');
    transformedCanvas.width = tData.width;
    transformedCanvas.height = tData.height;
    const tCtx = transformedCanvas.getContext('2d', {
      willReadFrequently: true,
    })!;
    tCtx.putImageData(tData, 0, 0);
  }

  // Optional Alpha Trim & Uniform Padding
  if (settings.autoTrimAlpha) {
    transformedCanvas = trimAlphaBounds(transformedCanvas);
  }
  if (settings.paddingPx > 0) {
    transformedCanvas = addUniformPadding(transformedCanvas, settings.paddingPx);
  }

  const trW = transformedCanvas.width;
  const trH = transformedCanvas.height;
  let curW = trW;
  let curH = trH;

  // 2. Resizing / Power of Two / Custom WxH & Crop Mode
  if (settings.resizeMode === 'pot') {
    curW = settings.potDimension;
    curH = settings.potDimension;
  } else if (settings.resizeMode === 'nearest' || settings.resizeMode === 'custom') {
    curW = Math.max(1, settings.targetWidth);
    curH = Math.max(1, settings.targetHeight);
  }

  const workCanvas = document.createElement('canvas');
  workCanvas.width = curW;
  workCanvas.height = curH;
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true })!;

  if (settings.resizeMode !== 'none' && (curW !== trW || curH !== trH)) {
    ctx.imageSmoothingEnabled = settings.resizeMode !== 'nearest';
    const cropMode = settings.cropMode ?? 'stretch';

    if (cropMode === 'contain') {
      const scale = Math.min(curW / trW, curH / trH);
      const drawW = Math.max(1, Math.round(trW * scale));
      const drawH = Math.max(1, Math.round(trH * scale));
      const dx = Math.floor((curW - drawW) / 2);
      const dy = Math.floor((curH - drawH) / 2);
      ctx.drawImage(transformedCanvas, 0, 0, trW, trH, dx, dy, drawW, drawH);
    } else if (cropMode === 'cover') {
      const scale = Math.max(curW / trW, curH / trH);
      const srcW = Math.min(trW, curW / scale);
      const srcH = Math.min(trH, curH / scale);
      const sx = (trW - srcW) / 2;
      const sy = (trH - srcH) / 2;
      ctx.drawImage(transformedCanvas, sx, sy, srcW, srcH, 0, 0, curW, curH);
    } else {
      ctx.drawImage(transformedCanvas, 0, 0, curW, curH);
    }
  } else {
    ctx.drawImage(transformedCanvas, 0, 0);
  }

  let imgData = ctx.getImageData(0, 0, curW, curH);
  const data = imgData.data;
  const len = data.length;

  const br = settings.brightness;
  const co = settings.contrast / 100;
  const sat = (settings.saturation ?? 100) / 100;
  const tintActive = settings.tintEnabled && (settings.tintOpacity ?? 0) > 0;
  const tintAlpha = Math.max(0, Math.min(1, (settings.tintOpacity ?? 50) / 100));
  const [tr, tg, tb] = tintActive
    ? parseHexColor(settings.tintColor)
    : [255, 255, 255];

  // 3. Pixel-level adjustments (BCS, saturation, grayscale, invert, tint, threshold)
  for (let i = 0; i < len; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    // Brightness & Contrast
    if (br !== 0 || co !== 1.0) {
      r = clamp255((r - 128) * co + 128 + br);
      g = clamp255((g - 128) * co + 128 + br);
      b = clamp255((b - 128) * co + 128 + br);
    }

    // Saturation
    if (sat !== 1.0) {
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      r = clamp255(luma + (r - luma) * sat);
      g = clamp255(luma + (g - luma) * sat);
      b = clamp255(luma + (b - luma) * sat);
    }

    // Grayscale
    if (settings.grayscale) {
      const luma = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
      r = luma;
      g = luma;
      b = luma;
    }

    // Invert
    if (settings.invert) {
      r = 255 - r;
      g = 255 - g;
      b = 255 - b;
    }

    // Tint Overlay (Multiply)
    if (tintActive) {
      const mulR = (r * tr) / 255;
      const mulG = (g * tg) / 255;
      const mulB = (b * tb) / 255;
      r = Math.round(r * (1 - tintAlpha) + mulR * tintAlpha);
      g = Math.round(g * (1 - tintAlpha) + mulG * tintAlpha);
      b = Math.round(b * (1 - tintAlpha) + mulB * tintAlpha);
    }

    // Binarization / Threshold
    if (settings.thresholdEnabled) {
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const binVal = luma >= settings.thresholdValue ? 255 : 0;
      r = binVal;
      g = binVal;
      b = binVal;
    }

    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
  }

  // 4. Convolution Filters
  if (settings.filter === 'blur') {
    imgData = applyConvolution(imgData, KERNEL_BLUR, 16);
  } else if (settings.filter === 'sharpen') {
    imgData = applyConvolution(imgData, KERNEL_SHARPEN, 1);
  } else if (settings.filter === 'edge') {
    imgData = applyConvolution(imgData, KERNEL_EDGE, 1);
  } else if (settings.filter === 'emboss') {
    imgData = applyConvolution(imgData, KERNEL_EMBOSS, 1, 128);
  }

  ctx.putImageData(imgData, 0, 0);
  return workCanvas;
}
