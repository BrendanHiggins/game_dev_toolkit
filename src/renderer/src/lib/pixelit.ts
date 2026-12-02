import { PixelColor, applyBCS, hexToRgb } from './color';

export type PixelitDitherMethod = 'none' | 'floyd' | 'atkinson' | 'bayer2' | 'bayer4';

export type PixelitPaletteMode =
  | 'raw'
  | 'adaptive-2'
  | 'adaptive-4'
  | 'adaptive-8'
  | 'adaptive-16'
  | 'adaptive-32'
  | 'adaptive-64'
  | 'gameboy'
  | 'pico8'
  | 'nes'
  | 'endesga32'
  | 'cga';

export interface PixelitSettings {
  pixelSize: number;
  edgeSensitivity: number;
  brightness: number;
  contrast: number;
  saturation: number;
  exportSize: number | 'native';
  paletteMode: PixelitPaletteMode;
  legacyQuakeIILut: boolean;
  ditherMethod: PixelitDitherMethod;
  ditherStrength: number;
  structuralOutline: boolean;
}

export const DEFAULT_PIXELIT_SETTINGS: PixelitSettings = {
  pixelSize: 4,
  edgeSensitivity: 0,
  brightness: 0,
  contrast: 100,
  saturation: 100,
  exportSize: 256,
  paletteMode: 'adaptive-16',
  legacyQuakeIILut: false,
  ditherMethod: 'none',
  ditherStrength: 50,
  structuralOutline: false,
};

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function toColors(hexList: readonly string[]): PixelColor[] {
  return hexList.map((hex) => {
    const [r, g, b] = hexToRgb(hex);
    return { r, g, b };
  });
}

export const RETRO_PALETTES: Record<
  'gameboy' | 'pico8' | 'nes' | 'endesga32' | 'cga',
  PixelColor[]
> = {
  gameboy: toColors(['#0f380f', '#306230', '#8bac0f', '#9bbc0f']),
  pico8: toColors([
    '#000000', '#1d2b53', '#7e2553', '#008751',
    '#ab5236', '#5f574f', '#c2c3c7', '#fff1e8',
    '#ff004d', '#ffa300', '#ffec27', '#00e436',
    '#29adff', '#83769c', '#ff77a8', '#ffccaa',
  ]),
  nes: toColors([
    '#000000', '#fcfcfc', '#7c7c7c', '#bcbcbc',
    '#0000fc', '#0078f8', '#3cbcfc', '#a4e4fc',
    '#008888', '#00a844', '#58d854', '#b8f818',
    '#e45c10', '#fc7460', '#f83800', '#e40058',
  ]),
  endesga32: toColors([
    '#be4a2f', '#d77643', '#ead4aa', '#e4a672',
    '#b86f50', '#733e39', '#3e2731', '#a22633',
    '#e43b44', '#f77622', '#feae34', '#fee761',
    '#63c74d', '#3e8948', '#265c42', '#193c3e',
    '#124e89', '#0099db', '#2ce8f5', '#ffffff',
    '#c0cbdc', '#8b9bb4', '#5a6988', '#3a4466',
    '#262b44', '#181425', '#ff0044', '#68386c',
    '#b55088', '#f6757a', '#e8b796', '#c28569',
  ]),
  cga: toColors(['#000000', '#55ffff', '#ff55ff', '#ffffff']),
};

/**
 * 256-entry palette modeled on Quake II's classic 16-ramp earthy/industrial/emissive colormap.
 */
export const QUAKE_II_PALETTE: PixelColor[] = (() => {
  const ramps: ReadonlyArray<readonly [number, number, number]> = [
    [235, 235, 235], // Neutral gray
    [210, 175, 138], // Warm stone / sandstone
    [168, 174, 118], // Olive / khaki
    [214, 132, 84],  // Rust / copper
    [136, 162, 198], // Slate blue
    [165, 176, 186], // Dark industrial steel
    [124, 158, 108], // Mossy green
    [198, 72, 64],   // Crimson / blood
    [224, 176, 86],  // Ochre / gold
    [172, 196, 82],  // Bile yellow-green
    [94, 166, 162],  // Industrial teal
    [156, 118, 148], // Deep plum
    [228, 196, 156], // Warm tan
    [152, 112, 84],  // Charred umber
    [154, 198, 224], // Cool sky
  ];

  const out: PixelColor[] = [];
  for (const [br, bg, bb] of ramps) {
    for (let s = 0; s < 16; s++) {
      const k = s === 0 ? 0.04 : (s + 0.5) / 16;
      out.push({
        r: clamp255(br * k),
        g: clamp255(bg * k),
        b: clamp255(bb * k),
      });
    }
  }

  // 16 fullbright lava / plasma / cyan emissive highlights
  const emissives: PixelColor[] = [
    { r: 255, g: 244, b: 196 },
    { r: 255, g: 214, b: 92 },
    { r: 255, g: 164, b: 36 },
    { r: 255, g: 102, b: 20 },
    { r: 224, g: 48, b: 12 },
    { r: 168, g: 24, b: 8 },
    { r: 216, g: 255, b: 255 },
    { r: 120, g: 232, b: 255 },
    { r: 44, g: 176, b: 248 },
    { r: 24, g: 112, b: 216 },
    { r: 168, g: 255, b: 128 },
    { r: 72, g: 224, b: 72 },
    { r: 255, g: 128, b: 224 },
    { r: 208, g: 64, b: 196 },
    { r: 255, g: 255, b: 160 },
    { r: 255, g: 255, b: 255 },
  ];
  out.push(...emissives);
  return out;
})();

