import { describe, it, expect } from 'vitest';
import {
  findZeroCrossing,
  crossfadeLoopSeam,
  encodeWavBlob,
  generateSampleAudioBuffer,
} from '../../src/renderer/src/lib/audioLooper';

describe('Audio looper and WAV algorithms', () => {
  it('finds zero crossing near target index', () => {
    // Generate sine wave: crosses 0 at index 0, 50, 100, etc.
    const samples = new Float32Array(200);
    for (let i = 0; i < 200; i++) {
      samples[i] = Math.sin((i / 50) * Math.PI);
    }

    const target = 52;
    const snapped = findZeroCrossing(samples, target, 10);
    // At i=50 or 51, samples cross 0
    expect(Math.abs(snapped - 50)).toBeLessThanOrEqual(2);
    expect(Math.abs(samples[snapped])).toBeLessThan(0.1);
  });

  it('crossfades loop seam smoothly', () => {
    const ch = new Float32Array(1000);
    for (let i = 0; i < 1000; i++) ch[i] = Math.sin(i * 0.1);

    const seamless = crossfadeLoopSeam([ch], 100, 900, 50, 'equalPower');
    expect(seamless.length).toBe(1);
    expect(seamless[0].length).toBe(900 - 100 - 50);
  });

  it('encodes valid RIFF WAV Blob header', async () => {
    const ch = new Float32Array([0, 0.5, -0.5, 0.25]);
    const blob = encodeWavBlob([ch], 44100, 16);
    expect(blob.type).toBe('audio/wav');
    expect(blob.size).toBe(44 + 4 * 2);

    const buffer = await blob.arrayBuffer();
    const view = new DataView(buffer);
    // 'RIFF' header
    expect(String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3))).toBe('RIFF');
    // 'WAVE'
    expect(String.fromCharCode(view.getUint8(8), view.getUint8(9), view.getUint8(10), view.getUint8(11))).toBe('WAVE');
  });

  it('generates stereo sample audio buffer', () => {
    const [left, right] = generateSampleAudioBuffer(22050, 0.5);
    expect(left.length).toBe(Math.floor(22050 * 0.5));
    expect(right.length).toBe(Math.floor(22050 * 0.5));
  });

  it('handles empty channels and 0-length loops safely', () => {
    expect(findZeroCrossing(new Float32Array(0), 10)).toBe(0);
    expect(crossfadeLoopSeam([], 0, 100, 10)).toEqual([]);
    const single = new Float32Array([0.5, 0.5]);
    const res = crossfadeLoopSeam([single], 0, 0, 0);
    expect(res[0].length).toBe(0);
  });
});
