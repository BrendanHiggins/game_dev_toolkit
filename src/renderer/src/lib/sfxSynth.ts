export type SfxWaveform = 'square' | 'sawtooth' | 'sine' | 'triangle' | 'noise';

export interface SfxSynthParams {
  waveform: SfxWaveform;
  duration: number; // 0.05 to 2.5 seconds
  attack: number; // 0 to 0.3 seconds
  decay: number; // 0.02 to 1.5 seconds
  punch: number; // 0 to 100 (%)
  startFreq: number; // 40 to 2400 Hz
  minFreq: number; // 20 to 1200 Hz
  freqSlide: number; // -2000 to +2000 Hz/sec
  vibratoDepth: number; // 0 to 100 (%)
  vibratoSpeed: number; // 0 to 40 Hz
  lowpassHz: number; // 200 to 20000 Hz
  highpassHz: number; // 20 to 2000 Hz
  gain: number; // 10 to 100 (%)
  seed: number;
}

export const SFX_PRESETS: Record<string, SfxSynthParams> = {
  'UI Click': {
    waveform: 'sine',
    duration: 0.07,
    attack: 0.002,
    decay: 0.06,
    punch: 40,
    startFreq: 1100,
    minFreq: 300,
    freqSlide: -1600,
    vibratoDepth: 0,
    vibratoSpeed: 0,
    lowpassHz: 14000,
    highpassHz: 120,
    gain: 70,
    seed: 101,
  },
  'Coin / Pickup': {
    waveform: 'square',
    duration: 0.28,
    attack: 0.004,
    decay: 0.24,
    punch: 25,
    startFreq: 880,
    minFreq: 400,
    freqSlide: 1100,
    vibratoDepth: 0,
    vibratoSpeed: 0,
    lowpassHz: 9500,
    highpassHz: 100,
    gain: 65,
    seed: 202,
  },
  Jump: {
    waveform: 'square',
    duration: 0.32,
    attack: 0.005,
    decay: 0.28,
    punch: 35,
    startFreq: 240,
    minFreq: 120,
    freqSlide: 950,
    vibratoDepth: 5,
    vibratoSpeed: 12,
    lowpassHz: 8000,
    highpassHz: 60,
    gain: 68,
    seed: 303,
  },
  'Laser / Pew': {
    waveform: 'sawtooth',
    duration: 0.26,
    attack: 0.002,
    decay: 0.23,
    punch: 45,
    startFreq: 1500,
    minFreq: 110,
    freqSlide: -1950,
    vibratoDepth: 8,
    vibratoSpeed: 20,
    lowpassHz: 12000,
    highpassHz: 80,
    gain: 70,
    seed: 404,
  },
  'Hit / Hurt': {
    waveform: 'noise',
    duration: 0.22,
    attack: 0.001,
    decay: 0.2,
    punch: 70,
    startFreq: 420,
    minFreq: 50,
    freqSlide: -1200,
    vibratoDepth: 0,
    vibratoSpeed: 0,
    lowpassHz: 4200,
    highpassHz: 80,
    gain: 80,
    seed: 505,
  },
  Explosion: {
    waveform: 'noise',
    duration: 0.85,
    attack: 0.005,
    decay: 0.8,
    punch: 60,
    startFreq: 180,
    minFreq: 35,
    freqSlide: -160,
    vibratoDepth: 15,
    vibratoSpeed: 8,
    lowpassHz: 1800,
    highpassHz: 35,
    gain: 85,
    seed: 606,
  },
  'Power-Up': {
    waveform: 'triangle',
    duration: 0.55,
    attack: 0.01,
    decay: 0.5,
    punch: 30,
    startFreq: 320,
    minFreq: 200,
    freqSlide: 1200,
    vibratoDepth: 28,
    vibratoSpeed: 18,
    lowpassHz: 10000,
    highpassHz: 60,
    gain: 72,
    seed: 707,
  },
  Whoosh: {
    waveform: 'noise',
    duration: 0.48,
    attack: 0.14,
    decay: 0.34,
    punch: 20,
    startFreq: 600,
    minFreq: 180,
    freqSlide: -500,
    vibratoDepth: 0,
    vibratoSpeed: 0,
    lowpassHz: 3200,
    highpassHz: 240,
    gain: 75,
    seed: 808,
  },
};

