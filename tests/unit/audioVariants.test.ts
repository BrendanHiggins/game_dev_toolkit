import { describe, it, expect } from 'vitest';
import {
  generateAudioVariants,
  generateProceduralSfx,
  DEFAULT_VARIANT_CONFIG,
} from '../../src/renderer/src/lib/audioVariants';

describe('Audio Variants SFX generator algorithms', () => {
  it('generates specified number of audio variations', () => {
    const sfx = generateProceduralSfx('footstep', 22050);
    const variants = generateAudioVariants(sfx, 22050, {
      ...DEFAULT_VARIANT_CONFIG,
      count: 4,
    });

    expect(variants.length).toBe(4);
    expect(variants[0].channels.length).toBe(1);
    expect(variants[0].channels[0].length).toBeGreaterThan(0);
  });

  it('produces deterministic output with same seed', () => {
    const sfx = generateProceduralSfx('coin', 22050);
    const setA = generateAudioVariants(sfx, 22050, { ...DEFAULT_VARIANT_CONFIG, seed: 1234, count: 2 });
    const setB = generateAudioVariants(sfx, 22050, { ...DEFAULT_VARIANT_CONFIG, seed: 1234, count: 2 });

    expect(setA[0].pitchDeltaSemitones).toBe(setB[0].pitchDeltaSemitones);
    expect(setA[0].gainDb).toBe(setB[0].gainDb);
    expect(setA[0].channels[0][10]).toBeCloseTo(setB[0].channels[0][10], 4);
  });

  it('generates procedural SFX types', () => {
    const footstep = generateProceduralSfx('footstep', 22050);
    const impact = generateProceduralSfx('impact', 22050);
    const coin = generateProceduralSfx('coin', 22050);
    const explosion = generateProceduralSfx('explosion', 22050);

    expect(footstep[0].length).toBeGreaterThan(0);
    expect(impact[0].length).toBeGreaterThan(0);
    expect(coin[0].length).toBeGreaterThan(0);
    expect(explosion[0].length).toBeGreaterThan(0);
  });
});
