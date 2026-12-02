/**
 * Alpha thresholding, luminance-to-alpha keying, and edge de-fringing
 * algorithms for Bulk Alpha Threshold.
 */

export interface AlphaThresholdOptions {
  cutoff: number; // 0 to 255 (pixels <= cutoff become 0)
  opaqueThreshold: number; // 0 to 255 (pixels >= opaqueThreshold become 255)
  defringe: boolean; // Bleed opaque neighbor colors into semi-transparent edges
  unpremultiply: boolean;
  invertAlpha: boolean;
}

export const DEFAULT_ALPHA_OPTIONS: AlphaThresholdOptions = {
  cutoff: 128,
  opaqueThreshold: 240,
  defringe: true,
  unpremultiply: false,
  invertAlpha: false,
};

export interface BrightnessAlphaOptions {
  blackThreshold: number; // 0 to 255 (luma <= blackThreshold -> alpha 0)
  startIndex: number; // 0 to 255 (brightness clip band start)
  endIndex: number; // 0 to 255 (brightness clip band end)
  rangeOpacity: number; // 0 to 100 (% opacity for pixels within clip band)
  invertAlpha: boolean;
  defringe: boolean;
}

export const DEFAULT_BRIGHTNESS_ALPHA_OPTIONS: BrightnessAlphaOptions = {
  blackThreshold: 4,
  startIndex: 0,
  endIndex: 110,
  rangeOpacity: 50,
  invertAlpha: false,
  defringe: false,
};

function applyDefringePass(
  dest: Uint8ClampedArray,
  w: number,
  h: number,
  opaqueThreshold: number,
): void {
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const a = dest[idx + 3];

      if (a > 0 && a < 255) {
        let sumR = 0;
        let sumG = 0;
        let sumB = 0;
        let count = 0;

        for (let dy = -1; dy <= 1; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= h) continue;

          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx;
            if (nx < 0 || nx >= w) continue;

            const nIdx = (ny * w + nx) * 4;
            if (dest[nIdx + 3] >= opaqueThreshold) {
              sumR += dest[nIdx];
              sumG += dest[nIdx + 1];
              sumB += dest[nIdx + 2];
              count++;
            }
          }
        }

        if (count > 0) {
          dest[idx] = Math.round(sumR / count);
          dest[idx + 1] = Math.round(sumG / count);
          dest[idx + 2] = Math.round(sumB / count);
        }
      }
    }
  }
}

/**
 * Applies alpha thresholding and edge de-fringing to ImageData.
 */
export function processAlphaThreshold(
  imgData: ImageData,
  options: AlphaThresholdOptions,
): ImageData {
  const w = imgData.width;
  const h = imgData.height;
  const out = new ImageData(w, h);
  const src = imgData.data;
  const dest = out.data;

  // 1. First pass: Apply thresholding, un-premultiplication, and alpha inversion
  for (let i = 0; i < src.length; i += 4) {
    let r = src[i];
    let g = src[i + 1];
    let b = src[i + 2];
    let a = src[i + 3];

    if (options.invertAlpha) {
      a = 255 - a;
    }

    if (options.unpremultiply && a > 0 && a < 255) {
      const alphaFactor = 255 / a;
      r = Math.min(255, Math.round(r * alphaFactor));
      g = Math.min(255, Math.round(g * alphaFactor));
      b = Math.min(255, Math.round(b * alphaFactor));
    }

    if (a <= options.cutoff) {
      a = 0;
    } else if (a >= options.opaqueThreshold) {
      a = 255;
    }

    dest[i] = r;
    dest[i + 1] = g;
    dest[i + 2] = b;
    dest[i + 3] = a;
  }

  // 2. Second pass: Edge De-fringing
  if (options.defringe) {
    applyDefringePass(dest, w, h, options.opaqueThreshold);
  }

  return out;
}

/**
 * Converts pixel luminance into alpha transparency:
 * - Pixels with luminance <= blackThreshold become 100% transparent (0 alpha)
 * - Pixels within [startIndex, endIndex] have alpha scaled by rangeOpacity
 * - Optional alpha inversion and edge color de-fringing
 */
