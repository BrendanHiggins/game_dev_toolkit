/**
 * Audio looper algorithms: zero-crossing detection, loop seam crossfading,
 * WAV encoding, and procedural audio generator.
 */

/**
 * Encodes audio channels (Float32Array[-1..1]) into a standard RIFF WAV Blob.
 */
export function encodeWavBlob(
  channels: Float32Array[],
  sampleRate: number,
  bitDepth: 16 | 24 | 32 = 16,
): Blob {
  const numChannels = channels.length;
  const numSamples = channels[0]?.length || 0;
  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = numSamples * blockAlign;

  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  // Helper to write ASCII string
  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  // RIFF Chunk
  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');

  // fmt Subchunk
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // Subchunk1Size (16 for PCM)
  view.setUint16(20, 1, true); // AudioFormat (1 = PCM)
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);

  // data Subchunk
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  // Write interleaved PCM samples
  let offset = 44;
  if (bitDepth === 16) {
    for (let i = 0; i < numSamples; i++) {
      for (let ch = 0; ch < numChannels; ch++) {
        const s = Math.max(-1, Math.min(1, channels[ch][i]));
        const val = s < 0 ? s * 0x8000 : s * 0x7fff;
        view.setInt16(offset, Math.round(val), true);
        offset += 2;
      }
    }
  } else if (bitDepth === 24) {
    for (let i = 0; i < numSamples; i++) {
      for (let ch = 0; ch < numChannels; ch++) {
        const s = Math.max(-1, Math.min(1, channels[ch][i]));
        const val = Math.round(s < 0 ? s * 0x800000 : s * 0x7fffff);
        view.setUint8(offset, val & 0xff);
        view.setUint8(offset + 1, (val >> 8) & 0xff);
        view.setUint8(offset + 2, (val >> 16) & 0xff);
        offset += 3;
      }
    }
  } else {
    // 32-bit float
    for (let i = 0; i < numSamples; i++) {
      for (let ch = 0; ch < numChannels; ch++) {
        const s = Math.max(-1, Math.min(1, channels[ch][i]));
        view.setFloat32(offset, s, true);
        offset += 4;
      }
    }
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

/**
 * Searches near `targetIndex` in `channelData` for a zero crossing.
 * Returns the closest index where the signal crosses zero with positive slope.
 */
export function findZeroCrossing(
  channelData: Float32Array,
  targetIndex: number,
  searchRadius = 500,
): number {
  const len = channelData.length;
  if (len <= 1) return 0;

  const start = Math.max(0, targetIndex - searchRadius);
  const end = Math.min(len - 2, targetIndex + searchRadius);

  let bestIndex = targetIndex;
  let minAbs = Infinity;

  // First check for actual zero-crossings (sign change with rising slope)
  for (let i = start; i <= end; i++) {
    const s0 = channelData[i];
    const s1 = channelData[i + 1];

    if (s0 <= 0 && s1 >= 0) {
      const dist = Math.abs(i - targetIndex);
      if (dist < minAbs) {
        minAbs = dist;
        bestIndex = Math.abs(s0) < Math.abs(s1) ? i : i + 1;
      }
    }
  }

  if (minAbs !== Infinity) return bestIndex;

  // Fallback: find sample closest to 0
  let closestSample = Infinity;
  for (let i = start; i <= end; i++) {
    const absVal = Math.abs(channelData[i]);
    if (absVal < closestSample) {
      closestSample = absVal;
      bestIndex = i;
    }
  }

  return bestIndex;
}

/**
 * Crossfades the loop seam between loopStart and loopEnd.
 * Blends the tail (preceding loopEnd) with the head (starting at loopStart)
 * and returns the trimmed seamless loop channels.
 */
export function crossfadeLoopSeam(
  channels: Float32Array[],
  loopStart: number,
  loopEnd: number,
  crossfadeSamples: number,
  curve: 'linear' | 'equalPower' = 'equalPower',
): Float32Array[] {
  const numChannels = channels.length;
  if (numChannels === 0) return [];

  const maxLen = channels[0]?.length || 0;
  const start = Math.max(0, Math.min(maxLen, loopStart));
  const end = Math.max(start, Math.min(maxLen, loopEnd));
  const rawLoopLen = end - start;
  const cf = Math.min(Math.floor(rawLoopLen / 2), Math.max(0, crossfadeSamples));

  // Result length is rawLoopLen - cf
  const outLen = rawLoopLen - cf;
  if (outLen <= 0) return channels.map((ch) => ch.slice(start, end));

  const out: Float32Array[] = [];

  for (let ch = 0; ch < numChannels; ch++) {
    const src = channels[ch];
    const dest = new Float32Array(outLen);

    // Copy middle unaffected portion
    for (let i = cf; i < outLen; i++) {
      dest[i] = src[start + i];
    }

    // Blend seam over the first cf samples
    for (let i = 0; i < cf; i++) {
      const t = i / cf;
      let wHead = t;
      let wTail = 1 - t;

      if (curve === 'equalPower') {
        wHead = Math.sin((t * Math.PI) / 2);
        wTail = Math.cos((t * Math.PI) / 2);
      }

      const headSample = src[start + i];
      const tailSample = src[end - cf + i];

      dest[i] = headSample * wHead + tailSample * wTail;
    }

    out.push(dest);
  }

  return out;
}


/**
 * Generates a clean synthetic ambient chord / arpeggio loop for demonstration.
 */
export function generateSampleAudioBuffer(
  sampleRate = 44100,
  durationSec = 4.0,
): Float32Array[] {
  const totalSamples = Math.floor(sampleRate * durationSec);
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);

  // Frequencies for an ethereal minor chord (A3, C4, E4, G4)
  const freqs = [220.0, 261.63, 329.63, 392.0];

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    let sumL = 0;
    let sumR = 0;

    freqs.forEach((f, idx) => {
      // Arpeggiate slightly
      const lfo = Math.sin(2 * Math.PI * 0.5 * t + idx);
      const wave = Math.sin(2 * Math.PI * f * t) * (0.15 + 0.05 * lfo);
      // Pan each note
      const pan = (idx - 1.5) / 1.5; // -1 to 1
      sumL += wave * (1 - pan * 0.5);
      sumR += wave * (1 + pan * 0.5);
    });

    left[i] = sumL * 0.8;
    right[i] = sumR * 0.8;
  }

  return [left, right];
}
