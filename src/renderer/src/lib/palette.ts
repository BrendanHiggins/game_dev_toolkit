/**
 * Palette extraction, color distance, and palette swapping algorithms for Palette Swapper.
 */

export interface PaletteColor {
  hex: string;
  r: number;
  g: number;
  b: number;
  count: number;
}

export interface PalettePreset {
  name: string;
  colors: string[];
}

export const PALETTE_PRESETS: PalettePreset[] = [
  {
    name: 'Game Boy DMG-01',
    colors: ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'],
  },
  {
    name: 'Game Boy Pocket',
    colors: ['#282b28', '#5b615b', '#939c93', '#c7d1c7'],
  },
  {
    name: 'PICO-8 (16 Color)',
    colors: [
      '#000000', '#1d2b53', '#7e2553', '#008751',
      '#ab5236', '#5f574f', '#c2c3c7', '#fff1e8',
      '#ff004d', '#ffa300', '#ffec27', '#00e436',
      '#29adff', '#83769c', '#ff77a8', '#ffccaa',
    ],
  },
  {
    name: 'NES Retro',
    colors: [
      '#000000', '#fcfcfc', '#7c7c7c', '#bcbcbc',
      '#0000fc', '#0078f8', '#3cbcfc', '#a4e4fc',
      '#008888', '#00a844', '#58d854', '#b8f818',
      '#e45c10', '#fc7460', '#f83800', '#e40058',
    ],
  },
  {
    name: 'Team Red Variant',
    colors: ['#2b0505', '#5a0a0a', '#991b1b', '#dc2626', '#ef4444', '#f87171', '#fecaca'],
  },
  {
    name: 'Team Blue Variant',
    colors: ['#031024', '#0c2340', '#1e40af', '#2563eb', '#3b82f6', '#60a5fa', '#bfdbfe'],
  },
  {
    name: 'Acid / Toxic Slime',
    colors: ['#07240a', '#14532d', '#16a34a', '#22c55e', '#4ade80', '#a3e635', '#d9f99d'],
  },
  {
    name: 'Golden Champion',
    colors: ['#2a1805', '#573307', '#a16207', '#ca8a04', '#eab308', '#facc15', '#fef08a'],
  },
  {
    name: 'Shadow / Inverted',
    colors: ['#030712', '#111827', '#1f2937', '#374151', '#6b7280', '#9ca3af', '#f3f4f6'],
  },
];

/**
 * Converts Hex string #rrggbb to RGB tuple.
 */
export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) || 0;
    const g = parseInt(clean[1] + clean[1], 16) || 0;
    const b = parseInt(clean[2] + clean[2], 16) || 0;
    return [r, g, b];
  }
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return [r, g, b];
}

/**
 * Converts RGB tuple to Hex string #rrggbb.
 */
export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const toHex = (v: number) => clamp(v).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Perceptual weighted color distance squared.
 */
export function colorDistanceSq(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  const rmean = (r1 + r2) / 2;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return (
    (((512 + rmean) * dr * dr) >> 8) +
    4 * dg * dg +
    (((767 - rmean) * db * db) >> 8)
  );
}

/**
 * Extracts the most prominent unique colors from an image.
 * Uses frequency histogram and distance clustering.
 */