const BAYER_2X2 = [
  [0, 2],
  [3, 1],
];

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function perceptualDistanceSq(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number,
): number {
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

export function findNearestPaletteColor(
  r: number,
  g: number,
  b: number,
  palette: readonly PixelColor[],
): PixelColor {
  if (palette.length === 0) return { r: clamp255(r), g: clamp255(g), b: clamp255(b) };
  let best = palette[0];
  let bestDist = Infinity;
  for (let i = 0; i < palette.length; i++) {
    const p = palette[i];
    const dist = perceptualDistanceSq(r, g, b, p.r, p.g, p.b);
    if (dist < bestDist) {
      bestDist = dist;
      best = p;
      if (dist === 0) break;
    }
  }
  return { r: best.r, g: best.g, b: best.b };
}

export function extractMedianCutPalette(
  tiles: readonly PixelColor[][],
  maxColors: number,
): PixelColor[] {
  const flat: PixelColor[] = [];
  for (let y = 0; y < tiles.length; y++) {
    for (let x = 0; x < tiles[y].length; x++) {
      const c = tiles[y][x];
      flat.push({ r: clamp255(c.r), g: clamp255(c.g), b: clamp255(c.b) });
    }
  }
  if (flat.length === 0) return [];
  const targetCount = Math.max(1, maxColors);
  const buckets: PixelColor[][] = [flat];

  while (buckets.length < targetCount) {
    let bestBucketIdx = -1;
    let bestRange = 0;
    let bestChannel: 'r' | 'g' | 'b' = 'r';

    for (let i = 0; i < buckets.length; i++) {
      const b = buckets[i];
      if (b.length <= 1) continue;
      let minR = 255, maxR = 0;
      let minG = 255, maxG = 0;
      let minB = 255, maxB = 0;
      for (let j = 0; j < b.length; j++) {
        const p = b[j];
        if (p.r < minR) minR = p.r;
        if (p.r > maxR) maxR = p.r;
        if (p.g < minG) minG = p.g;
        if (p.g > maxG) maxG = p.g;
        if (p.b < minB) minB = p.b;
        if (p.b > maxB) maxB = p.b;
      }
      const rR = maxR - minR;
      const rG = maxG - minG;
      const rB = maxB - minB;
      const maxCh = Math.max(rR, rG, rB);
      if (maxCh > bestRange) {
        bestRange = maxCh;
        bestBucketIdx = i;
        bestChannel = rG >= rR && rG >= rB ? 'g' : rR >= rB ? 'r' : 'b';
      }
    }

    if (bestBucketIdx === -1 || bestRange <= 0) break;

    const target = buckets.splice(bestBucketIdx, 1)[0];
    target.sort((a, b) => a[bestChannel] - b[bestChannel]);
    const mid = Math.floor(target.length / 2);
    buckets.push(target.slice(0, mid), target.slice(mid));
  }

  return buckets.map((bucket) => {
    let sr = 0;
    let sg = 0;
    let sb = 0;
    for (let i = 0; i < bucket.length; i++) {
      sr += bucket[i].r;
      sg += bucket[i].g;
      sb += bucket[i].b;
    }
    const n = bucket.length;
    return {
      r: clamp255(sr / n),
      g: clamp255(sg / n),
      b: clamp255(sb / n),
    };
  });
}

export function samplePixelitTiles(
  imgData: ImageData,
  cols: number,
  rows: number,
  tileW: number,
  tileH: number,
  settings: PixelitSettings,
): PixelColor[][] {
  const w = imgData.width;
  const h = imgData.height;
  const br = settings.brightness;
  const co = settings.contrast / 100;
  const sa = settings.saturation / 100;
  const edgeT = Math.max(0, Math.min(1, settings.edgeSensitivity / 100));

  const tiles: PixelColor[][] = new Array(rows);
  for (let y = 0; y < rows; y++) {
    tiles[y] = new Array(cols);
    for (let x = 0; x < cols; x++) {
      const sampleX = Math.max(0, Math.min(w - 1, Math.floor(x * tileW + tileW / 2)));
      const sampleY = Math.max(0, Math.min(h - 1, Math.floor(y * tileH + tileH / 2)));
      const cIdx = (sampleY * w + sampleX) * 4;
      let rawR = imgData.data[cIdx];
      let rawG = imgData.data[cIdx + 1];
      let rawB = imgData.data[cIdx + 2];

      if (edgeT > 0) {
        const x0 = Math.max(0, Math.floor(x * tileW));
        const x1 = Math.max(x0 + 1, Math.min(w, Math.ceil((x + 1) * tileW)));
        const y0 = Math.max(0, Math.floor(y * tileH));
        const y1 = Math.max(y0 + 1, Math.min(h, Math.ceil((y + 1) * tileH)));

        let sumR = 0;
        let sumG = 0;
        let sumB = 0;
        let count = 0;
        for (let py = y0; py < y1; py++) {
          for (let px = x0; px < x1; px++) {
            const idx = (py * w + px) * 4;
            sumR += imgData.data[idx];
            sumG += imgData.data[idx + 1];
            sumB += imgData.data[idx + 2];
            count++;
          }
        }

        if (count > 1) {
          const meanR = sumR / count;
          const meanG = sumG / count;
          const meanB = sumB / count;
          let featR = rawR;
          let featG = rawG;
          let featB = rawB;
          let maxDev = -1;

          for (let py = y0; py < y1; py++) {
            for (let px = x0; px < x1; px++) {
              const idx = (py * w + px) * 4;
              const pr = imgData.data[idx];
              const pg = imgData.data[idx + 1];
              const pb = imgData.data[idx + 2];
              const dr = pr - meanR;
              const dg = pg - meanG;
              const db = pb - meanB;
              const dev = dr * dr + dg * dg + db * db;
              if (dev > maxDev) {
                maxDev = dev;
                featR = pr;
                featG = pg;
                featB = pb;
              }
            }
          }

          rawR = Math.round(rawR * (1 - edgeT) + featR * edgeT);
          rawG = Math.round(rawG * (1 - edgeT) + featG * edgeT);
          rawB = Math.round(rawB * (1 - edgeT) + featB * edgeT);
        }
      }

      const [r, g, b] = applyBCS(rawR, rawG, rawB, br, co, sa);
      tiles[y][x] = { r, g, b };
    }
  }
  return tiles;
}

function resolvePalette(
  tiles: readonly PixelColor[][],
  settings: PixelitSettings,
): PixelColor[] | null {
  if (settings.legacyQuakeIILut) {
    return QUAKE_II_PALETTE;
  }
  if (settings.paletteMode === 'raw') {
    return null;
  }
  if (settings.paletteMode.startsWith('adaptive-')) {
    const count = parseInt(settings.paletteMode.slice('adaptive-'.length), 10) || 16;
    return extractMedianCutPalette(tiles, count);
  }
  return RETRO_PALETTES[settings.paletteMode] ?? null;
}

function addError(
  grid: PixelColor[][],
  x: number,
  y: number,
  errR: number,
  errG: number,
  errB: number,
  weight: number,
) {
  if (y < 0 || y >= grid.length || x < 0 || x >= grid[0].length) return;
  const p = grid[y][x];
  p.r = clamp255(p.r + errR * weight);
  p.g = clamp255(p.g + errG * weight);
  p.b = clamp255(p.b + errB * weight);
}

export function quantizePixelitTiles(
  srcTiles: readonly PixelColor[][],
  settings: PixelitSettings,
): PixelColor[][] {
  const rows = srcTiles.length;
  const cols = rows > 0 ? srcTiles[0].length : 0;
  const tiles: PixelColor[][] = srcTiles.map((row) =>
    row.map((c) => ({ r: c.r, g: c.g, b: c.b })),
  );

  const palette = resolvePalette(tiles, settings);
  if (!palette) return tiles;

  const strength = Math.max(0, Math.min(1, settings.ditherStrength / 100));
  const method = settings.ditherMethod;

  if (method === 'bayer2' || method === 'bayer4') {
    const matrix = method === 'bayer2' ? BAYER_2X2 : BAYER_4X4;
    const size = matrix.length;
    const denom = size * size;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const c = tiles[y][x];
        const norm = matrix[y % size][x % size] / denom - 0.5;
        const offset = norm * 64 * strength;
        tiles[y][x] = findNearestPaletteColor(
          clamp255(c.r + offset),
          clamp255(c.g + offset),
          clamp255(c.b + offset),
          palette,
        );
      }
    }
    return tiles;
  }

  if (method === 'floyd' || method === 'atkinson') {
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const old = tiles[y][x];
        const next = findNearestPaletteColor(old.r, old.g, old.b, palette);
        const errR = (old.r - next.r) * strength;
        const errG = (old.g - next.g) * strength;
        const errB = (old.b - next.b) * strength;
        tiles[y][x] = next;

        if (method === 'floyd') {
          addError(tiles, x + 1, y, errR, errG, errB, 7 / 16);
          addError(tiles, x - 1, y + 1, errR, errG, errB, 3 / 16);
          addError(tiles, x, y + 1, errR, errG, errB, 5 / 16);
          addError(tiles, x + 1, y + 1, errR, errG, errB, 1 / 16);
        } else {
          addError(tiles, x + 1, y, errR, errG, errB, 1 / 8);
          addError(tiles, x + 2, y, errR, errG, errB, 1 / 8);
          addError(tiles, x - 1, y + 1, errR, errG, errB, 1 / 8);
          addError(tiles, x, y + 1, errR, errG, errB, 1 / 8);
          addError(tiles, x + 1, y + 1, errR, errG, errB, 1 / 8);
          addError(tiles, x, y + 2, errR, errG, errB, 1 / 8);
        }
      }
    }
    return tiles;
  }

  // 'none'
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const c = tiles[y][x];
      tiles[y][x] = findNearestPaletteColor(c.r, c.g, c.b, palette);
    }
  }
  return tiles;
}

