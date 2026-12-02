import { createSignal, createEffect, onMount, onCleanup } from 'solid-js';
import {
  AudioCleanupOptions,
  DEFAULT_AUDIO_CLEANUP,
  generateSamplePaddedHit,
  processAudioCleanup,
} from '../lib/audioCleanup';
import { encodeWavBlob } from '../lib/audioLooper';
import { Button } from '../components/ui/Button';
import { Slider } from '../components/ui/Slider';
import { Checkbox } from '../components/ui/Checkbox';
import { WorkstationPanel } from '../components/workstation/WorkstationPanel';

export interface ToolProps {
  onRegisterCanvas?: (canvas: HTMLCanvasElement | null) => void;
  onSetStatus?: (status: string) => void;
  onSetResolution?: (res: string) => void;
}

export function AudioCleanupTool(props: ToolProps) {
  let waveformCanvasRef: HTMLCanvasElement | undefined;
  let audioContext: AudioContext | null = null;
  let activeSourceNode: AudioBufferSourceNode | null = null;

  const [audioChannels, setAudioChannels] = createSignal<Float32Array[]>([]);
  const [sampleRate, setSampleRate] = createSignal<number>(44100);
  const [fileName, setFileName] = createSignal<string>('sample_padded_hit.wav');
  const [isPlaying, setIsPlaying] = createSignal<boolean>(false);
  const [options, setOptions] = createSignal<AudioCleanupOptions>({
    ...DEFAULT_AUDIO_CLEANUP,
  });

  const loadSample = () => {
    const sr = 44100;
    setSampleRate(sr);
    setAudioChannels(generateSamplePaddedHit(sr));
    setFileName('sample_padded_hit.wav');
  };

  onMount(() => {
    loadSample();
  });

  onCleanup(() => {
    stopAudio();
    if (audioContext && audioContext.state !== 'closed') {
      void audioContext.close();
    }
  });

  const getAudioContext = () => {
    if (!audioContext || audioContext.state === 'closed') {
      audioContext = new (
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      )();
    }
    if (audioContext.state === 'suspended') {
      void audioContext.resume();
    }
    return audioContext;
  };

  const stopAudio = () => {
    if (activeSourceNode) {
      try {
        activeSourceNode.stop();
        activeSourceNode.disconnect();
      } catch {
        // Ignored
      }
      activeSourceNode = null;
    }
    setIsPlaying(false);
  };

  const processedResult = () => {
    const ch = audioChannels();
    if (ch.length === 0) return null;
    return processAudioCleanup(ch, sampleRate(), options());
  };

  const playBuffer = (mode: 'cleaned' | 'original') => {
    stopAudio();
    const raw = audioChannels();
    if (raw.length === 0) return;
    const ch = mode === 'original' ? raw : (processedResult()?.channels ?? raw);
    if (ch.length === 0 || ch[0].length === 0) return;

    const ctx = getAudioContext();
    const sr = sampleRate();
    const buffer = ctx.createBuffer(ch.length, ch[0].length, sr);
    for (let i = 0; i < ch.length; i++) {
      buffer.copyToChannel(new Float32Array(ch[i]), i);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.onended = () => {
      if (activeSourceNode === source) setIsPlaying(false);
    };
    source.start(0);
    activeSourceNode = source;
    setIsPlaying(true);
  };

  const handleFileUpload = async (file: File) => {
    stopAudio();
    try {
      const arrayBuffer = await file.arrayBuffer();
      const ctx = getAudioContext();
      const decoded = await ctx.decodeAudioData(arrayBuffer);
      const channels: Float32Array[] = [];
      for (let i = 0; i < decoded.numberOfChannels; i++) {
        channels.push(new Float32Array(decoded.getChannelData(i)));
      }
      setSampleRate(decoded.sampleRate);
      setAudioChannels(channels);
      setFileName(file.name);
      props.onSetStatus?.(`LOADED: ${file.name}`);
    } catch (err) {
      console.error(err);
      props.onSetStatus?.('ERROR DECODING AUDIO FILE');
    }
  };

  const handleExport = () => {
    const res = processedResult();
    if (!res || res.channels.length === 0) return;
    const wavBlob = encodeWavBlob(res.channels, sampleRate(), 16);
    const url = URL.createObjectURL(wavBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clean_${fileName().replace(/\.[^.]+$/, '')}.wav`;
    a.click();
    URL.revokeObjectURL(url);
    props.onSetStatus?.('EXPORTED CLEANED WAV');
  };

  const drawWaveform = () => {
    const canvas = waveformCanvasRef;
    const raw = audioChannels();
    const res = processedResult();
    if (!canvas || raw.length === 0 || !res) return;

    const w = canvas.width;
    const h = canvas.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#141517';
    ctx.fillRect(0, 0, w, h);

    // Center line
    ctx.strokeStyle = '#26282b';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    const orig = raw[0];
    const origLen = orig.length;
    if (origLen === 0) return;

    // Highlight kept vs trimmed regions on original timeline
    const startX = Math.floor((res.startSample / origLen) * w);
    const endX = Math.ceil((res.endSample / origLen) * w);
    ctx.fillStyle = 'rgba(239, 68, 68, 0.12)';
    if (startX > 0) ctx.fillRect(0, 0, startX, h);
    if (endX < w) ctx.fillRect(endX, 0, w - endX, h);

    // Original ghost waveform
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const step = Math.max(1, Math.floor(origLen / w));
    for (let x = 0; x < w; x++) {
      const s = Math.floor((x / w) * origLen);
      let min = 1;
      let max = -1;
      for (let k = 0; k < step && s + k < origLen; k++) {
        const v = orig[s + k];
        if (v < min) min = v;
        if (v > max) max = v;
      }
      ctx.moveTo(x, (0.5 - max * 0.45) * h);
      ctx.lineTo(x, (0.5 - min * 0.45) * h);
    }
    ctx.stroke();

    // Cleaned result waveform stretched inside [startX, endX] (or full width if not trimmed)
    const cleaned = res.channels[0];
    const cleanLen = cleaned.length;
    const spanW = Math.max(1, endX - startX);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    for (let lx = 0; lx < spanW; lx++) {
      const x = startX + lx;
      const s = Math.floor((lx / spanW) * cleanLen);
      let min = 1;
      let max = -1;
      const cStep = Math.max(1, Math.floor(cleanLen / spanW));
      for (let k = 0; k < cStep && s + k < cleanLen; k++) {
        const v = cleaned[s + k];
        if (v < min) min = v;
        if (v > max) max = v;
      }
      ctx.moveTo(x, (0.5 - max * 0.45) * h);
      ctx.lineTo(x, (0.5 - min * 0.45) * h);
    }
    ctx.stroke();

    // Trim markers
    ctx.strokeStyle = '#0e70c0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(startX + 0.5, 0);
    ctx.lineTo(startX + 0.5, h);
    ctx.moveTo(endX - 0.5, 0);
    ctx.lineTo(endX - 0.5, h);
    ctx.stroke();

    props.onSetResolution?.(`${sampleRate()}Hz / ${res.channels.length}CH`);
    props.onRegisterCanvas?.(canvas);
  };

  createEffect(() => {
    audioChannels();
    options();
    drawWaveform();
  });

  const origDurationMs = () =>
    Math.round(((audioChannels()[0]?.length ?? 0) / sampleRate()) * 1000);
  const cleanDurationMs = () =>
    Math.round(((processedResult()?.channels[0]?.length ?? 0) / sampleRate()) * 1000);

  return (
    <div class="flex-1 flex min-h-0 min-w-0 overflow-hidden bg-[#2b2d30]">
      {/* Viewport */}
      <div class="flex-1 flex flex-col items-center justify-center p-6 pb-16 min-w-0 min-h-0 overflow-auto dcc-scroll relative">
        <div class="relative w-full max-w-4xl p-4 bg-[#1e2022] border border-[#1c1d1f] rounded-[4px] shadow-inner flex flex-col gap-3">
          <canvas
            ref={(el) => {
              if (el) {
                el.width = 800;
                el.height = 240;
              }
              waveformCanvasRef = el;
              drawWaveform();
            }}
            class="w-full h-60 bg-[#141517] rounded-[2px] border border-[#1c1d1f]"
          />

          <div class="grid grid-cols-3 gap-2 font-mono text-[11px] bg-[#141517] p-2.5 rounded-[2px] border border-[#2c2c2c]">
            <div>
              <span class="text-[#8b949e] block text-[9px]">DURATION (ORIG → CLEAN)</span>
              <span class="text-white">{origDurationMs()} ms → {cleanDurationMs()} ms</span>
            </div>
            <div>
              <span class="text-[#8b949e] block text-[9px]">PEAK LEVEL (IN → OUT)</span>
              <span class="text-[#38bdf8]">
                {(processedResult()?.inputPeakDb ?? -140).toFixed(1)} dB →{' '}
                {(processedResult()?.outputPeakDb ?? -140).toFixed(1)} dB
              </span>
            </div>
            <div>
              <span class="text-[#8b949e] block text-[9px]">SOURCE CLIP</span>
              <span class="text-[#cbd5e1] truncate block">{fileName()}</span>
            </div>
          </div>
        </div>

        {/* Bottom Action Bar */}
        <div class="absolute bottom-4 flex items-center gap-2 bg-[#26282b]/90 backdrop-blur-xs border border-[#1c1d1f] p-1.5 rounded-[4px] shadow-lg">
          <Button
            size="xs"
            variant={isPlaying() ? 'danger' : 'accent'}
            onClick={() => (isPlaying() ? stopAudio() : playBuffer('cleaned'))}
          >
            {isPlaying() ? 'STOP' : 'Play'}
          </Button>
          <Button size="xs" variant="default" onClick={() => playBuffer('original')}>
            Play Original
          </Button>
          <div class="h-4 w-px bg-[#1c1d1f]" />
          <Button size="xs" variant="primary" onClick={handleExport}>
            Export
          </Button>
        </div>
      </div>

      {/* Right Controls Sidebar */}
      <div class="w-96 shrink-0 min-h-0 bg-[#26282b] border-l border-[#1c1d1f] flex flex-col overflow-y-auto dcc-scroll p-3 gap-3">
        <WorkstationPanel title="AUDIO INPUT" badge="SOURCE">
          <div class="flex flex-col gap-2">
            <label class="flex items-center justify-center h-7 px-3 text-[11px] bg-[#383b40] hover:bg-[#444850] text-[#f0f3f6] border border-[#1c1d1f] rounded-[3px] cursor-pointer">
              <span>IMPORT AUDIO FILE...</span>
              <input
                type="file"
                accept="audio/*"
                class="sr-only"
                onChange={(e) => {
                  const f = e.currentTarget.files?.[0];
                  if (f) void handleFileUpload(f);
                }}
              />
            </label>
            <Button size="xs" variant="outline" onClick={loadSample}>
              LOAD SAMPLE PADDED HIT
            </Button>
          </div>
        </WorkstationPanel>

        <WorkstationPanel title="SILENCE AUTO-TRIM" badge="TRIM">
          <Checkbox
            label="Auto-Trim Leading & Trailing Silence"
            checked={options().autoTrim}
            onChange={(c) => setOptions((o) => ({ ...o, autoTrim: c }))}
          />
          <Slider
            label="Silence Threshold"
            value={options().silenceThresholdDb}
            min={-80}
            max={-10}
            unit=" dB"
            disabled={!options().autoTrim}
            onChange={(val) => setOptions((o) => ({ ...o, silenceThresholdDb: val }))}
          />
          <Slider
            label="Safety Pad"
            value={options().padMs}
            min={0}
            max={100}
            unit=" ms"
            disabled={!options().autoTrim}
            onChange={(val) => setOptions((o) => ({ ...o, padMs: val }))}
          />
        </WorkstationPanel>

        <WorkstationPanel title="NORMALIZE & DC OFFSET" badge="GAIN">
          <Checkbox
            label="Normalize Peak Level"
            checked={options().normalize}
            onChange={(c) => setOptions((o) => ({ ...o, normalize: c }))}
          />
          <Slider
            label="Target Peak Ceiling"
            value={options().targetPeakDb}
            min={-12}
            max={0}
            step={0.5}
            unit=" dB"
            disabled={!options().normalize}
            onChange={(val) => setOptions((o) => ({ ...o, targetPeakDb: val }))}
          />
          <Checkbox
            label="Remove DC Offset"
            checked={options().removeDcOffset}
            onChange={(c) => setOptions((o) => ({ ...o, removeDcOffset: c }))}
          />
        </WorkstationPanel>

        <WorkstationPanel title="FADES & CHANNELS" badge="DSP">
          <Slider
            label="Fade In"
            value={options().fadeInMs}
            min={0}
            max={200}
            unit=" ms"
            onChange={(val) => setOptions((o) => ({ ...o, fadeInMs: val }))}
          />
          <Slider
            label="Fade Out"
            value={options().fadeOutMs}
            min={0}
            max={500}
            unit=" ms"
            onChange={(val) => setOptions((o) => ({ ...o, fadeOutMs: val }))}
          />
          <div class="grid grid-cols-2 gap-2 pt-1">
            <Checkbox
              label="Reverse Clip"
              checked={options().reverse}
              onChange={(c) => setOptions((o) => ({ ...o, reverse: c }))}
            />
            <Checkbox
              label="Mono Downmix"
              checked={options().mono}
              onChange={(c) => setOptions((o) => ({ ...o, mono: c }))}
            />
          </div>
          <Button
            size="xs"
            variant="outline"
            onClick={() => setOptions({ ...DEFAULT_AUDIO_CLEANUP })}
          >
            RESET DEFAULTS
          </Button>
        </WorkstationPanel>
      </div>
    </div>
  );
}
