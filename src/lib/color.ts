/**
 * RGB color tuple where each channel is an integer in the range 0–255.
 * @example [255, 128, 0]
 */
export type RGB = [number, number, number];

/**
 * HSL color tuple with normalized components:
 * - h: hue ∈ [0, 1]
 * - s: saturation ∈ [0, 1]
 * - l: lightness ∈ [0, 1]
 * @example [0.05, 0.8, 0.5]
 */
export type HSL = [number, number, number];

/**
 * Mutable RGB color object used by image/pixel pipelines.
 * Channels are integers in the range 0–255.
 */
export interface PixelColor {
  r: number;
  g: number;
  b: number;
}

/**
 * Convert an RGB color to HSL.
 *
 * Input RGB channels are expected in the 0–255 integer range. Output HSL
 * values are normalized to the range 0–1 (h, s, l).
 *
 * @param r Red channel (0–255)
 * @param g Green channel (0–255)
 * @param b Blue channel (0–255)
 * @returns HSL tuple [h, s, l] where each component ∈ [0, 1]
 * @example rgbToHsl(255, 128, 0) // -> [~0.06, 1, 0.5]
 */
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

/**
 * Convert an HSL color (normalized) to RGB (0–255 integers).
 *
 * @param h Hue ∈ [0, 1]
 * @param s Saturation ∈ [0, 1]
 * @param l Lightness ∈ [0, 1]
 * @returns RGB tuple [r, g, b] with integer channels 0–255
 * @example hslToRgb(0.06, 1, 0.5) // -> [255, 128, 0]
 */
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
