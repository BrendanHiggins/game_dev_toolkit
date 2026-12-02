import { describe, it, expect } from 'vitest';
import {
  processAlphaThreshold,
  DEFAULT_ALPHA_OPTIONS,
  processBrightnessAlpha,
  DEFAULT_BRIGHTNESS_ALPHA_OPTIONS,
  processChromaKey,
  DEFAULT_CHROMA_KEY_OPTIONS,
} from '../../src/renderer/src/lib/alphaThreshold';

describe('Bulk Alpha Threshold algorithms', () => {
  it('discards pixels below cutoff and snaps pixels above opaque threshold', () => {
    const data = new ImageData(2, 1);
    // Pixel 0: alpha = 100 (below cutoff 128)
    data.data[0] = 255;
    data.data[1] = 255;
    data.data[2] = 255;
    data.data[3] = 100;

    // Pixel 1: alpha = 245 (above opaque threshold 240)
    data.data[4] = 255;
    data.data[5] = 255;
    data.data[6] = 255;
    data.data[7] = 245;

    const res = processAlphaThreshold(data, {
      ...DEFAULT_ALPHA_OPTIONS,
      cutoff: 128,
      opaqueThreshold: 240,
      defringe: false,
    });

    expect(res.data[3]).toBe(0);
    expect(res.data[7]).toBe(255);
  });

  it('inverts alpha channel when requested', () => {
    const data = new ImageData(1, 1);
    data.data[0] = 100;
    data.data[1] = 100;
    data.data[2] = 100;
    data.data[3] = 255; // Fully opaque

    const res = processAlphaThreshold(data, {
      ...DEFAULT_ALPHA_OPTIONS,
      cutoff: 0,
      opaqueThreshold: 255,
      invertAlpha: true,
      defringe: false,
    });

    expect(res.data[3]).toBe(0); // Inverted to 0
  });

  it('defringes semi-transparent edge pixels using neighbor color bleed', () => {
    const data = new ImageData(3, 1);
    // Pixel 0: Opaque Red
    data.data[0] = 255;
    data.data[1] = 0;
    data.data[2] = 0;
    data.data[3] = 255;

    // Pixel 1: Translucent black halo fringe
    data.data[4] = 0;
    data.data[5] = 0;
    data.data[6] = 0;
    data.data[7] = 180;

    // Pixel 2: Fully transparent
    data.data[8] = 0;
    data.data[9] = 0;
    data.data[10] = 0;
    data.data[11] = 0;

    const res = processAlphaThreshold(data, {
      cutoff: 50,
      opaqueThreshold: 240,
      defringe: true,
      unpremultiply: false,
      invertAlpha: false,
    });

    // Semi-transparent pixel 1 should have had its RGB bled from pixel 0 (Red = 255)
    expect(res.data[4]).toBe(255);
  });

  it('keys black background below blackThreshold and modulates clip band by rangeOpacity', () => {
    const data = new ImageData(3, 1);
    // Pixel 0: luma = 2 (<= blackThreshold 4) -> alpha 0
    data.data[0] = 2; data.data[1] = 2; data.data[2] = 2; data.data[3] = 255;
    // Pixel 1: luma = 60 (inside [0, 110]) -> alpha = 50% of 255 (~128)
    data.data[4] = 60; data.data[5] = 60; data.data[6] = 60; data.data[7] = 255;
    // Pixel 2: luma = 200 (> endIndex 110) -> alpha remains 255
    data.data[8] = 200; data.data[9] = 200; data.data[10] = 200; data.data[11] = 255;

    const res = processBrightnessAlpha(data, {
      ...DEFAULT_BRIGHTNESS_ALPHA_OPTIONS,
      blackThreshold: 4,
      startIndex: 0,
      endIndex: 110,
      rangeOpacity: 50,
    });

    expect(res.data[3]).toBe(0);
    expect(res.data[7]).toBeCloseTo(128, 0);
    expect(res.data[11]).toBe(255);

    // Reversed bounds (startIndex > endIndex) should produce the exact same result
    const reversed = processBrightnessAlpha(data, {
      ...DEFAULT_BRIGHTNESS_ALPHA_OPTIONS,
      blackThreshold: 4,
      startIndex: 110,
      endIndex: 0,
      rangeOpacity: 50,
    });
    expect(Array.from(reversed.data)).toEqual(Array.from(res.data));
  });

  it('supports invertAlpha and neighbor defringing in processBrightnessAlpha', () => {
    const data = new ImageData(2, 1);
    // Pixel 0: Bright opaque red (luma ~76, above blackThreshold 4, above endIndex 40)
    data.data[0] = 255; data.data[1] = 0; data.data[2] = 0; data.data[3] = 255;
    // Pixel 1: Dark green inside clip band [10, 40] -> alpha scaled to 50% (128), defringed from Pixel 0
    data.data[4] = 0; data.data[5] = 30; data.data[6] = 0; data.data[7] = 255;

    const defringed = processBrightnessAlpha(data, {
      blackThreshold: 4,
      startIndex: 10,
      endIndex: 40,
      rangeOpacity: 50,
      invertAlpha: false,
      defringe: true,
    });
    expect(defringed.data[7]).toBeCloseTo(128, 0);
    expect(defringed.data[4]).toBe(255); // bled from pixel 0 red

    const inverted = processBrightnessAlpha(data, {
      blackThreshold: 4,
      startIndex: 10,
      endIndex: 40,
      rangeOpacity: 50,
      invertAlpha: true,
      defringe: false,
    });
    expect(inverted.data[3]).toBe(0); // opaque 255 inverted to 0
    expect(inverted.data[7]).toBe(255 - 128);
  });

  it('removes green-screen pixels and preserves foreground subjects with processChromaKey', () => {
    const data = new ImageData(2, 1);
    // Pixel 0: Pure green background
    data.data[0] = 0; data.data[1] = 255; data.data[2] = 0; data.data[3] = 255;
    // Pixel 1: Red foreground subject
    data.data[4] = 255; data.data[5] = 0; data.data[6] = 0; data.data[7] = 255;

    const res = processChromaKey(data, {
      ...DEFAULT_CHROMA_KEY_OPTIONS,
      keyColor: '#00ff00',
      tolerance: 40,
      softness: 10,
      defringe: false,
    });

    expect(res.data[3]).toBe(0);
    expect(res.data[7]).toBe(255);
  });
});
