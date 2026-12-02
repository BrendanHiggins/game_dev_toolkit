/**
 * DSP Bitcrusher audio processing algorithms for Bit Crusher.
 */

export interface BitCrushParams {
  bitDepth: number; // 1 to 16
  downsampleFactor: number; // 1 to 64 (sample and hold factor)
  drive: number; // 1.0 to 10.0 (pre-gain saturation)
  wetDry: number; // 0.0 to 1.0 (0% to 100% wet)
  outputGain: number; // 0.1 to 2.0 (linear gain)
  jitter: number; // 0.0 to 0.5 (random DAC clock jitter)
}

export const DEFAULT_BITCRUSH_PARAMS: BitCrushParams = {
  bitDepth: 8,
  downsampleFactor: 4,
  drive: 1.5,
  wetDry: 1.0,
  outputGain: 1.0,
  jitter: 0.0,
};

export interface BitCrushPreset {
  name: string;
  params: BitCrushParams;
}

export const BITCRUSH_PRESETS: BitCrushPreset[] = [
  {
    name: 'NES 8-Bit Crisp',
    params: { bitDepth: 8, downsampleFactor: 3, drive: 1.2, wetDry: 1.0, outputGain: 1.0, jitter: 0.0 },
  },
  {
    name: 'Game Boy 4-Bit Crunch',
    params: { bitDepth: 4, downsampleFactor: 6, drive: 2.0, wetDry: 1.0, outputGain: 1.0, jitter: 0.05 },
  },
  {
    name: 'Vintage 12-Bit Sampler (SP-1200)',
    params: { bitDepth: 12, downsampleFactor: 2, drive: 1.1, wetDry: 0.85, outputGain: 1.0, jitter: 0.0 },
  },
  {
    name: 'Extreme Digital Fuzz (2-Bit)',
    params: { bitDepth: 2, downsampleFactor: 12, drive: 4.0, wetDry: 1.0, outputGain: 0.8, jitter: 0.1 },
  },
  {
    name: 'Subtle Warm Lo-Fi',
    params: { bitDepth: 14, downsampleFactor: 1, drive: 1.8, wetDry: 0.5, outputGain: 1.0, jitter: 0.0 },
  },
];

/**
 * Pure DSP bit crusher effect processor.
 * Processes input audio channels and returns new crushed channels.
 */
export function processBitCrush(
  channels: Float32Array[],
  params: BitCrushParams,
): Float32Array[] {
  const numChannels = channels.length;
  if (numChannels === 0) return [];
  const numSamples = channels[0].length;

  const bitDepth = Math.max(1, Math.min(16, params.bitDepth));
  const maxVal = Math.pow(2, bitDepth - 1);
  const downsample = Math.max(1, Math.round(params.downsampleFactor));
  const drive = Math.max(0.1, params.drive);
  const wet = Math.max(0, Math.min(1, params.wetDry));
  const dry = 1 - wet;
  const outGain = params.outputGain;
  const jitter = params.jitter;

  const out: Float32Array[] = [];

  for (let ch = 0; ch < numChannels; ch++) {
    const src = channels[ch];
    const dest = new Float32Array(numSamples);

    let lastSample = 0;
    let sampleCounter = 0;

    for (let i = 0; i < numSamples; i++) {
      const drySample = src[i];

      // Sample-and-hold downsampling
      const jitterOffset = jitter > 0 ? (Math.random() - 0.5) * jitter * downsample : 0;
      const effectiveDownsample = Math.max(1, Math.round(downsample + jitterOffset));

      if (sampleCounter % effectiveDownsample === 0) {
        // Pre-gain drive with soft saturation tanh
        let s = drySample * drive;
        s = Math.tanh(s);

        // Bit depth reduction (quantization)
        s = Math.round(s * maxVal) / maxVal;
        lastSample = Math.max(-1, Math.min(1, s));
      }
      sampleCounter++;

      const crushed = lastSample;
      dest[i] = Math.max(-1, Math.min(1, (drySample * dry + crushed * wet) * outGain));
    }

    out.push(dest);
  }

  return out;
}

/**
 * Synthesizes a punchy retro arcade sound (laser zap or synth arpeggio).
 */
export function generateSampleZapAudio(sampleRate = 44100): Float32Array[] {
  const duration = 1.2;
  const numSamples = Math.floor(sampleRate * duration);
  const channel = new Float32Array(numSamples);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    // Exponential pitch drop from 1800Hz down to 120Hz
    const freq = 1800 * Math.exp(-t * 4) + 60;
    const env = Math.exp(-t * 2.5);
    const wave = Math.sin(2 * Math.PI * freq * t);
    channel[i] = wave * env * 0.7;
  }

  return [channel];
}
