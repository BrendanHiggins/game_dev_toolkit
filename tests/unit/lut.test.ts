import { describe, it, expect } from 'vitest';
import {
  createIdentityLut3D,
  gradePixel,
  buildLutFromSettings,
  exportToCube,
  sampleLut3D,
  extractLutFromImagePair,
  parseCubeLut,
  DEFAULT_GRADE_SETTINGS,
} from '../../src/renderer/src/lib/lut';

describe('LUT and color grading algorithms', () => {
  it('creates identity 3D LUT with normalized bounds', () => {
    const lut = createIdentityLut3D(17);
    expect(lut.size).toBe(17);
    expect(lut.data.length).toBe(17 * 17 * 17 * 3);

    // First vertex (0, 0, 0)
    expect(lut.data[0]).toBe(0);
    expect(lut.data[1]).toBe(0);
    expect(lut.data[2]).toBe(0);

    // Last vertex (1, 1, 1)
    const last = lut.data.length - 1;
    expect(lut.data[last - 2]).toBe(1);
    expect(lut.data[last - 1]).toBe(1);
    expect(lut.data[last]).toBe(1);
  });

  it('evaluates gradePixel with contrast and exposure', () => {
    const st = {
      ...DEFAULT_GRADE_SETTINGS,
      contrast: 150,
      exposure: 0.5,
    };
    const [r, g, b] = gradePixel(128, 128, 128, st);
    expect(r).toBeGreaterThanOrEqual(0);
    expect(r).toBeLessThanOrEqual(255);
    expect(g).toBeGreaterThanOrEqual(0);
    expect(b).toBeGreaterThanOrEqual(0);
  });

  it('exports standard .cube format string', () => {
    const lut = createIdentityLut3D(4);
    const cube = exportToCube(lut, 'TestLut');
    expect(cube).toContain('TITLE "TestLut"');
    expect(cube).toContain('LUT_3D_SIZE 4');
    expect(cube).toContain('0.000000 0.000000 0.000000');
  });

  it('sampleLut3D performs trilinear interpolation correctly', () => {
    const lut = createIdentityLut3D(17);
    const [r, g, b] = sampleLut3D(lut, 128, 64, 200);
    expect(r).toBeCloseTo(128, -1);
    expect(g).toBeCloseTo(64, -1);
    expect(b).toBeCloseTo(200, -1);
  });

  it('extracts LUT from before and after image pair', () => {
    const w = 4, h = 4;
    const beforeData = new ImageData(w, h);
    const afterData = new ImageData(w, h);

    // Uniform red before, orange after
    for (let i = 0; i < w * h * 4; i += 4) {
      beforeData.data[i] = 255;
      beforeData.data[i + 1] = 0;
      beforeData.data[i + 2] = 0;
      beforeData.data[i + 3] = 255;

      afterData.data[i] = 255;
      afterData.data[i + 1] = 128;
      afterData.data[i + 2] = 0;
      afterData.data[i + 3] = 255;
    }

    const lut = extractLutFromImagePair(beforeData, afterData, 5);
    expect(lut.size).toBe(5);
    expect(lut.data.length).toBe(5 * 5 * 5 * 3);
  });

  it('handles size=1 and empty image pairs safely without NaN', () => {
    const lut1 = createIdentityLut3D(1);
    expect(lut1.size).toBe(1);
    expect(Number.isNaN(lut1.data[0])).toBe(false);

    const emptyBefore = new ImageData(2, 2);
    const emptyAfter = new ImageData(2, 2);
    // All transparent
    const extracted = extractLutFromImagePair(emptyBefore, emptyAfter, 3);
    expect(extracted.size).toBe(3);
    expect(Number.isNaN(extracted.data[0])).toBe(false);
  });

  it('roundtrips .cube export and parseCubeLut accurately', () => {
    const lut = createIdentityLut3D(4);
    const cubeStr = exportToCube(lut, 'Roundtrip');
    const parsed = parseCubeLut(cubeStr);
    expect(parsed.size).toBe(4);
    expect(parsed.data.length).toBe(lut.data.length);
    for (let i = 0; i < parsed.data.length; i++) {
      expect(parsed.data[i]).toBeCloseTo(lut.data[i], 4);
    }
  });
});
