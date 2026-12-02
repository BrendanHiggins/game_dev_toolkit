import { describe, it, expect } from 'vitest';
import {
  crushVram,
  calculateVramFootprint,
  DEFAULT_VRAM_SETTINGS,
} from '../../src/renderer/src/lib/vramCrush';

function createCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#4f46e5';
  ctx.fillRect(0, 0, w, h);
  return c;
}

describe('VRAM Crush algorithms', () => {
  it('calculates VRAM footprints and bits per pixel accurately', () => {
    const f32 = calculateVramFootprint(256, 256, 'rgba32', false);
    expect(f32.bpp).toBe(32);
    expect(f32.totalBytes).toBe(256 * 256 * 4);

    const f16 = calculateVramFootprint(256, 256, 'rgb565', false);
    expect(f16.bpp).toBe(16);
    expect(f16.totalBytes).toBe(256 * 256 * 2);

    const f8 = calculateVramFootprint(256, 256, 'rgb332_8bit', false);
    expect(f8.bpp).toBe(8);
    expect(f8.totalBytes).toBe(256 * 256);

    const f4 = calculateVramFootprint(256, 256, 'indexed_4bit', false);
    expect(f4.bpp).toBe(4);
    expect(f4.totalBytes).toBe((256 * 256) / 2);
  });

  it('generates full mipmap pyramid chain', () => {
    const c = createCanvas(64, 64);
    const { mipCanvases, stats } = crushVram(c, {
      ...DEFAULT_VRAM_SETTINGS,
      powerOfTwo: true,
      potDimension: 64,
      generateMipmaps: true,
      format: 'rgb565',
    });

    // 64x64, 32x32, 16x16, 8x8, 4x4, 2x2, 1x1 = 7 levels
    expect(mipCanvases.length).toBe(7);
    expect(stats.mipLevels).toBe(7);
    expect(stats.savingsPercent).toBeGreaterThan(40);
  });
});
