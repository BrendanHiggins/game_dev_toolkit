import { describe, it, expect } from 'vitest';
import { rgbToHsl, hslToRgb, applyBCS, hexToRgb, rgbToHex } from '../../src/renderer/src/lib/color';

describe('color helpers', () => {
  it('converts RGB to HSL and back to RGB', () => {
    const [r, g, b] = [255, 128, 0];
    const [h, s, l] = rgbToHsl(r, g, b);
    expect(h).toBeGreaterThan(0);
    expect(s).toBeCloseTo(1.0, 1);
    expect(l).toBeCloseTo(0.5, 1);

    const [outR, outG, outB] = hslToRgb(h, s, l);
    expect(outR).toBe(255);
    expect(outG).toBeCloseTo(128, -1);
    expect(outB).toBe(0);
  });

  it('converts hex to RGB and RGB to hex', () => {
    const hex = '#007acc';
    const [r, g, b] = hexToRgb(hex);
    expect(r).toBe(0);
    expect(g).toBe(122);
    expect(b).toBe(204);

    const outHex = rgbToHex(r, g, b);
    expect(outHex.toLowerCase()).toBe('#007acc');
  });

  it('applies BCS adjustments properly', () => {
    const [r, g, b] = applyBCS(100, 100, 100, 20, 1.0, 1.0);
    expect(r).toBeGreaterThan(100);
    expect(g).toBeGreaterThan(100);
    expect(b).toBeGreaterThan(100);
  });
});
