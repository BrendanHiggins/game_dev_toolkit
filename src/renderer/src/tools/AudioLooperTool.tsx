import { createSignal, createEffect, onMount, onCleanup } from 'solid-js';
import {
  findZeroCrossing,
  crossfadeLoopSeam,
  encodeWavBlob,
  generateSampleAudioBuffer,
} from '../lib/audioLooper';
import { Button } from '../components/ui/Button';
import { Slider } from '../components/ui/Slider';
import { Select } from '../components/ui/Select';
import { WorkstationPanel } from '../components/workstation/WorkstationPanel';

export interface ToolProps {
  onRegisterCanvas?: (canvas: HTMLCanvasElement | null) => void;
  onSetStatus?: (status: string) => void;
  onSetResolution?: (res: string) => void;
}

export function AudioLooperTool(props: ToolProps) {
  let waveformCanvasRef: HTMLCanvasElement | undefined;
  let audioContext: AudioContext | null = null;
  let activeSourceNode: AudioBufferSourceNode | null = null;

  const [audioChannels, setAudioChannels] = createSignal<Float32Array[]>([]);
  const [sampleRate, setSampleRate] = createSignal<number>(44100);
  const [isPlaying, setIsPlaying] = createSignal<boolean>(false);
  const [isLooping, setIsLooping] = createSignal<boolean>(true);

  // Markers in sample index
  const [loopStart, setLoopStart] = createSignal<number>(0);
  const [loopEnd, setLoopEnd] = createSignal<number>(44100 * 2);
  const [crossfadeMs, setCrossfadeMs] = createSignal<number>(50);
  const [crossfadeCurve, setCrossfadeCurve] = createSignal<'equalPower' | 'linear'>('equalPower');

  const totalSamples = () => audioChannels()[0]?.length || 1;
  const durationSec = () => totalSamples() / sampleRate();
  const loopDurationSec = () => Math.max(0, loopEnd() - loopStart()) / sampleRate();

  // Load synth sample loop on initial mount
  onMount(() => {
    const sr = 44100;
    const channels = generateSampleAudioBuffer(sr, 4.0);
    setSampleRate(sr);
    setAudioChannels(channels);
    setLoopStart(Math.floor(sr * 0.5));
    setLoopEnd(Math.floor(sr * 3.5));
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

  const playAudio = () => {
    stopAudio();
    const channels = audioChannels();
    if (channels.length === 0) return;

    const ctx = getAudioContext();
    const sr = sampleRate();

    // Prepare audio buffer for playback
    let playChannels = channels;
    let startOffset = loopStart() / sr;
    let endOffset = loopEnd() / sr;

    if (isLooping()) {
      // Create crossfaded seamless loop buffer
      const cfSamples = Math.round((crossfadeMs() / 1000) * sr);
      playChannels = crossfadeLoopSeam(channels, loopStart(), loopEnd(), cfSamples, crossfadeCurve());
      startOffset = 0;
      endOffset = playChannels[0].length / sr;
    }

    const buf = ctx.createBuffer(playChannels.length, playChannels[0].length, sr);
    for (let c = 0; c < playChannels.length; c++) {
      buf.getChannelData(c).set(playChannels[c]);
    }

    const source = ctx.createBufferSource();
    source.buffer = buf;
    source.loop = isLooping();
    if (isLooping()) {
      source.loopStart = 0;
      source.loopEnd = endOffset;
    }

    source.connect(ctx.destination);
    source.onended = () => {
      if (!isLooping()) setIsPlaying(false);
    };

    source.start(0, isLooping() ? 0 : startOffset);
    activeSourceNode = source;
    setIsPlaying(true);
    props.onSetStatus?.(isLooping() ? 'LOOPING PLAYBACK ACTIVE' : 'PLAYING AUDIO');
  };

  const snapStartZeroCrossing = () => {
    const ch = audioChannels()[0];
    if (!ch) return;
    const snapped = findZeroCrossing(ch, loopStart(), 800);
    setLoopStart(snapped);
    props.onSetStatus?.(`LOOP START SNAPPED TO ZERO CROSSING (${snapped})`);
  };

  const snapEndZeroCrossing = () => {
    const ch = audioChannels()[0];
    if (!ch) return;
    const snapped = findZeroCrossing(ch, loopEnd(), 800);
    setLoopEnd(snapped);
    props.onSetStatus?.(`LOOP END SNAPPED TO ZERO CROSSING (${snapped})`);
  };

  // Draw waveform with markers
  const drawWaveform = () => {
    const canvas = waveformCanvasRef;
    const channels = audioChannels();
    if (!canvas || channels.length === 0) return;

    const ch = channels[0];
    const w = canvas.width;
    const h = canvas.height;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#161719';
    ctx.fillRect(0, 0, w, h);

    // Center grid line
    ctx.strokeStyle = '#26282b';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    // Draw active loop region background
    const startX = (loopStart() / ch.length) * w;
    const endX = (loopEnd() / ch.length) * w;
    ctx.fillStyle = 'rgba(0, 122, 204, 0.15)';
    ctx.fillRect(startX, 0, Math.max(2, endX - startX), h);

    // Draw crossfade seam zone
    const cfSamples = Math.round((crossfadeMs() / 1000) * sampleRate());
    const cfW = (cfSamples / ch.length) * w;
    ctx.fillStyle = 'rgba(234, 179, 8, 0.2)';
    ctx.fillRect(startX, 0, cfW, h);
    ctx.fillRect(endX - cfW, 0, cfW, h);

    // Draw waveform peaks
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

    // Loop Start Marker (Green)
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(startX, 0);
    ctx.lineTo(startX, h);
    ctx.stroke();

    ctx.fillStyle = '#22c55e';
    ctx.font = '10px monospace';
    ctx.fillText('LOOP START', startX + 4, 14);

    // Loop End Marker (Red)
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(endX, 0);
    ctx.lineTo(endX, h);
    ctx.stroke();

    ctx.fillStyle = '#ef4444';
    ctx.font = '10px monospace';
    ctx.fillText('LOOP END', Math.max(4, endX - 60), 14);

    props.onRegisterCanvas?.(canvas);
    props.onSetResolution?.(`${w}x${h}`);
  };

  createEffect(() => {
    audioChannels();
    loopStart();
    loopEnd();
    crossfadeMs();
    drawWaveform();
  });

  const handleFileUpload = async (file: File) => {
    const arrayBuffer = await file.arrayBuffer();
    const ctx = getAudioContext();
    const decoded = await ctx.decodeAudioData(arrayBuffer);

    const channels: Float32Array[] = [];
    for (let c = 0; c < decoded.numberOfChannels; c++) {
      channels.push(new Float32Array(decoded.getChannelData(c)));
    }

    setSampleRate(decoded.sampleRate);
    setAudioChannels(channels);
    setLoopStart(0);
    setLoopEnd(channels[0].length);
    props.onSetStatus?.(`LOADED ${file.name}`);
  };

  const exportSeamlessWav = () => {
    const channels = audioChannels();
    if (channels.length === 0) return;

    const sr = sampleRate();
    const cfSamples = Math.round((crossfadeMs() / 1000) * sr);
    const seamlessChannels = crossfadeLoopSeam(
      channels,
      loopStart(),
      loopEnd(),
      cfSamples,
      crossfadeCurve(),
    );

    const blob = encodeWavBlob(seamlessChannels, sr, 16);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `seamless_loop_${sr}Hz.wav`;
    a.click();
    URL.revokeObjectURL(url);
    props.onSetStatus?.('EXPORTED SEAMLESS WAV');
  };

  return (
    <div class="flex-1 flex min-h-0 min-w-0 overflow-hidden bg-[#2b2d30]">
      {/* Waveform Viewport */}
      <div class="flex-1 flex flex-col items-center justify-center p-6 pb-16 min-w-0 min-h-0 overflow-auto dcc-scroll relative">
        <div class="relative w-full max-w-4xl p-3 bg-[#1e2022] border border-[#1c1d1f] rounded-[4px] shadow-inner flex flex-col gap-2">
          <canvas
            ref={(el) => {
              if (el) {
                el.width = 800;
                el.height = 240;
              }
              waveformCanvasRef = el;
              props.onRegisterCanvas?.(el);
            }}
            class="w-full h-60 object-fill shadow-md rounded-[2px]"
          />

          <div class="flex items-center justify-between text-[11px] font-mono text-[#8b949e] px-1">
            <span>START: {(loopStart() / sampleRate()).toFixed(3)}s</span>
            <span class="text-[#007acc] font-bold">
              LOOP DURATION: {loopDurationSec().toFixed(3)}s ({loopEnd() - loopStart()} samples)
            </span>
            <span>END: {(loopEnd() / sampleRate()).toFixed(3)}s</span>
          </div>
        </div>

        {/* Viewport Action Bar */}
        <div class="absolute bottom-4 flex items-center gap-2 bg-[#26282b]/90 backdrop-blur-xs border border-[#1c1d1f] p-1.5 rounded-[4px] shadow-lg">
          <Button
            size="xs"
            variant={isPlaying() ? 'danger' : 'accent'}
            onClick={() => (isPlaying() ? stopAudio() : playAudio())}
          >
            {isPlaying() ? '■ STOP' : '▶ PLAY'}
          </Button>

          <Button
            size="xs"
            variant={isLooping() ? 'accent' : 'default'}
            onClick={() => setIsLooping(!isLooping())}
          >
            {isLooping() ? 'LOOPING: ON' : 'LOOPING: OFF'}
          </Button>

          <div class="h-4 w-px bg-[#1c1d1f]" />

          <Button size="xs" variant="default" onClick={snapStartZeroCrossing}>
            SNAP START TO 0
          </Button>
          <Button size="xs" variant="default" onClick={snapEndZeroCrossing}>
            SNAP END TO 0
          </Button>

          <div class="h-4 w-px bg-[#1c1d1f]" />

          <Button size="xs" variant="primary" onClick={exportSeamlessWav}>
            EXPORT
          </Button>
        </div>
      </div>

      {/* Controls Panel */}
      <div class="w-96 shrink-0 min-h-0 bg-[#26282b] border-l border-[#1c1d1f] flex flex-col overflow-y-auto dcc-scroll p-3 gap-3">
        <WorkstationPanel title="AUDIO FILE SOURCE" badge="INPUT">
          <div class="flex flex-col gap-2">
            <label class="flex items-center justify-center h-7 px-3 text-[11px] bg-[#383b40] hover:bg-[#444850] text-[#f0f3f6] border border-[#1c1d1f] rounded-[3px] cursor-pointer">
              <span>UPLOAD AUDIO FILE (WAV/MP3/OGG)...</span>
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
              onClick={() => {
                const sr = 44100;
                setAudioChannels(generateSampleAudioBuffer(sr, 4.0));
                setSampleRate(sr);
                setLoopStart(Math.floor(sr * 0.5));
                setLoopEnd(Math.floor(sr * 3.5));
              }}
            >
              LOAD SYNTH AMBIENT LOOP
            </Button>
          </div>
        </WorkstationPanel>

        <WorkstationPanel title="LOOP BOUNDARIES" badge="SAMPLES">
          <Slider
            label="Loop Start Position"
            value={loopStart()}
            min={0}
            max={totalSamples() - 100}
            step={100}
            unit=" spl"
            onChange={(val) => setLoopStart(Math.min(val, loopEnd() - 100))}
          />
          <Slider
            label="Loop End Position"
            value={loopEnd()}
            min={100}
            max={totalSamples()}
            step={100}
            unit=" spl"
            onChange={(val) => setLoopEnd(Math.max(val, loopStart() + 100))}
          />
        </WorkstationPanel>

        <WorkstationPanel title="SEAM CROSSFADE BLEND" badge="DSP">
          <Slider
            label="Crossfade Duration"
            value={crossfadeMs()}
            min={0}
            max={500}
            unit="ms"
            onChange={(val) => setCrossfadeMs(val)}
          />
          <Select
            label="Crossfade Power Curve"
            value={crossfadeCurve()}
            options={[
              { label: 'Equal Power (Sine/Cosine)', value: 'equalPower' },
              { label: 'Linear Blend', value: 'linear' },
            ]}
            onChange={(val) => setCrossfadeCurve(val as 'equalPower' | 'linear')}
          />
          <div class="p-2 bg-[#1e2022] border border-[#1c1d1f] rounded-[3px] font-mono text-[10px] text-[#8b949e] leading-relaxed">
            Seam blending blends the trailing tail back into the beginning of the loop, completely eliminating pops and phase cancellation.
          </div>
        </WorkstationPanel>
      </div>
    </div>
  );
}
