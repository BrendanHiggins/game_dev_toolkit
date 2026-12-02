import { describe, it, expect } from 'vitest';
import { seededNoise2D, getNoiseValue, Layer } from '../../src/renderer/src/lib/noise';

describe('noise generator helpers', () => {
  it('seededNoise2D produces deterministic output within [-1, 1]', () => {
    const v1 = seededNoise2D(10.5, 20.3, 123);
    const v2 = seededNoise2D(10.5, 20.3, 123);
    expect(v1).toBe(v2);
    expect(v1).toBeGreaterThanOrEqual(-1);
    expect(v1).toBeLessThanOrEqual(1);
  });

  it('getNoiseValue computes values for simplex layer', () => {
    const layer: Layer = {
      id: 1,
      name: 'test',
      type: 'simplex',
      blend: 'source-over',
      scale: 50,
      thresh: 0,
      detail: 1,
      color: '#ffffff',
      alpha: 100,
      active: true,
    };

    const val = getNoiseValue(10, 10, layer, 256, 256, 42);
    expect(typeof val).toBe('number');
    expect(val).toBeGreaterThanOrEqual(-1);
    expect(val).toBeLessThanOrEqual(1);
  });
});
