import { describe, it, expect } from 'vitest';
import {
  generateGrungeCanvas,
  DEFAULT_GRUNGE_PARAMS,
} from '../../src/renderer/src/lib/grunge';

function createCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

describe('Grunge Engine algorithms', () => {
  it('generates roughness map on canvas without crashing', () => {
    const c = createCanvas(64, 64);
    generateGrungeCanvas(c, {
      ...DEFAULT_GRUNGE_PARAMS,
      scratchesDensity: 30,
      dustDensity: 30,
      stainsCount: 5,
    });

    const ctx = c.getContext('2d')!;
    const data = ctx.getImageData(0, 0, 64, 64).data;

    expect(data.length).toBe(64 * 64 * 4);
    // Alpha must be 255
    expect(data[3]).toBe(255);
  });

  it('inverts map values when invertMap is enabled', () => {
    const c1 = createCanvas(32, 32);
    generateGrungeCanvas(c1, { ...DEFAULT_GRUNGE_PARAMS, invertMap: false, seed: 123 });
    const d1 = c1.getContext('2d')!.getImageData(16, 16, 1, 1).data;

    const c2 = createCanvas(32, 32);
    generateGrungeCanvas(c2, { ...DEFAULT_GRUNGE_PARAMS, invertMap: true, seed: 123 });
    const d2 = c2.getContext('2d')!.getImageData(16, 16, 1, 1).data;

    expect(d1[0] + d2[0]).toBeCloseTo(255, -1);
  });
});
