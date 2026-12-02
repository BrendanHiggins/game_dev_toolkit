/**
 * Sound effect variation generator algorithms for game audio sets (footsteps, impacts, gunshots).
 */

import { resampleChannel } from './audioTranscode';

export interface AudioVariantConfig {
  count: number; // 2 to 16
  pitchRangeSemitones: number; // 0 to 12 semitones (+/-)
  gainRangeDb: number; // 0 to 6 dB (+/-)
  timingJitterMs: number; // 0 to 50 ms
  filterJitter: number; // 0 to 100%
  seed: number;
}

export const DEFAULT_VARIANT_CONFIG: AudioVariantConfig = {
  count: 5,
  pitchRangeSemitones: 3,
  gainRangeDb: 2.5,
  timingJitterMs: 15,
  filterJitter: 20,
  seed: 42,
};

export interface GeneratedVariant {
  id: number;
  channels: Float32Array[];
  pitchDeltaSemitones: number;
  rateMultiplier: number;
  gainDb: number;
  durationSec: number;
  sampleRate: number;
}

/**
 * Linear PRNG for deterministic variations.
 */
function createPrng(seed: number) {
  let s = Math.abs(seed) % 2147483647;
  if (s === 0) s = 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Generates an array of randomized audio variations from a base audio buffer.
 */
export function generateAudioVariants(
  sourceChannels: Float32Array[],
  sampleRate: number,
  config: AudioVariantConfig,
): GeneratedVariant[] {
  const rng = createPrng(config.seed);
  const variants: GeneratedVariant[] = [];

  for (let i = 0; i < config.count; i++) {
    // 1. Pitch variation: pitch shift by semitones -> rate multiplier = 2^(semitones / 12)
    const semitones = (rng() * 2 - 1) * config.pitchRangeSemitones;
    const rateMultiplier = Math.pow(2, semitones / 12);

    // 2. Gain variation in dB -> linear scale = 10^(dB / 20)
    const gainDb = (rng() * 2 - 1) * config.gainRangeDb;
    const gainLinear = Math.pow(10, gainDb / 20);

    // 3. Timing offset (skip some start samples or pad)
    const timingSamples = Math.round(((rng() * config.timingJitterMs) / 1000) * sampleRate);

    // Resample each channel to change pitch/speed
    const variantChannels: Float32Array[] = [];

    for (const src of sourceChannels) {
      // Apply pitch shift via resampling:
      // Resample at rate * rateMultiplier so playback at sampleRate sounds pitched
      const virtualSrcRate = sampleRate * rateMultiplier;
      const resampled = resampleChannel(src, virtualSrcRate, sampleRate);

      // Apply start offset / trimming
      const startIdx = Math.min(timingSamples, Math.floor(resampled.length * 0.1));
      const trimmedLen = Math.max(1, resampled.length - startIdx);
      const out = new Float32Array(trimmedLen);

      // Low-pass filter coefficient for subtle tone variation
      const filterCutoff = 1.0 - rng() * (config.filterJitter / 100) * 0.4;
      let prev = 0;

      for (let j = 0; j < trimmedLen; j++) {
        let val = resampled[startIdx + j] * gainLinear;
        if (config.filterJitter > 0) {
          prev = prev + filterCutoff * (val - prev);
          val = prev;
        }
        out[j] = Math.max(-1, Math.min(1, val));
      }

      variantChannels.push(out);
    }

    const durationSec = variantChannels[0].length / sampleRate;

    variants.push({
      id: i + 1,
      channels: variantChannels,
      pitchDeltaSemitones: Number(semitones.toFixed(2)),
      rateMultiplier: Number(rateMultiplier.toFixed(3)),
      gainDb: Number(gainDb.toFixed(2)),
      durationSec: Number(durationSec.toFixed(3)),
      sampleRate,
    });
  }

  return variants;
}

/**
 * Generates a punchy procedural game SFX (footstep, punch impact, sword clang, coin).
 */
export function generateProceduralSfx(
  type: 'footstep' | 'impact' | 'coin' | 'explosion',
  sampleRate = 44100,
): Float32Array[] {
  if (type === 'footstep') {
    // Dirt / gravel footstep crunch: burst of filtered noise + sub thud
    const duration = 0.25;
    const numSamples = Math.floor(sampleRate * duration);
    const out = new Float32Array(numSamples);

    for (let i = 0; i < numSamples; i++) {
      const t = i / sampleRate;
      const env = Math.exp(-t * 22);
      const thud = Math.sin(2 * Math.PI * 65 * t) * Math.exp(-t * 28);
      const noise = (Math.random() * 2 - 1) * 0.5;
      out[i] = (thud * 0.7 + noise * env * 0.5);
    }
    return [out];
  }

  if (type === 'impact') {
    // Melee punch impact: low pitch drop + noisy snap
    const duration = 0.35;
    const numSamples = Math.floor(sampleRate * duration);
    const out = new Float32Array(numSamples);

    for (let i = 0; i < numSamples; i++) {
      const t = i / sampleRate;
      const freq = 160 * Math.exp(-t * 18) + 40;
      const tone = Math.sin(2 * Math.PI * freq * t);
      const env = Math.exp(-t * 12);
      const snap = (Math.random() * 2 - 1) * Math.exp(-t * 40);
      out[i] = (tone * 0.8 + snap * 0.6) * env;
    }
    return [out];
  }

  if (type === 'coin') {
    // Retro 2-tone ping coin pickup
    const duration = 0.45;
    const numSamples = Math.floor(sampleRate * duration);
    const out = new Float32Array(numSamples);

    for (let i = 0; i < numSamples; i++) {
      const t = i / sampleRate;
      const freq = t < 0.1 ? 987.77 : 1318.51; // B5 -> E6
      const env = Math.exp(-(t - (t < 0.1 ? 0 : 0.1)) * 9);
      const wave = Math.sin(2 * Math.PI * freq * t);
      out[i] = wave * env * 0.6;
    }
    return [out];
  }

  // Explosion
  const duration = 0.7;
  const numSamples = Math.floor(sampleRate * duration);
  const out = new Float32Array(numSamples);

  let lp = 0;
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const noise = Math.random() * 2 - 1;
    lp += 0.08 * (noise - lp);
    const env = Math.exp(-t * 5.5);
    const sub = Math.sin(2 * Math.PI * 45 * t) * Math.exp(-t * 7);
    out[i] = (lp * 0.8 + sub * 0.7) * env;
  }
  return [out];
}