export function applyStructuralOutline(
  srcTiles: readonly PixelColor[][],
  edgeSensitivity: number,
): PixelColor[][] {
  const rows = srcTiles.length;
  const cols = rows > 0 ? srcTiles[0].length : 0;
  const lumaGrid: number[][] = Array.from({ length: rows }, (_, y) =>
    Array.from({ length: cols }, (__, x) => {
      const c = srcTiles[y][x];
      return 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
    }),
  );

  const threshold = Math.max(18, 48 - edgeSensitivity * 0.25);
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  return srcTiles.map((row, y) =>
    row.map((c, x) => {
      const myLuma = lumaGrid[y][x];
      let isOutline = false;
      for (let d = 0; d < dirs.length; d++) {
        const nx = x + dirs[d][0];
        const ny = y + dirs[d][1];
        if (nx >= 0 && nx < cols && ny >= 0 && ny < rows) {
          if (lumaGrid[ny][nx] - myLuma >= threshold) {
            isOutline = true;
            break;
          }
        }
      }
      if (!isOutline) return { r: c.r, g: c.g, b: c.b };
      return {
        r: Math.round(c.r * 0.22),
        g: Math.round(c.g * 0.22),
        b: Math.round(c.b * 0.22),
      };
    }),
  );
}

export function runPixelitPipeline(
  sourceCanvas: HTMLCanvasElement,
  settings: PixelitSettings,
): HTMLCanvasElement {
  const workW =
    settings.exportSize === 'native'
      ? sourceCanvas.width
      : Math.max(1, settings.exportSize);
  const workH =
    settings.exportSize === 'native'
      ? sourceCanvas.height
      : Math.max(1, settings.exportSize);

  const off = document.createElement('canvas');
  off.width = workW;
  off.height = workH;
  const octx = off.getContext('2d', { willReadFrequently: true })!;
  octx.imageSmoothingEnabled = false;

  const scale = Math.max(workW / sourceCanvas.width, workH / sourceCanvas.height);
  const sw = Math.max(1, Math.round(workW / scale));
  const sh = Math.max(1, Math.round(workH / scale));
  const sx = Math.floor((sourceCanvas.width - sw) / 2);
  const sy = Math.floor((sourceCanvas.height - sh) / 2);

  octx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, workW, workH);

  const imgData = octx.getImageData(0, 0, workW, workH);
  const cols = Math.max(1, Math.round(workW / Math.max(1, settings.pixelSize)));
  const rows = Math.max(1, Math.round(workH / Math.max(1, settings.pixelSize)));
  const tileW = workW / cols;
  const tileH = workH / rows;

  let tiles = samplePixelitTiles(imgData, cols, rows, tileW, tileH, settings);
  tiles = quantizePixelitTiles(tiles, settings);
  if (settings.structuralOutline) {
    tiles = applyStructuralOutline(tiles, settings.edgeSensitivity);
  }

  const outCanvas = document.createElement('canvas');
  outCanvas.width = workW;
  outCanvas.height = workH;
  const ctx = outCanvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = false;

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const c = tiles[y][x];
      ctx.fillStyle = `rgb(${Math.round(c.r)},${Math.round(c.g)},${Math.round(c.b)})`;
      ctx.fillRect(
        Math.floor(x * tileW),
        Math.floor(y * tileH),
        Math.ceil(tileW),
        Math.ceil(tileH),
      );
    }
  }

  return outCanvas;
}
