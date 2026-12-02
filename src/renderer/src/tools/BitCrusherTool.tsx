import { createSignal, createEffect, onMount, onCleanup } from 'solid-js';
import {
  processBitCrush,
  generateSampleZapAudio,
  BITCRUSH_PRESETS,
  DEFAULT_BITCRUSH_PARAMS,
  BitCrushParams,
} from '../lib/bitCrusher';
import { encodeWavBlob } from '../lib/audioLooper';
import { Button } from '../components/ui/Button';
import { Slider } from '../components/ui/Slider';
import { WorkstationPanel } from '../components/workstation/WorkstationPanel';

export interface ToolProps {
  onRegisterCanvas?: (canvas: HTMLCanvasElement | null) => void;
  onSetStatus?: (status: string) => void;
  onSetResolution?: (res: string) => void;
}

export function BitCrusherTool(props: ToolProps) {
  let scopeCanvasRef: HTMLCanvasElement | undefined;
  let audioContext: AudioContext | null = null;
  let activeSource: AudioBufferSourceNode | null = null;

  const [rawChannels, setRawChannels] = createSignal<Float32Array[]>([]);
  const [sampleRate, setSampleRate] = createSignal<number>(44100);
  const [params, setParams] = createSignal<BitCrushParams>({ ...DEFAULT_BITCRUSH_PARAMS });
  const [isPlaying, setIsPlaying] = createSignal<boolean>(false);
  const [auditionMode, setAuditionMode] = createSignal<'crushed' | 'clean'>('crushed');

  onMount(() => {
    const zap = generateSampleZapAudio(44100);
    setRawChannels(zap);
    setSampleRate(44100);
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

  const playAudio = (mode: 'crushed' | 'clean') => {
    stopAudio();
    const raw = rawChannels();
    if (raw.length === 0) return;

    const ctx = getAudioContext();
    const sr = sampleRate();
    setAuditionMode(mode);

    const ch = mode === 'crushed' ? processBitCrush(raw, params()) : raw;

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
    props.onSetStatus?.(`PLAYING ${mode.toUpperCase()} SOUND`);
  };

  const drawScope = () => {
    const canvas = scopeCanvasRef;
    const raw = rawChannels();
    if (!canvas || raw.length === 0) return;

    const crushed = processBitCrush(raw, params());
    const rawCh = raw[0];
    const crushCh = crushed[0];

    const w = canvas.width;
    const h = canvas.height;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#161719';
    ctx.fillRect(0, 0, w, h);

    // Center grid
    ctx.strokeStyle = '#26282b';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    // 1. Draw Clean Waveform (Ghost Dim Gray)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    const step = Math.max(1, Math.floor(rawCh.length / w));

    for (let x = 0; x < w; x++) {
      const idx = x * step;
      const val = rawCh[idx] || 0;
      const y = (1 - val) * 0.5 * h;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // 2. Draw Crushed Waveform (Step / Staircase Orange Accent)
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.8;
    ctx.beginPath();

    for (let x = 0; x < w; x++) {
      const idx = x * step;
      const val = crushCh[idx] || 0;
      const y = (1 - val) * 0.5 * h;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    props.onRegisterCanvas?.(canvas);
    props.onSetResolution?.(`${params().bitDepth}-bit / ${Math.round(sampleRate() / params().downsampleFactor)} Hz`);
  };

  createEffect(() => {
    rawChannels();
    params();
    drawScope();
  });

  const applyPreset = (p: BitCrushParams) => {
    setParams({ ...p });
  };

  const handleFileUpload = async (file: File) => {
    const arrayBuffer = await file.arrayBuffer();
    const ctx = getAudioContext();
    const decoded = await ctx.decodeAudioData(arrayBuffer);

    const channels: Float32Array[] = [];
    for (let c = 0; c < decoded.numberOfChannels; c++) {
      channels.push(new Float32Array(decoded.getChannelData(c)));
    }

    setSampleRate(decoded.sampleRate);
    setRawChannels(channels);
    props.onSetStatus?.(`LOADED ${file.name}`);
  };

  const exportWav = () => {
    const raw = rawChannels();
    if (raw.length === 0) return;

    props.onSetStatus?.('CRUSHING BIT BUFFER...');
    const crushed = processBitCrush(raw, params());
    const blob = encodeWavBlob(crushed, sampleRate(), 16);

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bitcrushed_${params().bitDepth}bit_${params().downsampleFactor}x.wav`;
    a.click();
    URL.revokeObjectURL(url);
    props.onSetStatus?.('EXPORTED CRUSHED WAV');
  };

  return (
    <div class="flex-1 flex min-h-0 min-w-0 overflow-hidden bg-[#2b2d30]">
      {/* Viewport */}
      <div class="flex-1 flex flex-col items-center justify-center p-6 pb-16 min-w-0 min-h-0 overflow-auto dcc-scroll relative">
        <div class="relative w-full max-w-4xl p-4 bg-[#1e2022] border border-[#1c1d1f] rounded-[4px] shadow-inner flex flex-col gap-3">
          <canvas
            ref={(el) => {
              if (el) {
                el.width = 800;
                el.height = 220;
              }
              scopeCanvasRef = el;
              props.onRegisterCanvas?.(el);
            }}
            class="w-full h-56 object-fill shadow-md rounded-[2px]"
          />

          <div class="flex items-center justify-between text-[11px] font-mono text-[#8b949e]">
            <div class="flex items-center gap-2">
              <span class="w-2.5 h-2.5 rounded-full bg-[#f59e0b] inline-block" />
              <span class="text-white font-bold">CRUSHED OUTPUT (QUANTIZED STAIRS)</span>
            </div>
            <div class="flex items-center gap-2">
              <span class="w-2.5 h-2.5 rounded-full bg-white/30 inline-block" />
              <span>ORIGINAL DRY WAVEFORM</span>
            </div>
          </div>
        </div>

        {/* Viewport Action Bar */}
        <div class="absolute bottom-4 flex items-center gap-2 bg-[#26282b]/90 backdrop-blur-xs border border-[#1c1d1f] p-1.5 rounded-[4px] shadow-lg">
          <Button
            size="xs"
            variant={isPlaying() && auditionMode() === 'crushed' ? 'danger' : 'accent'}
            onClick={() => (isPlaying() ? stopAudio() : playAudio('crushed'))}
          >
            {isPlaying() && auditionMode() === 'crushed' ? '■ STOP' : '▶ PLAY'}
          </Button>

          <Button
            size="xs"
            variant={isPlaying() && auditionMode() === 'clean' ? 'danger' : 'default'}
            onClick={() => (isPlaying() ? stopAudio() : playAudio('clean'))}
          >
            {isPlaying() && auditionMode() === 'clean' ? '■ STOP' : 'PLAY ORIGINAL'}
          </Button>

          <div class="h-4 w-px bg-[#1c1d1f]" />

          <Button size="xs" variant="primary" onClick={exportWav}>
            EXPORT
          </Button>
        </div>
      </div>

      {/* Controls Panel */}
      <div class="w-96 shrink-0 min-h-0 bg-[#26282b] border-l border-[#1c1d1f] flex flex-col overflow-y-auto dcc-scroll p-3 gap-3">
        <WorkstationPanel title="AUDIO SOURCE" badge="INPUT">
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
            <Button
              size="xs"
              variant="outline"
              onClick={() => setRawChannels(generateSampleZapAudio(44100))}
            >
              LOAD RETRO SYNTH ZAP
            </Button>
          </div>
        </WorkstationPanel>

        <WorkstationPanel title="RETRO HARDWARE PRESETS" badge="PRESETS">
          <div class="grid grid-cols-1 gap-1">
            {BITCRUSH_PRESETS.map((p) => (
              <Button size="xs" variant="outline" onClick={() => applyPreset(p.params)}>
                {p.name}
              </Button>
            ))}
          </div>
        </WorkstationPanel>

        <WorkstationPanel title="QUANTIZATION & DOWNSAMPLING" badge="DSP">
          <Slider
            label="Bit Depth Reduction"
            value={params().bitDepth}
            min={1}
            max={16}
            unit=" bits"
            onChange={(val) => setParams((p) => ({ ...p, bitDepth: val }))}
          />
          <Slider
            label="Sample Downsample Factor"
            value={params().downsampleFactor}
            min={1}
            max={64}
            unit="x"
            onChange={(val) => setParams((p) => ({ ...p, downsampleFactor: val }))}
          />
          <Slider
            label="Pre-Gain Drive (Saturation)"
            value={params().drive}
            min={1.0}
            max={8.0}
            step={0.1}
            unit="x"
            onChange={(val) => setParams((p) => ({ ...p, drive: val }))}
          />
          <Slider
            label="Wet / Dry Mix"
            value={params().wetDry * 100}
            min={0}
            max={100}
            unit="%"
            onChange={(val) => setParams((p) => ({ ...p, wetDry: val / 100 }))}
          />
          <Slider
            label="DAC Clock Jitter"
            value={params().jitter * 100}
            min={0}
            max={50}
            unit="%"
            onChange={(val) => setParams((p) => ({ ...p, jitter: val / 100 }))}
          />
        </WorkstationPanel>
      </div>
    </div>
  );
}