export function processBrightnessAlpha(
  imgData: ImageData,
  options: BrightnessAlphaOptions,
): ImageData {
  const w = imgData.width;
  const h = imgData.height;
  const out = new ImageData(w, h);
  const src = imgData.data;
  const dest = out.data;

  const rangeMin = Math.min(options.startIndex, options.endIndex);
  const rangeMax = Math.max(options.startIndex, options.endIndex);
  const rangeFactor = Math.max(0, Math.min(100, options.rangeOpacity)) / 100;

  for (let i = 0; i < src.length; i += 4) {
    const r = src[i];
    const g = src[i + 1];
    const b = src[i + 2];
    let outA = src[i + 3];

    const luma = 0.299 * r + 0.587 * g + 0.114 * b;

    if (luma <= options.blackThreshold) {
      outA = 0;
    } else if (luma >= rangeMin && luma <= rangeMax) {
      outA = Math.round(outA * rangeFactor);
    }

    if (options.invertAlpha) {
      outA = 255 - outA;
    }

    dest[i] = r;
    dest[i + 1] = g;
    dest[i + 2] = b;
    dest[i + 3] = Math.max(0, Math.min(255, outA));
  }

  if (options.defringe) {
    applyDefringePass(dest, w, h, 240);
  }

  return out;
}

export interface ChromaKeyOptions {
  keyColor: string;
  tolerance: number; // 0 to 180
  softness: number; // 0 to 80
  spillSuppression: number; // 0 to 100 (%)
  invertAlpha: boolean;
  defringe: boolean;
}

export const DEFAULT_CHROMA_KEY_OPTIONS: ChromaKeyOptions = {
  keyColor: '#00ff00',
  tolerance: 45,
  softness: 20,
  spillSuppression: 50,
  invertAlpha: false,
  defringe: true,
};

function parseKeyHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 0,
      parseInt(clean[1] + clean[1], 16) || 0,
      parseInt(clean[2] + clean[2], 16) || 0,
    ];
  }
  return [
    parseInt(clean.slice(0, 2), 16) || 0,
    parseInt(clean.slice(2, 4), 16) || 0,
    parseInt(clean.slice(4, 6), 16) || 0,
  ];
}

/**
 * Chroma-keys out a target background color with tolerance, edge softness,
 * and optional color spill suppression.
 */
export function processChromaKey(
  imgData: ImageData,
  options: ChromaKeyOptions,
): ImageData {
  const w = imgData.width;
  const h = imgData.height;
  const out = new ImageData(w, h);
  const src = imgData.data;
  const dest = out.data;

  const [kr, kg, kb] = parseKeyHex(options.keyColor);
  const tol = Math.max(0, options.tolerance);
  const soft = Math.max(0, options.softness);
  const spillAmt = Math.max(0, Math.min(100, options.spillSuppression)) / 100;

  for (let i = 0; i < src.length; i += 4) {
    let r = src[i];
    let g = src[i + 1];
    let b = src[i + 2];
    const origA = src[i + 3];

    const dr = r - kr;
    const dg = g - kg;
    const db = b - kb;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);

    let keyFactor = 1;
    if (dist <= tol) {
      keyFactor = 0;
    } else if (soft > 0 && dist < tol + soft) {
      keyFactor = (dist - tol) / soft;
    }

    if (spillAmt > 0 && dist < tol + soft + 45) {
      const proximity = Math.max(0, 1 - dist / Math.max(1, tol + soft + 45));
      const desat = spillAmt * proximity;
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      r = Math.round(r * (1 - desat) + luma * desat);
      g = Math.round(g * (1 - desat) + luma * desat);
      b = Math.round(b * (1 - desat) + luma * desat);
    }

    let outA = Math.round(origA * keyFactor);
    if (options.invertAlpha) {
      outA = 255 - outA;
    }

    dest[i] = r;
    dest[i + 1] = g;
    dest[i + 2] = b;
    dest[i + 3] = Math.max(0, Math.min(255, outA));
  }

  if (options.defringe) {
    applyDefringePass(dest, w, h, 240);
  }

  return out;
}