function createRng(seed: number): () => number {
  let s = Math.abs(Math.round(seed)) % 2147483647;
  if (s === 0) s = 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function synthesizeSfx(
  params: SfxSynthParams,
  sampleRate = 44100,
): Float32Array {
  const numSamples = Math.max(128, Math.round(params.duration * sampleRate));
  const out = new Float32Array(numSamples);
  const rng = createRng(params.seed);

  const attackSamples = Math.max(1, Math.round(params.attack * sampleRate));
  const decaySamples = Math.max(1, Math.round(params.decay * sampleRate));
  const punchFactor = 1 + (params.punch / 100) * 1.6;
  const masterGain = Math.max(0.05, Math.min(1, params.gain / 100));

  // 1-pole filter coefficients
  const lpRc = 1 / (2 * Math.PI * Math.max(80, params.lowpassHz));
  const dt = 1 / sampleRate;
  const lpAlpha = dt / (lpRc + dt);

  const hpRc = 1 / (2 * Math.PI * Math.max(15, params.highpassHz));
  const hpAlpha = hpRc / (hpRc + dt);

  let phase = 0;
  let lpPrev = 0;
  let hpPrevOut = 0;
  let hpPrevIn = 0;
  let heldNoise = 0;
  let noiseTimer = 0;

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const vib =
      params.vibratoDepth > 0 && params.vibratoSpeed > 0
        ? Math.sin(2 * Math.PI * params.vibratoSpeed * t) *
          (params.vibratoDepth / 100) *
          0.12
        : 0;

    const baseFreq = Math.max(
      params.minFreq,
      Math.min(6000, params.startFreq + params.freqSlide * t),
    );
    const freq = Math.max(20, baseFreq * (1 + vib));

    phase += freq / sampleRate;
    if (phase >= 1) phase -= Math.floor(phase);

    let osc = 0;
    switch (params.waveform) {
      case 'sine':
        osc = Math.sin(phase * 2 * Math.PI);
        break;
      case 'square':
        osc = phase < 0.5 ? 1 : -1;
        break;
      case 'sawtooth':
        osc = phase * 2 - 1;
        break;
      case 'triangle':
        osc = phase < 0.5 ? 4 * phase - 1 : 3 - 4 * phase;
        break;
      case 'noise': {
        noiseTimer += freq / sampleRate;
        if (noiseTimer >= 0.25 || i === 0) {
          heldNoise = rng() * 2 - 1;
          noiseTimer = 0;
        }
        osc = heldNoise;
        break;
      }
    }

    // Envelope with transient punch
    let env = 1;
    if (i < attackSamples) {
      env = i / attackSamples;
    } else {
      const dPos = (i - attackSamples) / decaySamples;
      env = Math.max(0, Math.exp(-dPos * 3.5));
    }
    const punchBoost = i < Math.round(0.03 * sampleRate) ? punchFactor : 1;

    let sample = osc * env * punchBoost;

    // Low-pass + High-pass filtering
    lpPrev = lpPrev + lpAlpha * (sample - lpPrev);
    sample = lpPrev;

    const hpOut = hpAlpha * (hpPrevOut + sample - hpPrevIn);
    hpPrevIn = sample;
    hpPrevOut = hpOut;
    sample = hpOut * masterGain;

    out[i] = Math.max(-1, Math.min(1, sample));
  }

  return out;
}

export function mutateSfxParams(params: SfxSynthParams): SfxSynthParams {
  const jitter = (val: number, pct: number, min: number, max: number) =>
    Math.max(min, Math.min(max, val * (1 + (Math.random() * 2 - 1) * pct)));

  return {
    ...params,
    startFreq: Math.round(jitter(params.startFreq, 0.22, 40, 2400)),
    freqSlide: Math.round(params.freqSlide + (Math.random() * 2 - 1) * 350),
    duration: Number(jitter(params.duration, 0.18, 0.05, 2.5).toFixed(2)),
    lowpassHz: Math.round(jitter(params.lowpassHz, 0.25, 200, 20000)),
    seed: Math.floor(Math.random() * 99999),
  };
}
