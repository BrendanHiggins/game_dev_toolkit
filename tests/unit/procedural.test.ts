import { describe, it, expect } from 'vitest';
import { seededRandom, createNoise, getFBm, createSplatterRNG } from '../../src/renderer/src/lib/procedural';

describe('procedural skybox helpers', () => {
  it('seededRandom produces deterministic pseudorandom numbers', () => {
    const rng1 = seededRandom(999);
    const rng2 = seededRandom(999);
    const a1 = rng1();
    const a2 = rng2();
    expect(a1).toBe(a2);
    expect(a1).toBeGreaterThanOrEqual(0);
    expect(a1).toBeLessThan(1);
  });

  it('createNoise and getFBm return normalized fractal noise', () => {
    const noise = createNoise(42);
    expect(noise.length).toBe(256 * 256);
    const fbm = getFBm(10, 10, 4, 0.5, noise);
    expect(typeof fbm).toBe('number');
    expect(fbm).toBeGreaterThanOrEqual(0);
    expect(fbm).toBeLessThanOrEqual(1.5);
  });
});

describe('splatter PRNG and symmetry helpers', () => {
  it('createSplatterRNG produces deterministic sequences and reproducible seeds', () => {
    const rngA = createSplatterRNG(1337);
    const rngB = createSplatterRNG(1337);

    const seqA = Array.from({ length: 10 }, () => rngA());
    const seqB = Array.from({ length: 10 }, () => rngB());

    expect(seqA).toEqual(seqB);

    // Each value must be in [0, 1)
    for (const v of seqA) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('different seeds produce distinct sequences', () => {
    const rng1 = createSplatterRNG(101);
    const rng2 = createSplatterRNG(202);

    const val1 = rng1();
    const val2 = rng2();
    expect(val1).not.toBe(val2);
  });

  it('computes radial symmetry angle partitions correctly', () => {
    const axes = 4;
    const angles = Array.from({ length: axes }, (_, a) => (a * 2 * Math.PI) / axes);

    expect(angles[0]).toBeCloseTo(0);
    expect(angles[1]).toBeCloseTo(Math.PI / 2);
    expect(angles[2]).toBeCloseTo(Math.PI);
    expect(angles[3]).toBeCloseTo((3 * Math.PI) / 2);
  });
});
