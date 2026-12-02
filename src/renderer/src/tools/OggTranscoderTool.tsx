import { createSignal, createEffect, onMount, onCleanup } from 'solid-js';
import {
  transcodeAudioBuffer,
  calculateAudioStats,
  exportTranscodedAudio,
  TranscodeOptions,
} from '../lib/audioTranscode';
import { generateSampleAudioBuffer } from '../lib/audioLooper';
import { Button } from '../components/ui/Button';
import { Select } from '../components/ui/Select';
import { WorkstationPanel } from '../components/workstation/WorkstationPanel';

export interface ToolProps {
  onRegisterCanvas?: (canvas: HTMLCanvasElement | null) => void;
  onSetStatus?: (status: string) => void;
  onSetResolution?: (res: string) => void;
}

export function OggTranscoderTool(props: ToolProps) {
  let waveformCanvasRef: HTMLCanvasElement | undefined;
  let audioContext: AudioContext | null = null;
  let activeSource: AudioBufferSourceNode | null = null;

  const [rawChannels, setRawChannels] = createSignal<Float32Array[]>([]);
  const [rawSampleRate, setRawSampleRate] = createSignal<number>(44100);
  const [fileName, setFileName] = createSignal<string>('sample_music.wav');

  const [options, setOptions] = createSignal<TranscodeOptions>({
    targetSampleRate: 22050,
    channels: 'mono',
    bitDepth: 16,
    format: 'ogg',
  });

  const [isPlaying, setIsPlaying] = createSignal<boolean>(false);
  const [playMode, setPlayMode] = createSignal<'transcoded' | 'original'>('transcoded');

  onMount(() => {
    const sr = 44100;
    const channels = generateSampleAudioBuffer(sr, 3.5);
    setRawSampleRate(sr);
    setRawChannels(channels);
  });

  onCleanup(() => {
    stopAudio();
    if (audioContext && audioContext.state !== 'closed') {
      audioContext.close();
    }
  });

  const getAudioContext = () => {
    if (!audioContext || audioContext.state === 'closed') {
      audioContext = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    }
    if (audioContext.state === 'suspended') {
      audioContext.resume();
    }
    return audioContext;
  };

  const stopAudio = () => {
    if (activeSource) {
      try {
        activeSource.stop();
        activeSource.disconnect();
      } catch {
        // Ignored
      }
      activeSource = null;
    }
    setIsPlaying(false);
  };

  const playCurrentAudio = (mode: 'transcoded' | 'original') => {
    stopAudio();
    const raw = rawChannels();
    if (raw.length === 0) return;

    const ctx = getAudioContext();
    setPlayMode(mode);

    let ch = raw;
    let sr = rawSampleRate();

    if (mode === 'transcoded') {
      const res = transcodeAudioBuffer(raw, sr, options());
      ch = res.channels;
      sr = res.sampleRate;
    }

    const buf = ctx.createBuffer(ch.length, ch[0].length, sr);
    for (let c = 0; c < ch.length; c++) {
      buf.getChannelData(c).set(ch[c]);
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.onended = () => setIsPlaying(false);
    src.start();
    activeSource = src;
    setIsPlaying(true);
    props.onSetStatus?.(`PLAYING ${mode.toUpperCase()} AUDIO`);
  };

  const drawWaveform = () => {
    const canvas = waveformCanvasRef;
    const raw = rawChannels();
    if (!canvas || raw.length === 0) return;

    const transcoded = transcodeAudioBuffer(raw, rawSampleRate(), options());
    const ch = transcoded.channels[0];
    const w = canvas.width;
    const h = canvas.height;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#161719';
    ctx.fillRect(0, 0, w, h);

    // Center line
    ctx.strokeStyle = '#26282b';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    // Render waveform
    ctx.strokeStyle = '#007acc';
    ctx.lineWidth = 1.5;
    ctx.beginPath();

    const step = Math.max(1, Math.floor(ch.length / w));
    for (let x = 0; x < w; x++) {
      const idx = x * step;
      let min = 1.0;
      let max = -1.0;

      for (let j = 0; j < step; j++) {
        const val = ch[idx + j] || 0;
        if (val < min) min = val;
        if (val > max) max = val;
      }

      const yTop = (1 - max) * 0.5 * h;
      const yBottom = (1 - min) * 0.5 * h;

      ctx.moveTo(x, yTop);
      ctx.lineTo(x, Math.max(yTop + 1, yBottom));
    }
    ctx.stroke();

    props.onRegisterCanvas?.(canvas);
    props.onSetResolution?.(`${transcoded.sampleRate} Hz`);
  };

  createEffect(() => {
    rawChannels();
    rawSampleRate();
    options();
    drawWaveform();
  });

  const handleFileUpload = async (file: File) => {
    setFileName(file.name);
    const arrayBuffer = await file.arrayBuffer();
    const ctx = getAudioContext();
    const decoded = await ctx.decodeAudioData(arrayBuffer);

    const channels: Float32Array[] = [];
    for (let c = 0; c < decoded.numberOfChannels; c++) {
      channels.push(new Float32Array(decoded.getChannelData(c)));
    }

    setRawSampleRate(decoded.sampleRate);
    setRawChannels(channels);
    props.onSetStatus?.(`IMPORTED ${file.name}`);
  };

  const handleExport = async () => {
    const raw = rawChannels();
    if (raw.length === 0) return;

    props.onSetStatus?.('TRANSCODING AUDIO STREAM...');
    const transcoded = transcodeAudioBuffer(raw, rawSampleRate(), options());
    const { blob, filename } = await exportTranscodedAudio(
      transcoded.channels,
      transcoded.sampleRate,
      options(),
    );

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    props.onSetStatus?.(`EXPORTED ${filename}`);
  };

  const stats = () => {
    const raw = rawChannels();
    if (raw.length === 0) {
      return { durationSec: 0, uncompressedBytes: 0, estimatedOutputBytes: 0, bitrateKbps: 0 };
    }
    const transcoded = transcodeAudioBuffer(raw, rawSampleRate(), options());
    return calculateAudioStats(
      transcoded.channels[0].length,
      transcoded.sampleRate,
      transcoded.channels.length,
      options().bitDepth,
      options().format,
    );
  };

  return (
    <div class="flex-1 flex min-h-0 min-w-0 overflow-hidden bg-[#2b2d30]">
      {/* Waveform Viewport */}
      <div class="flex-1 flex flex-col items-center justify-center p-6 pb-16 min-w-0 min-h-0 overflow-auto dcc-scroll relative">
        <div class="relative w-full max-w-4xl p-4 bg-[#1e2022] border border-[#1c1d1f] rounded-[4px] shadow-inner flex flex-col gap-3">
          <canvas
            ref={(el) => {
              if (el) {
                el.width = 800;
                el.height = 200;
              }
              waveformCanvasRef = el;
              props.onRegisterCanvas?.(el);
            }}
            class="w-full h-52 object-fill shadow-md rounded-[2px]"
          />

          {/* Telemetry Stat Cards */}
          <div class="grid grid-cols-4 gap-2 font-mono text-[11px]">
            <div class="p-2 bg-[#26282b] border border-[#1c1d1f] rounded-[3px]">
              <div class="text-[#8b949e] text-[9px] uppercase">ORIGINAL RAW SIZE</div>
              <div class="text-white font-bold text-[13px]">
                {((rawChannels()[0]?.length || 0) * (rawChannels().length || 1) * 2 / 1024).toFixed(1)} KB
              </div>
              <div class="text-[#8b949e] text-[9px]">{rawSampleRate()} Hz / {rawChannels().length}ch</div>
            </div>

            <div class="p-2 bg-[#26282b] border border-[#1c1d1f] rounded-[3px]">
              <div class="text-[#8b949e] text-[9px] uppercase">TRANSCODED SIZE</div>
              <div class="text-[#22c55e] font-bold text-[13px]">
                {(stats().estimatedOutputBytes / 1024).toFixed(1)} KB
              </div>
              <div class="text-[#8b949e] text-[9px]">{stats().bitrateKbps} kbps</div>
            </div>

            <div class="p-2 bg-[#26282b] border border-[#1c1d1f] rounded-[3px]">
              <div class="text-[#8b949e] text-[9px] uppercase">VRAM / DISK SAVINGS</div>
              <div class="text-[#007acc] font-bold text-[13px]">
                {(
                  (1 -
                    stats().estimatedOutputBytes /
                      Math.max(1, (rawChannels()[0]?.length || 1) * (rawChannels().length || 1) * 2)) *
                  100
                ).toFixed(1)}
                %
              </div>
              <div class="text-[#8b949e] text-[9px]">Compression Ratio</div>
            </div>

            <div class="p-2 bg-[#26282b] border border-[#1c1d1f] rounded-[3px]">
              <div class="text-[#8b949e] text-[9px] uppercase">CONTAINER FORMAT</div>
              <div class="text-white font-bold text-[13px] uppercase">{options().format}</div>
              <div class="text-[#8b949e] text-[9px]">{options().channels} / {options().bitDepth}-bit</div>
            </div>
          </div>
        </div>

        {/* Action Bar */}
        <div class="absolute bottom-4 flex items-center gap-2 bg-[#26282b]/90 backdrop-blur-xs border border-[#1c1d1f] p-1.5 rounded-[4px] shadow-lg">
          <Button
            size="xs"
            variant={isPlaying() && playMode() === 'transcoded' ? 'danger' : 'accent'}
            onClick={() => (isPlaying() ? stopAudio() : playCurrentAudio('transcoded'))}
          >
            {isPlaying() && playMode() === 'transcoded' ? '■ STOP' : '▶ PLAY'}
          </Button>

          <Button
            size="xs"
            variant={isPlaying() && playMode() === 'original' ? 'danger' : 'default'}
            onClick={() => (isPlaying() ? stopAudio() : playCurrentAudio('original'))}
          >
            {isPlaying() && playMode() === 'original' ? '■ STOP' : 'PLAY ORIGINAL'}
          </Button>

          <div class="h-4 w-px bg-[#1c1d1f]" />

          <Button size="xs" variant="primary" onClick={handleExport}>
            EXPORT
          </Button>
        </div>
      </div>

      {/* Controls Panel */}
      <div class="w-96 shrink-0 min-h-0 bg-[#26282b] border-l border-[#1c1d1f] flex flex-col overflow-y-auto dcc-scroll p-3 gap-3">
        <WorkstationPanel title="INPUT AUDIO" badge="SOURCE">
          <div class="flex flex-col gap-2">
            <label class="flex items-center justify-center h-7 px-3 text-[11px] bg-[#383b40] hover:bg-[#444850] text-[#f0f3f6] border border-[#1c1d1f] rounded-[3px] cursor-pointer">
              <span>UPLOAD AUDIO FILE...</span>
              <input
                type="file"
                accept="audio/*"
                class="sr-only"
                onChange={(e) => {
                  const f = e.currentTarget.files?.[0];
                  if (f) handleFileUpload(f);
                }}
              />
            </label>
            <div class="font-mono text-[10px] text-[#8b949e] truncate">
              Loaded: <span class="text-white">{fileName()}</span>
            </div>
          </div>
        </WorkstationPanel>

        <WorkstationPanel title="PRESETS" badge="QUICK SET">
          <div class="grid grid-cols-1 gap-1">
            <Button
              size="xs"
              variant="outline"
              onClick={() =>
                setOptions({ targetSampleRate: 22050, channels: 'mono', bitDepth: 16, format: 'wav' })
              }
            >
              Game SFX (22kHz 16-bit Mono WAV)
            </Button>
            <Button
              size="xs"
              variant="outline"
              onClick={() =>
                setOptions({ targetSampleRate: 44100, channels: 'stereo', bitDepth: 16, format: 'ogg' })
              }
            >
              Music Track (44kHz Stereo OGG)
            </Button>
            <Button
              size="xs"
              variant="outline"
              onClick={() =>
                setOptions({ targetSampleRate: 11025, channels: 'mono', bitDepth: 8, format: 'wav' })
              }
            >
              Retro Lo-Fi (11kHz 8-bit Mono WAV)
            </Button>
            <Button
              size="xs"
              variant="outline"
              onClick={() =>
                setOptions({ targetSampleRate: 48000, channels: 'stereo', bitDepth: 24, format: 'wav' })
              }
            >
              Master Audio (48kHz 24-bit WAV)
            </Button>
          </div>
        </WorkstationPanel>

        <WorkstationPanel title="TRANSCODE PARAMETERS" badge="DSP">
          <Select
            label="Target Sample Rate"
            value={options().targetSampleRate}
            options={[
              { label: '8,000 Hz (Telephone / Lo-Fi)', value: 8000 },
              { label: '11,025 Hz (Retro Arcade)', value: 11025 },
              { label: '22,050 Hz (Optimized Game SFX)', value: 22050 },
              { label: '32,000 Hz (Broadcast / Dialogue)', value: 32000 },
              { label: '44,100 Hz (Standard CD Quality)', value: 44100 },
              { label: '48,000 Hz (Production Studio Master)', value: 48000 },
            ]}
            onChange={(val) =>
              setOptions((o) => ({ ...o, targetSampleRate: parseInt(val, 10) }))
            }
          />

          <Select
            label="Channel Mode"
            value={options().channels}
            options={[
              { label: 'Mono Downmix (1 Channel)', value: 'mono' },
              { label: 'Stereo (2 Channels)', value: 'stereo' },
              { label: 'Preserve Input Layout', value: 'preserve' },
            ]}
            onChange={(val) =>
              setOptions((o) => ({ ...o, channels: val as 'mono' | 'stereo' | 'preserve' }))
            }
          />

          <Select
            label="Bit Depth Quantization"
            value={options().bitDepth}
            options={[
              { label: '8-bit Quantized PCM', value: 8 },
              { label: '16-bit Standard PCM', value: 16 },
              { label: '24-bit High Dynamic Range', value: 24 },
              { label: '32-bit Float', value: 32 },
            ]}
            onChange={(val) =>
              setOptions((o) => ({ ...o, bitDepth: parseInt(val, 10) as 8 | 16 | 24 | 32 }))
            }
          />

          <Select
            label="Target Container Format"
            value={options().format}
            options={[
              { label: 'OGG Vorbis / Opus Stream (.ogg)', value: 'ogg' },
              { label: 'Standard RIFF PCM (.wav)', value: 'wav' },
            ]}
            onChange={(val) => setOptions((o) => ({ ...o, format: val as 'wav' | 'ogg' }))}
          />
        </WorkstationPanel>
      </div>
    </div>
  );
}
