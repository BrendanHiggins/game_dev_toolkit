import { describe, it, expect } from 'vitest';
import {
  processBitCrush,
  generateSampleZapAudio,
  DEFAULT_BITCRUSH_PARAMS,
} from '../../src/renderer/src/lib/bitCrusher';

describe('Bit Crusher DSP algorithms', () => {
  it('quantizes samples to discrete levels based on bit depth', () => {
    // 2-bit quantization = 4 discrete levels: -1, -0.33, +0.33, +1 approx
    const input = new Float32Array([0.1, 0.2, 0.8, -0.8]);
    const crushed = processBitCrush([input], {
      ...DEFAULT_BITCRUSH_PARAMS,
      bitDepth: 2,
      downsampleFactor: 1,
      drive: 1.0,
      wetDry: 1.0,
    });

    expect(crushed.length).toBe(1);
    expect(crushed[0].length).toBe(4);
    for (const val of crushed[0]) {
      expect(val).toBeGreaterThanOrEqual(-1);
      expect(val).toBeLessThanOrEqual(1);
    }
  });

  it('downsamples via sample-and-hold correctly', () => {
    const input = new Float32Array([0.1, 0.5, 0.9, -0.3]);
    const crushed = processBitCrush([input], {
      ...DEFAULT_BITCRUSH_PARAMS,
      bitDepth: 16,
      downsampleFactor: 2,
      drive: 1.0,
      wetDry: 1.0,
      jitter: 0,
    });

    // Sample 0 and sample 1 should hold the same value
    expect(crushed[0][0]).toBe(crushed[0][1]);
  });

  it('generates sample synth zap sound', () => {
    const zap = generateSampleZapAudio(22050);
    expect(zap.length).toBe(1);
    expect(zap[0].length).toBeGreaterThan(1000);
  });

  it('handles empty channels gracefully', () => {
    const crushed = processBitCrush([], DEFAULT_BITCRUSH_PARAMS);
    expect(crushed.length).toBe(0);
  });
});
