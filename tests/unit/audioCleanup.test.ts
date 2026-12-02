import { describe, it, expect } from 'vitest';
import {
  DEFAULT_AUDIO_CLEANUP,
  detectSilenceBounds,
  measurePeakDb,
  processAudioCleanup,
} from '../../src/renderer/src/lib/audioCleanup';

describe('Audio Cleanup algorithms', () => {
  it('detects leading and trailing silence bounds accurately', () => {
    const sr = 1000;
    const buf = new Float32Array(100);
    // Samples 30..59 have loud signal (0.5 amplitude), others 0
    for (let i = 30; i < 60; i++) buf[i] = 0.5;

    const bounds = detectSilenceBounds([buf], sr, -40, 0);
    expect(bounds.startSample).toBe(30);
    expect(bounds.endSample).toBe(60);

    const padded = detectSilenceBounds([buf], sr, -40, 5); // 5ms = 5 samples
    expect(padded.startSample).toBe(25);
    expect(padded.endSample).toBe(65);
  });

  it('trims silence, removes DC offset, normalizes peak, reverses, and downmixes to mono', () => {
    const sr = 1000;
    const l = new Float32Array(100);
    const r = new Float32Array(100);
    // Quiet signal + DC offset inside 20..79
    for (let i = 20; i < 80; i++) {
      const wave = i < 50 ? 0.15 : 0.05;
      l[i] = wave;
      r[i] = -wave * 0.5;
    }

    const res = processAudioCleanup([l, r], sr, {
      ...DEFAULT_AUDIO_CLEANUP,
      autoTrim: true,
      silenceThresholdDb: -40,
      padMs: 0,
      normalize: true,
      targetPeakDb: 0,
      removeDcOffset: false,
      fadeInMs: 0,
      fadeOutMs: 0,
      reverse: false,
      mono: true,
    });

    expect(res.channels.length).toBe(1);
    expect(res.channels[0].length).toBe(60);
    expect(res.outputPeakDb).toBeCloseTo(0, 1);
    expect(measurePeakDb(res.channels)).toBeCloseTo(0, 1);

    // Test DC offset removal + reverse
    const dc = new Float32Array([0.5, 0.5, 0.5, 0.9]);
    const rev = processAudioCleanup([dc], sr, {
      ...DEFAULT_AUDIO_CLEANUP,
      autoTrim: false,
      normalize: false,
      removeDcOffset: true,
      fadeInMs: 0,
      fadeOutMs: 0,
      reverse: true,
      mono: false,
    });
    // Sum after DC removal should be ~0, and loudest sample originally at end moves to start
    let mean = 0;
    for (let i = 0; i < rev.channels[0].length; i++) mean += rev.channels[0][i];
    expect(mean).toBeCloseTo(0, 4);
    expect(rev.channels[0][0]).toBeGreaterThan(0.2);
  });
});
