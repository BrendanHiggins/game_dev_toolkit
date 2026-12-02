import { describe, it, expect } from 'vitest';
import {
  SFX_PRESETS,
  mutateSfxParams,
  synthesizeSfx,
} from '../../src/renderer/src/lib/sfxSynth';

describe('Procedural SFX Synth', () => {
  it('synthesizes bounded non-silent audio deterministically for all presets', () => {
    for (const key of Object.keys(SFX_PRESETS)) {
      const preset = SFX_PRESETS[key];
      const a = synthesizeSfx(preset, 44100);
      const b = synthesizeSfx(preset, 44100);

      expect(a.length).toBe(Math.max(128, Math.round(preset.duration * 44100)));
      expect(a).toEqual(b);

      let peak = 0;
      for (let i = 0; i < a.length; i++) {
        expect(Number.isFinite(a[i])).toBe(true);
        expect(Math.abs(a[i])).toBeLessThanOrEqual(1);
        if (Math.abs(a[i]) > peak) peak = Math.abs(a[i]);
      }
      expect(peak).toBeGreaterThan(0.02);
    }
  });

  it('mutates parameters within valid ranges', () => {
    const mutated = mutateSfxParams(SFX_PRESETS['Laser / Pew']);
    expect(mutated.startFreq).toBeGreaterThanOrEqual(40);
    expect(mutated.startFreq).toBeLessThanOrEqual(2400);
    expect(mutated.duration).toBeGreaterThanOrEqual(0.05);
    expect(mutated.duration).toBeLessThanOrEqual(2.5);
    expect(mutated.lowpassHz).toBeGreaterThanOrEqual(200);
    expect(mutated.lowpassHz).toBeLessThanOrEqual(20000);
  });
});
