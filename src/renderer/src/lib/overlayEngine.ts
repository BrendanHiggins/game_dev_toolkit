import { hexToRgb } from './color';
import { BlendMode, blendRgb } from './imageBlend';
import { seededNoise2D } from './noise';

export type OverlayMaskLogic = 'none' | 'luma_hide_white' | 'luma_hide_black';
export type OverlayLayerId = 'layerB' | 'layerC' | 'layerD' | 'layerE';

export interface OverlayLayerConfig {
  id: OverlayLayerId;
  label: string;
  visible: boolean;
  sourceCanvas: HTMLCanvasElement | null;
  sourceLabel: string;
  maskLogic: OverlayMaskLogic;
  tintEnabled: boolean;
  tintColor: string;
  blendMode: BlendMode;
  opacity: number; // 0 to 100
  rotation: number; // 0 to 360 degrees
  scale: number; // 0.25 to 4.0
  offsetX: number; // -50 to 50 %
  offsetY: number; // -50 to 50 %
  noiseSeed: number;
}

const DEFAULT_LAYER_PRESETS: ReadonlyArray<{
  id: OverlayLayerId;
  label: string;
  tintColor: string;
  blendMode: BlendMode;
  opacity: number;
  noiseSeed: number;
}> = [
  { id: 'layerB', label: 'LYR B', tintColor: '#389e0d', blendMode: 'multiply', opacity: 75, noiseSeed: 1337 },
  { id: 'layerC', label: 'LYR C', tintColor: '#b45309', blendMode: 'multiply', opacity: 65, noiseSeed: 4242 },
  { id: 'layerD', label: 'LYR D', tintColor: '#57534e', blendMode: 'overlay', opacity: 55, noiseSeed: 7777 },
  { id: 'layerE', label: 'LYR E', tintColor: '#cbd5e1', blendMode: 'screen', opacity: 45, noiseSeed: 9001 },
];

export function createDefaultOverlayLayers(): OverlayLayerConfig[] {
  return DEFAULT_LAYER_PRESETS.map((p) => ({
    id: p.id,
    label: p.label,
    visible: true,
    sourceCanvas: null,
    sourceLabel: 'NO DATA BUFFER',
    maskLogic: 'luma_hide_white',
    tintEnabled: false,
    tintColor: p.tintColor,
    blendMode: p.blendMode,
    opacity: p.opacity,
    rotation: 0,
    scale: 1.0,
    offsetX: 0,
    offsetY: 0,
    noiseSeed: p.noiseSeed,
  }));
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothNoise2D(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);

  const n00 = seededNoise2D(xi, yi, seed);
  const n10 = seededNoise2D(xi + 1, yi, seed);
  const n01 = seededNoise2D(xi, yi + 1, seed);
  const n11 = seededNoise2D(xi + 1, yi + 1, seed);

  const nx0 = n00 + (n10 - n00) * u;
  const nx1 = n01 + (n11 - n01) * u;
  return nx0 + (nx1 - nx0) * v;
}

/**
 * Generates seamless-friendly blotchy grayscale FBM noise (0-255, opaque alpha)
 * suited for luma-masked weathering overlays (moss, rust, dirt).
 */
export function generateOverlayNoiseCanvas(
  width: number,
  height: number,
  seed: number,
): HTMLCanvasElement {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const img = ctx.createImageData(w, h);
  const data = img.data;

  const baseFreq = 6 / Math.max(1, Math.min(w, h));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0;
      let amp = 0.55;
      let ampSum = 0;
      let freq = baseFreq;

      for (let oct = 0; oct < 4; oct++) {
        sum += smoothNoise2D(x * freq, y * freq, seed + oct * 37) * amp;
        ampSum += amp;
        amp *= 0.5;
        freq *= 2;
      }

      // Normalize to [0, 1] and apply mild contrast shaping for distinct patches
      const norm = clamp01((sum / ampSum) * 0.5 + 0.5);
      const shaped = clamp01((norm - 0.5) * 1.35 + 0.5);
      const val = Math.round(shaped * 255);

      const idx = (y * w + x) * 4;
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = val;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
}

export function computeOverlayMaskWeight(
  r: number,
  g: number,
  b: number,
  logic: OverlayMaskLogic,
): number {
  switch (logic) {
    case 'none':
      return 1;
    case 'luma_hide_white':
      return clamp01(1 - (0.299 * r + 0.587 * g + 0.114 * b) / 255);
    case 'luma_hide_black':
      return clamp01((0.299 * r + 0.587 * g + 0.114 * b) / 255);
    default:
      return 1;
  }
}

