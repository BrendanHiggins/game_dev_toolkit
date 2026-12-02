/**
 * Gradient rendering engine supporting solid color stops and texture-to-color / texture-to-texture stops.
 */

export type GradientType = 'linear' | 'radial';
export type GradientStopMode = 'color' | 'texture';
export type TextureFitMode = 'tile' | 'stretch';

export interface GradientStop {
  id: string;
  mode: GradientStopMode;
  color: string;
  alpha: number; // 0..100
  pos: number; // 0..100
  textureDataUrl?: string;
  textureName?: string;
  textureFit?: TextureFitMode;
}

export function createStopId(): string {
  return `stop_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = (hex || '#000000').replace('#', '');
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

export function getLinearEndpoints(
  width: number,
  height: number,
  direction: string,
): { x0: number; y0: number; x1: number; y1: number } {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  switch (direction) {
    case 'n':
      return { x0: w / 2, y0: h, x1: w / 2, y1: 0 };
    case 's':
      return { x0: w / 2, y0: 0, x1: w / 2, y1: h };
    case 'e':
      return { x0: 0, y0: h / 2, x1: w, y1: h / 2 };
    case 'w':
      return { x0: w, y0: h / 2, x1: 0, y1: h / 2 };
    case 'ne':
      return { x0: 0, y0: h, x1: w, y1: 0 };
    case 'nw':
      return { x0: w, y0: h, x1: 0, y1: 0 };
    case 'se':
      return { x0: 0, y0: 0, x1: w, y1: h };
    case 'sw':
      return { x0: w, y0: 0, x1: 0, y1: h };
    default:
      return { x0: 0, y0: 0, x1: 0, y1: h };
  }
}

function sampleImagePixels(
  img: HTMLImageElement,
  width: number,
  height: number,
  fit: TextureFitMode,
): Uint8ClampedArray {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return new Uint8ClampedArray(width * height * 4);

  if (fit === 'stretch') {
    ctx.drawImage(img, 0, 0, width, height);
  } else {
    const iw = Math.max(1, img.width || width);
    const ih = Math.max(1, img.height || height);
    for (let y = 0; y < height; y += ih) {
      for (let x = 0; x < width; x += iw) {
        ctx.drawImage(img, x, y, iw, ih);
      }
    }
  }

  return ctx.getImageData(0, 0, width, height).data;
}

interface PreparedStop {
  t: number;
  alphaScale: number;
  rgb: [number, number, number];
  pixels: Uint8ClampedArray | null;
}

export function renderGradientToCanvas(
  canvas: HTMLCanvasElement,
  sizeOrWidth: number,
  type: GradientType,
  direction: string,
  stops: GradientStop[],
  imageCache: Map<string, HTMLImageElement>,
  heightOverride?: number,
): void {
  const width = Math.max(1, Math.round(sizeOrWidth));
  const height = Math.max(1, Math.round(heightOverride ?? sizeOrWidth));
  if (stops.length === 0) return;

  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  ctx.clearRect(0, 0, width, height);

  const sorted = [...stops].sort((a, b) => a.pos - b.pos);
  const hasTextureStop = sorted.some(
    (s) => s.mode === 'texture' && !!s.textureDataUrl && imageCache.has(s.textureDataUrl),
  );

  // Fast native CanvasGradient path when all active stops are solid colors
  if (!hasTextureStop) {
    let grad: CanvasGradient;
    if (type === 'linear') {
      const { x0, y0, x1, y1 } = getLinearEndpoints(width, height, direction);
      grad = ctx.createLinearGradient(x0, y0, x1, y1);
    } else {
      const cx = width / 2;
      const cy = height / 2;
      const radius = Math.max(1, Math.min(width, height) / 2);
      grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    }

    for (const stop of sorted) {
      const [r, g, b] = parseHexRgb(stop.color);
      const a = Math.max(0, Math.min(1, stop.alpha / 100)).toFixed(3);
      grad.addColorStop(Math.max(0, Math.min(1, stop.pos / 100)), `rgba(${r},${g},${b},${a})`);
    }

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    return;
  }

  // Pixel-level blending path for texture-to-color and texture-to-texture gradients
  const prepared: PreparedStop[] = sorted.map((stop) => {
    const img =
      stop.mode === 'texture' && stop.textureDataUrl
        ? imageCache.get(stop.textureDataUrl)
        : undefined;
    return {
      t: Math.max(0, Math.min(1, stop.pos / 100)),
      alphaScale: Math.max(0, Math.min(1, stop.alpha / 100)),
      rgb: parseHexRgb(stop.color),
      pixels: img ? sampleImagePixels(img, width, height, stop.textureFit || 'tile') : null,
    };
  });

  const outImg = ctx.createImageData(width, height);
  const out = outImg.data;

  const { x0, y0, x1, y1 } = getLinearEndpoints(width, height, direction);
  const vx = x1 - x0;
  const vy = y1 - y0;
  const lenSq = vx * vx + vy * vy || 1;
  const cx = width / 2;
  const cy = height / 2;
  const rad = Math.max(0.5, Math.min(width, height) / 2);
  const lastIdx = prepared.length - 1;

  for (let y = 0; y < height; y++) {
    const py = y + 0.5;
    for (let x = 0; x < width; x++) {
      const px = x + 0.5;
      let t: number;
      if (type === 'linear') {
        t = ((px - x0) * vx + (py - y0) * vy) / lenSq;
      } else {
        t = Math.hypot(px - cx, py - cy) / rad;
      }
      if (t < 0) t = 0;
      else if (t > 1) t = 1;

      let s0 = prepared[0];
      let s1 = prepared[lastIdx];
      let u = 0;

      if (t <= prepared[0].t) {
        s0 = prepared[0];
        s1 = prepared[0];
        u = 0;
      } else if (t >= prepared[lastIdx].t) {
        s0 = prepared[lastIdx];
        s1 = prepared[lastIdx];
        u = 0;
      } else {
        for (let i = 0; i < lastIdx; i++) {
          if (t >= prepared[i].t && t <= prepared[i + 1].t) {
            s0 = prepared[i];
            s1 = prepared[i + 1];
            const span = s1.t - s0.t;
            u = span > 1e-6 ? (t - s0.t) / span : 0;
            break;
          }
        }
      }

      const pIdx = (y * width + x) * 4;

      let r0: number, g0: number, b0: number, a0: number;
      if (s0.pixels) {
        r0 = s0.pixels[pIdx];
        g0 = s0.pixels[pIdx + 1];
        b0 = s0.pixels[pIdx + 2];
        a0 = s0.pixels[pIdx + 3] * s0.alphaScale;
      } else {
        r0 = s0.rgb[0];
        g0 = s0.rgb[1];
        b0 = s0.rgb[2];
        a0 = 255 * s0.alphaScale;
      }

      let r1: number, g1: number, b1: number, a1: number;
      if (s1.pixels) {
        r1 = s1.pixels[pIdx];
        g1 = s1.pixels[pIdx + 1];
        b1 = s1.pixels[pIdx + 2];
        a1 = s1.pixels[pIdx + 3] * s1.alphaScale;
      } else {
        r1 = s1.rgb[0];
        g1 = s1.rgb[1];
        b1 = s1.rgb[2];
        a1 = 255 * s1.alphaScale;
      }

      out[pIdx] = Math.round(r0 + (r1 - r0) * u);
      out[pIdx + 1] = Math.round(g0 + (g1 - g0) * u);
      out[pIdx + 2] = Math.round(b0 + (b1 - b0) * u);
      out[pIdx + 3] = Math.round(a0 + (a1 - a0) * u);
    }
  }

  ctx.putImageData(outImg, 0, 0);
}
