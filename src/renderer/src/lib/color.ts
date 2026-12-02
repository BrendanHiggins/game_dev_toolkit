/**
 * RGB color tuple where each channel is an integer in the range 0–255.
 */
export type RGB = [number, number, number];

/**
 * HSL color tuple with normalized components:
 * - h: hue in [0, 1]
 * - s: saturation in [0, 1]
 * - l: lightness in [0, 1]
 */
export type HSL = [number, number, number];

export interface PixelColor {
  r: number;
  g: number;
  b: number;
}

export const rgbToHsl = (r: number, g: number, b: number): HSL => {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b);
  let h = 0,
    s = 0,
    l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h, s, l];
};

export const hslToRgb = (h: number, s: number, l: number): RGB => {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  ];
};

export const applyBCS = (
  r: number,
  g: number,
  b: number,
  br: number,
  co: number,
  sa: number,
): RGB => {
  const hsl = rgbToHsl(r, g, b);
  hsl[1] *= sa;
  hsl[2] = (hsl[2] - 0.5) * co + 0.5 + br / 255;
  hsl[2] = Math.max(0, Math.min(1, hsl[2]));
  hsl[1] = Math.max(0, Math.min(1, hsl[1]));
  return hslToRgb(hsl[0], hsl[1], hsl[2]);
};

export function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  return [
    parseInt(clean.slice(0, 2), 16) || 0,
    parseInt(clean.slice(2, 4), 16) || 0,
    parseInt(clean.slice(4, 6), 16) || 0,
  ];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}