function sampleWrappedBilinear(
  src: Uint8ClampedArray,
  srcW: number,
  srcH: number,
  u: number,
  v: number,
): [number, number, number, number] {
  const wu = ((u % 1) + 1) % 1;
  const wv = ((v % 1) + 1) % 1;
  const fx = wu * srcW;
  const fy = wv * srcH;
  const x0 = Math.floor(fx) % srcW;
  const y0 = Math.floor(fy) % srcH;
  const x1 = (x0 + 1) % srcW;
  const y1 = (y0 + 1) % srcH;
  const tx = fx - Math.floor(fx);
  const ty = fy - Math.floor(fy);

  const i00 = (y0 * srcW + x0) * 4;
  const i10 = (y0 * srcW + x1) * 4;
  const i01 = (y1 * srcW + x0) * 4;
  const i11 = (y1 * srcW + x1) * 4;

  const w00 = (1 - tx) * (1 - ty);
  const w10 = tx * (1 - ty);
  const w01 = (1 - tx) * ty;
  const w11 = tx * ty;

  return [
    src[i00] * w00 + src[i10] * w10 + src[i01] * w01 + src[i11] * w11,
    src[i00 + 1] * w00 + src[i10 + 1] * w10 + src[i01 + 1] * w01 + src[i11 + 1] * w11,
    src[i00 + 2] * w00 + src[i10 + 2] * w10 + src[i01 + 2] * w01 + src[i11 + 2] * w11,
    src[i00 + 3] * w00 + src[i10 + 3] * w10 + src[i01 + 3] * w01 + src[i11 + 3] * w11,
  ];
}

/**
 * Composites up to 4 overlay layers (B-E) onto Base Layer A with wrapped
 * rotation/scale/offset transforms, luma masking, tint override, and blend modes.
 */
export function compositeOverlayEngine(
  baseCanvas: HTMLCanvasElement,
  layers: readonly OverlayLayerConfig[],
): HTMLCanvasElement {
  const outW = Math.max(1, baseCanvas.width);
  const outH = Math.max(1, baseCanvas.height);

  const out = document.createElement('canvas');
  out.width = outW;
  out.height = outH;
  const ctx = out.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(baseCanvas, 0, 0, outW, outH);

  const outData = ctx.getImageData(0, 0, outW, outH);
  const outPixels = outData.data;

  for (let l = 0; l < layers.length; l++) {
    const layer = layers[l];
    if (!layer.visible || !layer.sourceCanvas || layer.opacity <= 0) continue;

    const srcW = Math.max(1, layer.sourceCanvas.width);
    const srcH = Math.max(1, layer.sourceCanvas.height);
    const sCtx = layer.sourceCanvas.getContext('2d', { willReadFrequently: true })!;
    const srcPixels = sCtx.getImageData(0, 0, srcW, srcH).data;

    const rad = (-layer.rotation * Math.PI) / 180;
    const cosR = Math.cos(rad);
    const sinR = Math.sin(rad);
    const invScale = 1 / Math.max(0.05, layer.scale);
    const op = Math.max(0, Math.min(100, layer.opacity)) / 100;
    const [tintR, tintG, tintB] = hexToRgb(layer.tintColor);
    const offX = layer.offsetX / 100;
    const offY = layer.offsetY / 100;
    const halfW = outW * 0.5;
    const halfH = outH * 0.5;

    for (let y = 0; y < outH; y++) {
      const dy = y - halfH;
      for (let x = 0; x < outW; x++) {
        const dx = x - halfW;
        const rx = (dx * cosR - dy * sinR) * invScale;
        const ry = (dx * sinR + dy * cosR) * invScale;

        const u = rx / outW + 0.5 - offX;
        const v = ry / outH + 0.5 - offY;

        const [sr, sg, sb, sa] = sampleWrappedBilinear(srcPixels, srcW, srcH, u, v);
        const maskW = computeOverlayMaskWeight(sr, sg, sb, layer.maskLogic);
        const ta = (sa / 255) * maskW * op;
        if (ta <= 0) continue;

        const idx = (y * outW + x) * 4;
        const ba = outPixels[idx + 3] / 255;

        const useR = layer.tintEnabled ? tintR : Math.round(sr);
        const useG = layer.tintEnabled ? tintG : Math.round(sg);
        const useB = layer.tintEnabled ? tintB : Math.round(sb);

        if (ba <= 0) {
          outPixels[idx] = useR;
          outPixels[idx + 1] = useG;
          outPixels[idx + 2] = useB;
          outPixels[idx + 3] = Math.round(ta * 255);
        } else {
          const [outR, outG, outB] = blendRgb(
            outPixels[idx],
            outPixels[idx + 1],
            outPixels[idx + 2],
            useR,
            useG,
            useB,
            layer.blendMode,
            ta,
          );
          const outA = Math.min(1, ta + ba * (1 - ta));
          outPixels[idx] = outR;
          outPixels[idx + 1] = outG;
          outPixels[idx + 2] = outB;
          outPixels[idx + 3] = Math.round(outA * 255);
        }
      }
    }
  }

  ctx.putImageData(outData, 0, 0);
  return out;
}
