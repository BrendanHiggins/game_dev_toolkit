import { describe, it, expect } from 'vitest';
import {
  hexToRgb,
  rgbToHex,
  colorDistanceSq,
  extractPaletteFromImageData,
  swapPalette,
  exportToGpl,
  exportToHex,
  exportToJson,
} from '../../src/renderer/src/lib/palette';

describe('palette extraction and swapping algorithms', () => {
  it('converts hex to RGB and back accurately', () => {
    const [r, g, b] = hexToRgb('#3b82f6');
    expect(r).toBe(59);
    expect(g).toBe(130);
    expect(b).toBe(246);

    const hex = rgbToHex(r, g, b);
    expect(hex.toLowerCase()).toBe('#3b82f6');
  });

  it('computes colorDistanceSq with 0 for identical colors', () => {
    const d = colorDistanceSq(100, 150, 200, 100, 150, 200);
    expect(d).toBe(0);

    const dDiff = colorDistanceSq(0, 0, 0, 255, 255, 255);
    expect(dDiff).toBeGreaterThan(0);
  });

  it('extracts unique palette colors from ImageData', () => {
    const data = new ImageData(4, 4);
    // 8 red pixels, 8 blue pixels
    for (let i = 0; i < 16; i++) {
      const idx = i * 4;
      if (i < 8) {
        data.data[idx] = 255;
        data.data[idx + 1] = 0;
        data.data[idx + 2] = 0;
        data.data[idx + 3] = 255;
      } else {
        data.data[idx] = 0;
        data.data[idx + 1] = 0;
        data.data[idx + 2] = 255;
        data.data[idx + 3] = 255;
      }
    }

    const pal = extractPaletteFromImageData(data, 4, 10);
    expect(pal.length).toBe(2);
    expect(pal.some((c) => c.hex.toLowerCase() === '#ff0000')).toBe(true);
    expect(pal.some((c) => c.hex.toLowerCase() === '#0000ff')).toBe(true);
  });

  it('swaps palette colors in ImageData', () => {
    const data = new ImageData(2, 2);
    for (let i = 0; i < 16; i += 4) {
      data.data[i] = 255;
      data.data[i + 1] = 0;
      data.data[i + 2] = 0;
      data.data[i + 3] = 255;
    }

    const swapped = swapPalette(data, [{ fromHex: '#ff0000', toHex: '#00ff00' }], 20);
    expect(swapped.data[0]).toBe(0);
    expect(swapped.data[1]).toBe(255);
    expect(swapped.data[2]).toBe(0);
  });

  it('exports palette to GPL, HEX, and JSON', () => {
    const pal = ['#ff0000', '#00ff00', '#0000ff'];
    const gpl = exportToGpl(pal, 'Test');
    expect(gpl).toContain('GIMP Palette');
    expect(gpl).toContain('255   0   0');

    const hex = exportToHex(pal);
    expect(hex).toContain('ff0000');

    const json = exportToJson(pal);
    expect(JSON.parse(json)).toEqual(pal);
  });
});
