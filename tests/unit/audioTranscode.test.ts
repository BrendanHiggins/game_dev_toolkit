import { describe, it, expect } from 'vitest';
import {
  resampleChannel,
  transcodeAudioBuffer,
  calculateAudioStats,
} from '../../src/renderer/src/lib/audioTranscode';

describe('Audio transcoder algorithms', () => {
  it('resamples audio buffer to new sample rate', () => {
    const srcRate = 44100;
    const destRate = 22050;
    const channel = new Float32Array(44100); // 1 second
    for (let i = 0; i < 44100; i++) channel[i] = Math.sin((i / 44100) * 440 * 2 * Math.PI);

    const resampled = resampleChannel(channel, srcRate, destRate);
    expect(resampled.length).toBe(22050);
  });

  it('downmixes stereo to mono and resamples', () => {
    const left = new Float32Array([1, 1, 1, 1]);
    const right = new Float32Array([-1, -1, -1, -1]);

    const result = transcodeAudioBuffer([left, right], 44100, {
      targetSampleRate: 44100,
      channels: 'mono',
      bitDepth: 16,
      format: 'wav',
    });

    expect(result.channels.length).toBe(1);
    expect(result.channels[0][0]).toBeCloseTo(0, 5); // (1 + -1)/2 = 0
  });

  it('calculates audio stats and compression estimation', () => {
    const stats = calculateAudioStats(44100 * 2, 44100, 2, 16, 'ogg');
    expect(stats.durationSec).toBe(2);
    expect(stats.uncompressedBytes).toBeGreaterThan(300000);
    expect(stats.estimatedOutputBytes).toBeLessThan(stats.uncompressedBytes);
    expect(stats.bitrateKbps).toBeGreaterThan(0);
  });

  it('handles empty channels and invalid sample rates safely', () => {
    expect(resampleChannel(new Float32Array(0), 44100, 22050).length).toBe(0);
    expect(resampleChannel(new Float32Array(10), 0, 22050).length).toBe(0);
    const res = transcodeAudioBuffer([], 44100, {
      targetSampleRate: 22050,
      channels: 'mono',
      bitDepth: 16,
      format: 'wav',
    });
    expect(res.channels.length).toBe(0);
  });
});
