/**
 * Audio transcoding, resampling, and format conversion algorithms for OGG Transcoder.
 */

import { encodeWavBlob } from './audioLooper';

export interface TranscodeOptions {
  targetSampleRate: number; // e.g. 11025, 22050, 44100, 48000
  channels: 'mono' | 'stereo' | 'preserve';
  bitDepth: 8 | 16 | 24 | 32;
  format: 'wav' | 'ogg';
}

/**
 * Resamples a single channel Float32Array from srcRate to destRate using linear interpolation.
 */
export function resampleChannel(
  channel: Float32Array,
  srcRate: number,
  destRate: number,
): Float32Array {
  if (!srcRate || !destRate || channel.length === 0) return new Float32Array(0);
  if (srcRate === destRate) return new Float32Array(channel);

  const ratio = srcRate / destRate;
  const destLen = Math.max(1, Math.round(channel.length / ratio));
  const result = new Float32Array(destLen);

  for (let i = 0; i < destLen; i++) {
    const srcPos = i * ratio;
    const idx0 = Math.floor(srcPos);
    const idx1 = Math.min(channel.length - 1, idx0 + 1);
    const frac = srcPos - idx0;

    const s0 = channel[idx0] || 0;
    const s1 = channel[idx1] || 0;
    result[i] = s0 + (s1 - s0) * frac;
  }

  return result;
}

/**
 * Resamples and converts channel layouts for multi-channel audio.
 */
export function transcodeAudioBuffer(
  inputChannels: Float32Array[],
  srcSampleRate: number,
  options: TranscodeOptions,
): { channels: Float32Array[]; sampleRate: number } {
  if (inputChannels.length === 0) {
    return { channels: [], sampleRate: options.targetSampleRate };
  }
  let channels = inputChannels;

  // 1. Channel layout conversion
  if (options.channels === 'mono' && channels.length > 1) {
    // Downmix to mono
    const len = channels[0].length;
    const mono = new Float32Array(len);
    const numCh = channels.length;
    for (let i = 0; i < len; i++) {
      let sum = 0;
      for (let c = 0; c < numCh; c++) {
        sum += channels[c][i];
      }
      mono[i] = sum / numCh;
    }
    channels = [mono];
  } else if (options.channels === 'stereo' && channels.length === 1) {
    // Upmix to stereo
    channels = [new Float32Array(channels[0]), new Float32Array(channels[0])];
  }

  // 2. Resampling
  const resampledChannels = channels.map((ch) =>
    resampleChannel(ch, srcSampleRate, options.targetSampleRate),
  );

  // 3. Bit depth quantization (applied directly to float array if 8-bit)
  if (options.bitDepth === 8) {
    const step = 1 / 128;
    for (const ch of resampledChannels) {
      for (let i = 0; i < ch.length; i++) {
        ch[i] = Math.round(ch[i] / step) * step;
      }
    }
  }

  return {
    channels: resampledChannels,
    sampleRate: options.targetSampleRate,
  };
}

/**
 * Calculates audio statistics and estimated file size.
 */
export function calculateAudioStats(
  numSamples: number,
  sampleRate: number,
  numChannels: number,
  bitDepth: number,
  format: 'wav' | 'ogg',
): {
  durationSec: number;
  uncompressedBytes: number;
  estimatedOutputBytes: number;
  bitrateKbps: number;
} {
  const durationSec = sampleRate > 0 ? numSamples / sampleRate : 0;
  const bytesPerSample = bitDepth / 8;
  const uncompressedBytes = 44 + Math.round(numSamples * numChannels * bytesPerSample);

  let estimatedOutputBytes = uncompressedBytes;
  let bitrateKbps = Math.round((sampleRate * numChannels * bitDepth) / 1000);

  if (format === 'ogg') {
    // Vorbis/Opus compression ratio ~ 10:1 vs 16-bit uncompressed
    bitrateKbps = Math.min(192, Math.max(64, numChannels === 1 ? 96 : 160));
    estimatedOutputBytes = Math.round((bitrateKbps * 1000 * durationSec) / 8);
  }

  return {
    durationSec,
    uncompressedBytes,
    estimatedOutputBytes,
    bitrateKbps,
  };
}

/**
 * Exports transcoded audio as Blob (WAV or OGG/WebM).
 */
export async function exportTranscodedAudio(
  channels: Float32Array[],
  sampleRate: number,
  options: TranscodeOptions,
): Promise<{ blob: Blob; filename: string }> {
  if (options.format === 'wav') {
    const bitDepth = options.bitDepth === 8 ? 16 : options.bitDepth; // RIFF WAV PCM standard
    const blob = encodeWavBlob(channels, sampleRate, bitDepth as 16 | 24 | 32);
    return { blob, filename: `transcoded_${sampleRate}Hz_${options.channels}.wav` };
  }

  // For OGG / compressed format, encode via AudioContext / OfflineAudioContext or WAV fallback
  if (typeof window !== 'undefined' && 'MediaRecorder' in window) {
    try {
      // Create an AudioContext and stream to MediaRecorder
      const audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)({
        sampleRate,
      });
      const buffer = audioCtx.createBuffer(channels.length, channels[0].length, sampleRate);
      for (let c = 0; c < channels.length; c++) {
        buffer.getChannelData(c).set(channels[c]);
      }

      const dest = audioCtx.createMediaStreamDestination();
      const src = audioCtx.createBufferSource();
      src.buffer = buffer;
      src.connect(dest);

      const mimeType = MediaRecorder.isTypeSupported('audio/ogg; codecs=opus')
        ? 'audio/ogg; codecs=opus'
        : 'audio/webm; codecs=opus';

      const recorder = new MediaRecorder(dest.stream, { mimeType });
      const chunks: Blob[] = [];

      const recordPromise = new Promise<Blob>((resolve) => {
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunks.push(e.data);
        };
        recorder.onstop = () => {
          resolve(new Blob(chunks, { type: mimeType }));
          audioCtx.close();
        };
      });

      recorder.start();
      src.start();

      setTimeout(() => {
        src.stop();
        recorder.stop();
      }, (buffer.duration * 1000) + 100);

      const blob = await recordPromise;
      const ext = mimeType.includes('ogg') ? 'ogg' : 'webm';
      return { blob, filename: `transcoded_${sampleRate}Hz_${options.channels}.${ext}` };
    } catch {
      // Fallback to high quality WAV if MediaRecorder is unavailable or throws
      const blob = encodeWavBlob(channels, sampleRate, 16);
      return { blob, filename: `transcoded_${sampleRate}Hz_${options.channels}.wav` };
    }
  }

  const blob = encodeWavBlob(channels, sampleRate, 16);
  return { blob, filename: `transcoded_${sampleRate}Hz_${options.channels}.wav` };
}
