export type SourceChannel = 'luma' | 'r' | 'g' | 'b' | 'a';

export interface ChannelSlotConfig {
  canvas: HTMLCanvasElement | null;
  sourceChannel: SourceChannel;
  invert: boolean;
  fallback: number; // 0 to 255 when canvas is null
}

export interface PackChannelsOptions {
  width: number;
  height: number;
  r: ChannelSlotConfig;
  g: ChannelSlotConfig;
  b: ChannelSlotConfig;
  a: ChannelSlotConfig;
}

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function sampleSlotChannel(
  slot: ChannelSlotConfig,
  w: number,
  h: number,
): Uint8ClampedArray {
  const count = w * h;
  const out = new Uint8ClampedArray(count);

  if (!slot.canvas) {
    const val = slot.invert ? 255 - clamp255(slot.fallback) : clamp255(slot.fallback);
    out.fill(val);
    return out;
  }

  const temp = document.createElement('canvas');
  temp.width = w;
  temp.height = h;
  const tctx = temp.getContext('2d', { willReadFrequently: true })!;
  tctx.drawImage(slot.canvas, 0, 0, w, h);
  const data = tctx.getImageData(0, 0, w, h).data;

  for (let i = 0; i < count; i++) {
    const p = i * 4;
    let val = 0;
    switch (slot.sourceChannel) {
      case 'r':
        val = data[p];
        break;
      case 'g':
        val = data[p + 1];
        break;
      case 'b':
        val = data[p + 2];
        break;
      case 'a':
        val = data[p + 3];
        break;
      case 'luma':
      default:
        val = Math.round(0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]);
        break;
    }
    out[i] = slot.invert ? 255 - val : val;
  }

  return out;
}

/**
 * Packs 4 independent grayscale/channel sources into a single RGBA texture
 * (e.g. Unreal ORM, Unity Mask Map, Godot ORM).
 */
export function packRgbaChannels(options: PackChannelsOptions): HTMLCanvasElement {
  const w = Math.max(1, Math.round(options.width));
  const h = Math.max(1, Math.round(options.height));

  const rArr = sampleSlotChannel(options.r, w, h);
  const gArr = sampleSlotChannel(options.g, w, h);
  const bArr = sampleSlotChannel(options.b, w, h);
  const aArr = sampleSlotChannel(options.a, w, h);

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d', { willReadFrequently: true })!;
  const img = ctx.createImageData(w, h);
  const d = img.data;

  const total = w * h;
  for (let i = 0; i < total; i++) {
    const p = i * 4;
    d[p] = rArr[i];
    d[p + 1] = gArr[i];
    d[p + 2] = bArr[i];
    d[p + 3] = aArr[i];
  }

  ctx.putImageData(img, 0, 0);
  return out;
}

/**
 * Splits an RGBA texture into 4 standalone grayscale canvases (R, G, B, A).
 */
export function unpackRgbaChannels(sourceCanvas: HTMLCanvasElement): {
  r: HTMLCanvasElement;
  g: HTMLCanvasElement;
  b: HTMLCanvasElement;
  a: HTMLCanvasElement;
} {
  const w = Math.max(1, sourceCanvas.width);
  const h = Math.max(1, sourceCanvas.height);
  const srcCtx = sourceCanvas.getContext('2d', { willReadFrequently: true })!;
  const srcData = srcCtx.getImageData(0, 0, w, h).data;
  const total = w * h;

  const makeChannelCanvas = (offset: 0 | 1 | 2 | 3): HTMLCanvasElement => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    const outImg = ctx.createImageData(w, h);
    const out = outImg.data;
    for (let i = 0; i < total; i++) {
      const p = i * 4;
      const v = srcData[p + offset];
      out[p] = v;
      out[p + 1] = v;
      out[p + 2] = v;
      out[p + 3] = 255;
    }
    ctx.putImageData(outImg, 0, 0);
    return c;
  };

  return {
    r: makeChannelCanvas(0),
    g: makeChannelCanvas(1),
    b: makeChannelCanvas(2),
    a: makeChannelCanvas(3),
  };
}