export function extractPaletteFromImageData(
  data: ImageData,
  maxColors = 16,
  tolerance = 15,
): PaletteColor[] {
  const pixels = data.data;
  const len = pixels.length;
  const colorMap = new Map<string, { r: number; g: number; b: number; count: number }>();

  // Sample pixels (downsample if massive)
  const step = Math.max(1, Math.floor(len / 4 / 50000));
  for (let i = 0; i < len; i += step * 4) {
    const a = pixels[i + 3];
    if (a < 64) continue; // Ignore mostly transparent pixels

    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const key = `${r},${g},${b}`;

    const existing = colorMap.get(key);
    if (existing) {
      existing.count++;
    } else {
      colorMap.set(key, { r, g, b, count: 1 });
    }
  }

  // Sort by count descending
  const sorted = Array.from(colorMap.values()).sort((a, b) => b.count - a.count);

  // Cluster nearby colors within tolerance
  const clustered: PaletteColor[] = [];
  const tolSq = tolerance * tolerance * 3;

  for (const item of sorted) {
    if (clustered.length >= maxColors) break;

    let isClose = false;
    for (const c of clustered) {
      const dist = colorDistanceSq(item.r, item.g, item.b, c.r, c.g, c.b);
      if (dist < tolSq) {
        c.count += item.count;
        isClose = true;
        break;
      }
    }

    if (!isClose) {
      clustered.push({
        hex: rgbToHex(item.r, item.g, item.b),
        r: item.r,
        g: item.g,
        b: item.b,
        count: item.count,
      });
    }
  }

  // Sort final palette by luminance
  clustered.sort((a, b) => {
    const lumaA = 0.299 * a.r + 0.587 * a.g + 0.114 * a.b;
    const lumaB = 0.299 * b.r + 0.587 * b.g + 0.114 * b.b;
    return lumaA - lumaB;
  });

  return clustered;
}

export interface ColorSwapMapping {
  fromHex: string;
  toHex: string;
}

/**
 * Swaps colors in an ImageData given a mapping of fromHex -> toHex.
 */
export function swapPalette(
  srcData: ImageData,
  mappings: ColorSwapMapping[],
  tolerance = 30,
): ImageData {
  const w = srcData.width;
  const h = srcData.height;
  const out = new ImageData(new Uint8ClampedArray(srcData.data), w, h);
  const data = out.data;

  // Pre-parse mappings
  const parsed = mappings.map((m) => {
    const [fr, fg, fb] = hexToRgb(m.fromHex);
    const [tr, tg, tb] = hexToRgb(m.toHex);
    return { fr, fg, fb, tr, tg, tb };
  });

  const tolSq = tolerance * tolerance * 3;
  const total = data.length;

  for (let i = 0; i < total; i += 4) {
    const a = data[i + 3];
    if (a < 10) continue; // Keep transparent

    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    let bestDist = Infinity;
    let bestMatchIndex = -1;

    for (let m = 0; m < parsed.length; m++) {
      const p = parsed[m];
      const dist = colorDistanceSq(r, g, b, p.fr, p.fg, p.fb);
      if (dist < bestDist) {
        bestDist = dist;
        bestMatchIndex = m;
      }
    }

    if (bestMatchIndex !== -1 && bestDist <= tolSq) {
      const match = parsed[bestMatchIndex];
      data[i] = match.tr;
      data[i + 1] = match.tg;
      data[i + 2] = match.tb;
    }
  }

  return out;
}

/**
 * Exports palette to GIMP / Aseprite .gpl format.
 */
export function exportToGpl(palette: string[], name = 'GameDevGrabBag_Palette'): string {
  const lines: string[] = [];
  lines.push('GIMP Palette');
  lines.push(`Name: ${name}`);
  lines.push(`Columns: 8`);
  lines.push('#');

  for (let i = 0; i < palette.length; i++) {
    const [r, g, b] = hexToRgb(palette[i]);
    const rPad = r.toString().padStart(3, ' ');
    const gPad = g.toString().padStart(3, ' ');
    const bPad = b.toString().padStart(3, ' ');
    lines.push(`${rPad} ${gPad} ${bPad}\tColor ${i + 1}`);
  }

  return lines.join('\n');
}

/**
 * Exports palette to .hex format (1 hex string per line).
 */
export function exportToHex(palette: string[]): string {
  return palette.map((c) => c.replace('#', '').toLowerCase()).join('\n');
}

/**
 * Exports palette to JSON array.
 */
export function exportToJson(palette: string[]): string {
  return JSON.stringify(palette, null, 2);
}
