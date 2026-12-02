import { hexToRgb } from './color';

/**
 * Multi-layer image compositor and game/DCC blend modes for Image Blend tool.
 */

export type BlendMode =
  | 'normal'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'colordodge'
  | 'linearburn'
  | 'difference'
  | 'add'
  | 'subtract';

export type MaskLogic = 'luma' | 'luma_inv' | 'alpha' | 'alpha_inv';

export type MaskTarget =
  | 'top_layers'
  | 'layer1'
  | 'layer2'
  | 'layer3'
  | 'final_alpha';

export interface SolidBaseLayer {
  enabled: boolean;
  color: string;
  opacity: number; // 0 to 100
}

export interface BlendLayerInput {
  id: 'layer1' | 'layer2' | 'layer3';
  canvas: HTMLCanvasElement;
  blendMode: BlendMode;
  opacity: number; // 0 to 100
  enabled: boolean;
}

export interface MaskLayerConfig {
  canvas: HTMLCanvasElement | null;
  logic: MaskLogic;
  target: MaskTarget;
}

export interface MultiBlendOptions {
  width: number;
  height: number;
  baseColorLayer?: SolidBaseLayer;
  layers: BlendLayerInput[];
  mask?: MaskLayerConfig;
}

export const BLEND_MODE_OPTIONS: ReadonlyArray<{ label: string; value: BlendMode }> = [
  { label: 'Normal / Mix (Alpha Over)', value: 'normal' },
  { label: 'Multiply (Darkening / Shadows)', value: 'multiply' },
  { label: 'Screen (Highlights / Glow)', value: 'screen' },
  { label: 'Overlay (High Contrast Pop)', value: 'overlay' },
  { label: 'Darken (Minimum Channel)', value: 'darken' },
  { label: 'Lighten (Maximum Channel)', value: 'lighten' },
  { label: 'Color Dodge (Bright Laser/FX)', value: 'colordodge' },
  { label: 'Linear Burn (Deep Burn)', value: 'linearburn' },
  { label: 'Difference (Inversion Delta)', value: 'difference' },
  { label: 'Add (Linear Dodge Glow)', value: 'add' },
  { label: 'Subtract (Shadow Subtraction)', value: 'subtract' },
];

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function clamp100(v: number): number {
  return v < 0 ? 0 : v > 100 ? 100 : v;
}

/**
 * Calculates blended channel value for base (B) and top (T) in [0, 255].
 */
export function blendChannel(b: number, t: number, mode: BlendMode): number {
  switch (mode) {
    case 'normal':
      return t;
    case 'multiply':
      return (b * t) / 255;
    case 'screen':
      return 255 - ((255 - b) * (255 - t)) / 255;
    case 'overlay':
      return b < 128
        ? (2 * b * t) / 255
        : 255 - (2 * (255 - b) * (255 - t)) / 255;
    case 'darken':
      return Math.min(b, t);
    case 'lighten':
      return Math.max(b, t);
    case 'colordodge':
      return t === 255 ? 255 : Math.min(255, (b * 255) / (255 - t));
    case 'linearburn':
      return Math.max(0, b + t - 255);
    case 'difference':
      return Math.abs(b - t);
    case 'add':
      return Math.min(255, b + t);
    case 'subtract':
      return Math.max(0, b - t);
    default:
      return t;
  }
}

/**
 * Blends a single RGB pixel with opacity.
 */
export function blendRgb(
  baseR: number,
  baseG: number,
  baseB: number,
  topR: number,
  topG: number,
  topB: number,
  mode: BlendMode,
  opacity: number, // 0.0 to 1.0
): [number, number, number] {
  const blR = blendChannel(baseR, topR, mode);
  const blG = blendChannel(baseG, topG, mode);
  const blB = blendChannel(baseB, topB, mode);

  return [
    Math.round(baseR * (1 - opacity) + blR * opacity),
    Math.round(baseG * (1 - opacity) + blG * opacity),
    Math.round(baseB * (1 - opacity) + blB * opacity),
  ];
}

/**
 * Computes mask weight in [0, 1] from RGBA pixel and selected mask logic.
 */
export function computeMaskWeight(
  r: number,
  g: number,
  b: number,
  a: number,
  logic: MaskLogic,
): number {
  switch (logic) {
    case 'luma':
      return clamp01((0.299 * r + 0.587 * g + 0.114 * b) / 255);
    case 'luma_inv':
      return clamp01(1 - (0.299 * r + 0.587 * g + 0.114 * b) / 255);
    case 'alpha':
      return clamp01(a / 255);
    case 'alpha_inv':
      return clamp01(1 - a / 255);
    default:
      return 1;
  }
}

/**
 * Composites Layer 0 solid color base, up to 3 image layers with independent
 * blend modes and opacities, and an optional mask buffer.
 */
