export interface NormalMapOptions {
  strength: number; // typical 1.0 to 10.0
  invertR: boolean; // invert X
  invertG: boolean; // invert Y (DirectX vs OpenGL format)
  heightSource: 'luminance' | 'red' | 'green' | 'blue' | 'alpha';
}

function extractHeightField(
  sourceCanvas: HTMLCanvasElement,
  heightSource: NormalMapOptions['heightSource'],
): { w: number; h: number; heights: Float32Array } {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const sctx = sourceCanvas.getContext('2d', { willReadFrequently: true });
  const heights = new Float32Array(w * h);
  if (!sctx || w === 0 || h === 0) return { w, h, heights };

  const srcData = sctx.getImageData(0, 0, w, h).data;
  for (let i = 0; i < w * h; i++) {
    const idx = i * 4;
    const r = srcData[idx];
    const g = srcData[idx + 1];
    const b = srcData[idx + 2];
    const a = srcData[idx + 3];

    let val = 0;
    switch (heightSource) {
      case 'red':
        val = r / 255;
        break;
      case 'green':
        val = g / 255;
        break;
      case 'blue':
        val = b / 255;
        break;
      case 'alpha':
        val = a / 255;
        break;
      case 'luminance':
      default:
        val = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        break;
    }
    heights[i] = val;
  }
  return { w, h, heights };
}

function sampleWrappedHeight(
  heights: Float32Array,
  w: number,
  h: number,
  x: number,
  y: number,
): number {
  const wx = ((x % w) + w) % w;
  const wy = ((y % h) + h) % h;
  return heights[wy * w + wx];
}

export function generateNormalMap(
  sourceCanvas: HTMLCanvasElement,
  options: NormalMapOptions,
): HTMLCanvasElement {
  const { w, h, heights } = extractHeightField(sourceCanvas, options.heightSource);
  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;

  const octx = outCanvas.getContext('2d');
  if (!octx || w === 0 || h === 0) return outCanvas;

  const outImageData = octx.createImageData(w, h);
  const outData = outImageData.data;
  const strength = Math.max(0.01, options.strength);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sampleWrappedHeight(heights, w, h, x - 1, y - 1);
      const l = sampleWrappedHeight(heights, w, h, x - 1, y);
      const bl = sampleWrappedHeight(heights, w, h, x - 1, y + 1);

      const tr = sampleWrappedHeight(heights, w, h, x + 1, y - 1);
      const r = sampleWrappedHeight(heights, w, h, x + 1, y);
      const br = sampleWrappedHeight(heights, w, h, x + 1, y + 1);

      const t = sampleWrappedHeight(heights, w, h, x, y - 1);
      const b = sampleWrappedHeight(heights, w, h, x, y + 1);

      let dX = tr + 2.0 * r + br - (tl + 2.0 * l + bl);
      let dY = bl + 2.0 * b + br - (tl + 2.0 * t + tr);

      dX *= strength;
      dY *= strength;

      if (options.invertR) dX = -dX;
      if (options.invertG) dY = -dY;

      let nx = -dX;
      let ny = -dY;
      let nz = 1.0;

      const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx /= len;
      ny /= len;
      nz /= len;

      const outIdx = (y * w + x) * 4;
      outData[outIdx] = Math.round((nx + 1.0) * 0.5 * 255);
      outData[outIdx + 1] = Math.round((ny + 1.0) * 0.5 * 255);
      outData[outIdx + 2] = Math.round((nz + 1.0) * 0.5 * 255);
      outData[outIdx + 3] = 255;
    }
  }

  octx.putImageData(outImageData, 0, 0);
  return outCanvas;
}

/**
 * Computes a screen/horizon-based Ambient Occlusion companion map from the heightfield.
 */
export function generateAmbientOcclusionMap(
  sourceCanvas: HTMLCanvasElement,
  options: {
    strength: number;
    radius: number;
    heightSource: NormalMapOptions['heightSource'];
  },
): HTMLCanvasElement {
  const { w, h, heights } = extractHeightField(sourceCanvas, options.heightSource);
  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const octx = outCanvas.getContext('2d');
  if (!octx || w === 0 || h === 0) return outCanvas;

  const outImg = octx.createImageData(w, h);
  const out = outImg.data;
  const rad = Math.max(1, Math.min(16, Math.round(options.radius)));
  const str = Math.max(0.1, options.strength);
  const dirs: ReadonlyArray<readonly [number, number]> = [
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [-1, -1],
    [0, -1],
    [1, -1],
  ];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const h0 = heights[y * w + x];
      let occSum = 0;

      for (let d = 0; d < dirs.length; d++) {
        const dx = dirs[d][0];
        const dy = dirs[d][1];
        let maxSlope = 0;
        for (let step = 1; step <= rad; step++) {
          const hs = sampleWrappedHeight(heights, w, h, x + dx * step, y + dy * step);
          const slope = (hs - h0) / step;
          if (slope > maxSlope) maxSlope = slope;
        }
        occSum += maxSlope;
      }

      const avgOcc = occSum / dirs.length;
      const ao = Math.max(0, Math.min(1, 1 - avgOcc * str * 0.5));
      const v = Math.round(ao * 255);
      const idx = (y * w + x) * 4;
      out[idx] = v;
      out[idx + 1] = v;
      out[idx + 2] = v;
      out[idx + 3] = 255;
    }
  }

  octx.putImageData(outImg, 0, 0);
  return outCanvas;
}

/**
 * Computes a Laplacian Curvature / Cavity map centered at neutral 128 gray
 * (bright = convex ridge, dark = concave cavity).
 */
export function generateCurvatureMap(
  sourceCanvas: HTMLCanvasElement,
  options: {
    strength: number;
    heightSource: NormalMapOptions['heightSource'];
  },
): HTMLCanvasElement {
  const { w, h, heights } = extractHeightField(sourceCanvas, options.heightSource);
  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const octx = outCanvas.getContext('2d');
  if (!octx || w === 0 || h === 0) return outCanvas;

  const outImg = octx.createImageData(w, h);
  const out = outImg.data;
  const str = Math.max(0.1, options.strength);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const h0 = heights[y * w + x];
      const l = sampleWrappedHeight(heights, w, h, x - 1, y);
      const r = sampleWrappedHeight(heights, w, h, x + 1, y);
      const t = sampleWrappedHeight(heights, w, h, x, y - 1);
      const b = sampleWrappedHeight(heights, w, h, x, y + 1);

      const lap = 4 * h0 - (l + r + t + b);
      const val = Math.max(0, Math.min(255, Math.round(128 + lap * str * 48)));
      const idx = (y * w + x) * 4;
      out[idx] = val;
      out[idx + 1] = val;
      out[idx + 2] = val;
      out[idx + 3] = 255;
    }
  }

  octx.putImageData(outImg, 0, 0);
  return outCanvas;
}
