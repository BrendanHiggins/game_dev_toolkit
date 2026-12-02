export interface AudioCleanupOptions {
  autoTrim: boolean;
  silenceThresholdDb: number; // -80 to -10 dB
  padMs: number; // 0 to 100 ms
  normalize: boolean;
  targetPeakDb: number; // -12 to 0 dB
  removeDcOffset: boolean;
  fadeInMs: number; // 0 to 200 ms
  fadeOutMs: number; // 0 to 500 ms
  reverse: boolean;
  mono: boolean;
}

export const DEFAULT_AUDIO_CLEANUP: AudioCleanupOptions = {
  autoTrim: true,
  silenceThresholdDb: -45,
  padMs: 5,
  normalize: true,
  targetPeakDb: -1,
  removeDcOffset: true,
  fadeInMs: 5,
  fadeOutMs: 15,
  reverse: false,
  mono: false,
};

export function linearToDb(amp: number): number {
  if (amp <= 1e-7) return -140;
  return 20 * Math.log10(amp);
}

export function dbToLinear(db: number): number {
  return Math.pow(10, db / 20);
}

export function measurePeakDb(channels: readonly Float32Array[]): number {
  let maxAbs = 0;
  for (let ch = 0; ch < channels.length; ch++) {
    const buf = channels[ch];
    for (let i = 0; i < buf.length; i++) {
      const v = Math.abs(buf[i]);
      if (v > maxAbs) maxAbs = v;
    }
  }
  return linearToDb(maxAbs);
}

export function detectSilenceBounds(
  channels: readonly Float32Array[],
  sampleRate: number,
  thresholdDb: number,
  padMs: number,
): { startSample: number; endSample: number } {
  const numSamples = channels[0]?.length ?? 0;
  if (numSamples === 0) return { startSample: 0, endSample: 0 };

  const threshold = dbToLinear(thresholdDb);
  const padSamples = Math.max(0, Math.round((padMs / 1000) * sampleRate));

  let first = -1;
  let last = -1;

  for (let i = 0; i < numSamples; i++) {
    let peak = 0;
    for (let ch = 0; ch < channels.length; ch++) {
      const a = Math.abs(channels[ch][i]);
      if (a > peak) peak = a;
    }
    if (peak > threshold) {
      if (first === -1) first = i;
      last = i;
    }
  }

  if (first === -1) {
    return { startSample: 0, endSample: numSamples };
  }

  return {
    startSample: Math.max(0, first - padSamples),
    endSample: Math.min(numSamples, last + 1 + padSamples),
  };
}

export function processAudioCleanup(
  channels: readonly Float32Array[],
  sampleRate: number,
  options: AudioCleanupOptions,
): {
  channels: Float32Array[];
  startSample: number;
  endSample: number;
  inputPeakDb: number;
  outputPeakDb: number;
} {
  const origLen = channels[0]?.length ?? 0;
  if (origLen === 0) {
    return {
      channels: [new Float32Array(0)],
      startSample: 0,
      endSample: 0,
      inputPeakDb: -140,
      outputPeakDb: -140,
    };
  }

  const inputPeakDb = measurePeakDb(channels);

  // 1. Auto-Trim bounds
  let startSample = 0;
  let endSample = origLen;
  if (options.autoTrim) {
    const bounds = detectSilenceBounds(
      channels,
      sampleRate,
      options.silenceThresholdDb,
      options.padMs,
    );
    startSample = bounds.startSample;
    endSample = bounds.endSample;
  }

  const trimmedLen = Math.max(1, endSample - startSample);
  let outChannels: Float32Array[];

  // 2. Slice + Mono downmix
  if (options.mono && channels.length > 1) {
    const monoBuf = new Float32Array(trimmedLen);
    const invCh = 1 / channels.length;
    for (let i = 0; i < trimmedLen; i++) {
      let sum = 0;
      for (let ch = 0; ch < channels.length; ch++) {
        sum += channels[ch][startSample + i];
      }
      monoBuf[i] = sum * invCh;
    }
    outChannels = [monoBuf];
  } else {
    outChannels = channels.map((ch) => ch.slice(startSample, endSample));
  }

  // 3. Remove DC Offset
  if (options.removeDcOffset) {
    for (let ch = 0; ch < outChannels.length; ch++) {
      const buf = outChannels[ch];
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i];
      const mean = sum / buf.length;
      if (Math.abs(mean) > 1e-6) {
        for (let i = 0; i < buf.length; i++) buf[i] -= mean;
      }
    }
  }

  // 4. Reverse
  if (options.reverse) {
    for (let ch = 0; ch < outChannels.length; ch++) {
      outChannels[ch].reverse();
    }
  }

  // 5. Normalize Peak
  if (options.normalize) {
    let peak = 0;
    for (let ch = 0; ch < outChannels.length; ch++) {
      const buf = outChannels[ch];
      for (let i = 0; i < buf.length; i++) {
        const a = Math.abs(buf[i]);
        if (a > peak) peak = a;
      }
    }
    if (peak > 1e-6) {
      const gain = dbToLinear(options.targetPeakDb) / peak;
      for (let ch = 0; ch < outChannels.length; ch++) {
        const buf = outChannels[ch];
        for (let i = 0; i < buf.length; i++) {
          buf[i] = Math.max(-1, Math.min(1, buf[i] * gain));
        }
      }
    }
  }

  // 6. Click-free Fade In / Fade Out
  const fadeInSamples = Math.min(
    trimmedLen,
    Math.max(0, Math.round((options.fadeInMs / 1000) * sampleRate)),
  );
  const fadeOutSamples = Math.min(
    trimmedLen,
    Math.max(0, Math.round((options.fadeOutMs / 1000) * sampleRate)),
  );

  for (let ch = 0; ch < outChannels.length; ch++) {
    const buf = outChannels[ch];
    for (let i = 0; i < fadeInSamples; i++) {
      buf[i] *= i / Math.max(1, fadeInSamples);
    }
    for (let i = 0; i < fadeOutSamples; i++) {
      const idx = buf.length - 1 - i;
      if (idx >= 0) buf[idx] *= i / Math.max(1, fadeOutSamples);
    }
  }

  return {
    channels: outChannels,
    startSample,
    endSample,
    inputPeakDb,
    outputPeakDb: measurePeakDb(outChannels),
  };
}

/**
 * Synthesizes a short punchy transient clip padded with leading & trailing silence
 * so Auto-Trim and Peak Normalize can be auditioned out of the box.
 */
export function generateSamplePaddedHit(sampleRate = 44100): Float32Array[] {
  const totalSamples = Math.round(sampleRate * 0.9);
  const leadSilence = Math.round(sampleRate * 0.22);
  const hitLen = Math.round(sampleRate * 0.32);
  const ch = new Float32Array(totalSamples);

  for (let i = 0; i < hitLen; i++) {
    const t = i / sampleRate;
    const env = Math.exp(-t * 14);
    const freq = 180 * Math.exp(-t * 8) + 55;
    ch[leadSilence + i] = Math.sin(2 * Math.PI * freq * t) * env * 0.35;
  }

  return [ch];
}