export function compositeMultiLayer(options: MultiBlendOptions): HTMLCanvasElement {
  const w = Math.max(1, Math.round(options.width));
  const h = Math.max(1, Math.round(options.height));

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d', { willReadFrequently: true })!;
  const outData = ctx.createImageData(w, h);
  const outPixels = outData.data;
  const len = outPixels.length;

  // Stage 0: Optional Solid Color Base Layer
  const baseColor = options.baseColorLayer;
  if (baseColor?.enabled && baseColor.opacity > 0) {
    const [r0, g0, b0] = hexToRgb(baseColor.color);
    const a0 = Math.round((clamp100(baseColor.opacity) / 100) * 255);
    for (let i = 0; i < len; i += 4) {
      outPixels[i] = r0;
      outPixels[i + 1] = g0;
      outPixels[i + 2] = b0;
      outPixels[i + 3] = a0;
    }
  }

  // Pre-extract mask buffer pixels once if present
  let maskPixels: Uint8ClampedArray | null = null;
  if (options.mask?.canvas) {
    const mCanvas = document.createElement('canvas');
    mCanvas.width = w;
    mCanvas.height = h;
    const mctx = mCanvas.getContext('2d', { willReadFrequently: true })!;
    mctx.drawImage(options.mask.canvas, 0, 0, w, h);
    maskPixels = mctx.getImageData(0, 0, w, h).data;
  }

  // Reusable scratch canvas for scaling each layer to output dimensions
  const scratch = document.createElement('canvas');
  scratch.width = w;
  scratch.height = h;
  const sctx = scratch.getContext('2d', { willReadFrequently: true })!;

  for (let l = 0; l < options.layers.length; l++) {
    const layer = options.layers[l];
    if (!layer.enabled || layer.opacity <= 0) continue;

    sctx.clearRect(0, 0, w, h);
    sctx.drawImage(layer.canvas, 0, 0, w, h);
    const tPixels = sctx.getImageData(0, 0, w, h).data;
    const layerOp = clamp100(layer.opacity) / 100;

    const useMask = Boolean(
      maskPixels &&
        options.mask &&
        (options.mask.target === layer.id ||
          (options.mask.target === 'top_layers' && layer.id !== 'layer1')),
    );
    const maskLogic = options.mask?.logic ?? 'luma';

    for (let i = 0; i < len; i += 4) {
      const maskW =
        useMask && maskPixels
          ? computeMaskWeight(
              maskPixels[i],
              maskPixels[i + 1],
              maskPixels[i + 2],
              maskPixels[i + 3],
              maskLogic,
            )
          : 1;

      const ta = (tPixels[i + 3] / 255) * layerOp * maskW;
      if (ta <= 0) continue;

      const ba = outPixels[i + 3] / 255;
      const tr = tPixels[i];
      const tg = tPixels[i + 1];
      const tb = tPixels[i + 2];

      if (ba <= 0) {
        outPixels[i] = tr;
        outPixels[i + 1] = tg;
        outPixels[i + 2] = tb;
        outPixels[i + 3] = Math.round(ta * 255);
      } else {
        const [outR, outG, outB] = blendRgb(
          outPixels[i],
          outPixels[i + 1],
          outPixels[i + 2],
          tr,
          tg,
          tb,
          layer.blendMode,
          ta,
        );
        const outA = Math.min(1, ta + ba * (1 - ta));
        outPixels[i] = outR;
        outPixels[i + 1] = outG;
        outPixels[i + 2] = outB;
        outPixels[i + 3] = Math.round(outA * 255);
      }
    }
  }

  // Optional final output alpha mask
  if (maskPixels && options.mask?.target === 'final_alpha') {
    const logic = options.mask.logic;
    for (let i = 0; i < len; i += 4) {
      const wMask = computeMaskWeight(
        maskPixels[i],
        maskPixels[i + 1],
        maskPixels[i + 2],
        maskPixels[i + 3],
        logic,
      );
      outPixels[i + 3] = Math.round(outPixels[i + 3] * wMask);
    }
  }

  ctx.putImageData(outData, 0, 0);
  return out;
}

/**
 * Composites two image canvases together using blend mode and opacity.
 */
export function compositeCanvases(
  baseCanvas: HTMLCanvasElement,
  blendCanvas: HTMLCanvasElement,
  mode: BlendMode,
  opacity: number, // 0 to 100
): HTMLCanvasElement {
  return compositeMultiLayer({
    width: baseCanvas.width,
    height: baseCanvas.height,
    layers: [
      {
        id: 'layer1',
        canvas: baseCanvas,
        blendMode: 'normal',
        opacity: 100,
        enabled: true,
      },
      {
        id: 'layer2',
        canvas: blendCanvas,
        blendMode: mode,
        opacity,
        enabled: true,
      },
    ],
  });
}
