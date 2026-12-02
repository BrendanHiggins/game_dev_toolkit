import { describe, it, expect } from 'vitest';
import {
  DEFAULT_PIXELIT_SETTINGS,
  QUAKE_II_PALETTE,
  RETRO_PALETTES,
  applyStructuralOutline,
  runPixelitPipeline,
} from '../../src/renderer/src/lib/pixelit';
import { PixelColor } from '../../src/renderer/src/lib/color';

function createCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function setPixel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  g: number,
  b: number,
  a = 255,
) {
  const img = new ImageData(new Uint8ClampedArray([r, g, b, a]), 1, 1);
  ctx.putImageData(img, x, y);
}

function paletteSet(colors: readonly PixelColor[]): Set<string> {
  return new Set(colors.map((c) => `${c.r},${c.g},${c.b}`));
}

describe('Pixel It pipeline algorithms', () => {
  it('supports numeric exportSize and native exportSize', () => {
    const c = createCanvas(20, 10);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#336699';
    ctx.fillRect(0, 0, 20, 10);

    const out64 = runPixelitPipeline(c, {
      ...DEFAULT_PIXELIT_SETTINGS,
      exportSize: 64,
    });
    expect(out64.width).toBe(64);
    expect(out64.height).toBe(64);

    const outNative = runPixelitPipeline(c, {
      ...DEFAULT_PIXELIT_SETTINGS,
      exportSize: 'native',
    });
    expect(outNative.width).toBe(20);
    expect(outNative.height).toBe(10);
  });

  it('preserves high-contrast tile details when edgeSensitivity is high', () => {
    // 4x4 image, 1 tile of pixelSize=4, mostly white except top-left (0,0) black dot
    const c = createCanvas(4, 4);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 4, 4);
    setPixel(ctx, 0, 0, 0, 0, 0);

    const noEdge = runPixelitPipeline(c, {
      ...DEFAULT_PIXELIT_SETTINGS,
      exportSize: 'native',
      pixelSize: 4,
      edgeSensitivity: 0,
      paletteMode: 'raw',
    });
    const centerSample = noEdge.getContext('2d')!.getImageData(2, 2, 1, 1).data;
    expect(centerSample[0]).toBe(255);

    const highEdge = runPixelitPipeline(c, {
      ...DEFAULT_PIXELIT_SETTINGS,
      exportSize: 'native',
      pixelSize: 4,
      edgeSensitivity: 100,
      paletteMode: 'raw',
    });
    const edgeSample = highEdge.getContext('2d')!.getImageData(2, 2, 1, 1).data;
    expect(edgeSample[0]).toBe(0);
  });

  it('quantizes adaptively with median-cut up to the requested palette size', () => {
    const c = createCanvas(8, 8);
    const ctx = c.getContext('2d')!;
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        setPixel(ctx, x, y, x * 32, y * 32, ((x + y) * 16) % 255);
      }
    }

    const out = runPixelitPipeline(c, {
      ...DEFAULT_PIXELIT_SETTINGS,
      exportSize: 'native',
      pixelSize: 1,
      paletteMode: 'adaptive-4',
      ditherMethod: 'none',
    });
    const data = out.getContext('2d')!.getImageData(0, 0, 8, 8).data;
    const unique = new Set<string>();
    for (let i = 0; i < data.length; i += 4) {
      unique.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
    }
    expect(unique.size).toBeGreaterThan(1);
    expect(unique.size).toBeLessThanOrEqual(4);
  });

  it('maps pixels exactly to Game Boy preset and 256-color Legacy Quake II LUT', () => {
    expect(QUAKE_II_PALETTE.length).toBe(256);

    const c = createCanvas(8, 4);
    const ctx = c.getContext('2d')!;
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 8; x++) {
        setPixel(ctx, x, y, x * 35, 100 + y * 40, 200 - x * 20);
      }
    }

    const gbOut = runPixelitPipeline(c, {
      ...DEFAULT_PIXELIT_SETTINGS,
      exportSize: 'native',
      pixelSize: 1,
      paletteMode: 'gameboy',
      legacyQuakeIILut: false,
    });
    const gbSet = paletteSet(RETRO_PALETTES.gameboy);
    const gbData = gbOut.getContext('2d')!.getImageData(0, 0, 8, 4).data;
    for (let i = 0; i < gbData.length; i += 4) {
      expect(gbSet.has(`${gbData[i]},${gbData[i + 1]},${gbData[i + 2]}`)).toBe(true);
    }

    const q2Out = runPixelitPipeline(c, {
      ...DEFAULT_PIXELIT_SETTINGS,
      exportSize: 'native',
      pixelSize: 1,
      paletteMode: 'gameboy', // should be overridden when legacyQuakeIILut is true
      legacyQuakeIILut: true,
    });
    const q2Set = paletteSet(QUAKE_II_PALETTE);
    const q2Data = q2Out.getContext('2d')!.getImageData(0, 0, 8, 4).data;
    for (let i = 0; i < q2Data.length; i += 4) {
      expect(q2Set.has(`${q2Data[i]},${q2Data[i + 1]},${q2Data[i + 2]}`)).toBe(true);
    }
  });

  it('applies floyd, atkinson, bayer2, and bayer4 dithering against retro palettes', () => {
    const c = createCanvas(16, 4);
    const ctx = c.getContext('2d')!;
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 16; x++) {
        const v = Math.round((x / 15) * 255);
        setPixel(ctx, x, y, v, v, v);
      }
    }

    const noneData = runPixelitPipeline(c, {
      ...DEFAULT_PIXELIT_SETTINGS,
      exportSize: 'native',
      pixelSize: 1,
      paletteMode: 'cga',
      ditherMethod: 'none',
    })
      .getContext('2d')!
      .getImageData(0, 0, 16, 4).data;

    const cgaSet = paletteSet(RETRO_PALETTES.cga);
    for (const method of ['floyd', 'atkinson', 'bayer2', 'bayer4'] as const) {
      const out = runPixelitPipeline(c, {
        ...DEFAULT_PIXELIT_SETTINGS,
        exportSize: 'native',
        pixelSize: 1,
        paletteMode: 'cga',
        ditherMethod: method,
        ditherStrength: 100,
      });
      const data = out.getContext('2d')!.getImageData(0, 0, 16, 4).data;
      let diffs = 0;
      for (let i = 0; i < data.length; i += 4) {
        expect(cgaSet.has(`${data[i]},${data[i + 1]},${data[i + 2]}`)).toBe(true);
        if (data[i] !== noneData[i] || data[i + 1] !== noneData[i + 1] || data[i + 2] !== noneData[i + 2]) {
          diffs++;
        }
      }
      expect(diffs).toBeGreaterThan(0);
    }
  });

  it('applies structural outline on dark sides of high-contrast boundaries only', () => {
    const uniform: PixelColor[][] = [
      [{ r: 120, g: 120, b: 120 }, { r: 120, g: 120, b: 120 }],
      [{ r: 120, g: 120, b: 120 }, { r: 120, g: 120, b: 120 }],
    ];
    const uniformOut = applyStructuralOutline(uniform, 0);
    expect(uniformOut[0][0].r).toBe(120);

    // 4x1 row: dark-mid gray on left adjacent to white on right
    const c = createCanvas(4, 1);
    const ctx = c.getContext('2d')!;
    setPixel(ctx, 0, 0, 100, 100, 100);
    setPixel(ctx, 1, 0, 100, 100, 100);
    setPixel(ctx, 2, 0, 255, 255, 255);
    setPixel(ctx, 3, 0, 255, 255, 255);

    const out = runPixelitPipeline(c, {
      ...DEFAULT_PIXELIT_SETTINGS,
      exportSize: 'native',
      pixelSize: 1,
      paletteMode: 'raw',
      structuralOutline: true,
    });
    const oCtx = out.getContext('2d')!;
    // x=0 has no brighter neighbor -> remains 100
    expect(oCtx.getImageData(0, 0, 1, 1).data[0]).toBe(100);
    // x=1 borders white (x=2) -> darkened outline (~22)
    expect(oCtx.getImageData(1, 0, 1, 1).data[0]).toBeLessThan(35);
    // x=2 borders darker tile, not brighter -> remains 255
    expect(oCtx.getImageData(2, 0, 1, 1).data[0]).toBe(255);
  });
});
