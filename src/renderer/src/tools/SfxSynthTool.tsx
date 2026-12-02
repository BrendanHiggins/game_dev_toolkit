import { createSignal, createEffect, onCleanup } from 'solid-js';
import {
  SFX_PRESETS,
  SfxSynthParams,
  SfxWaveform,
  mutateSfxParams,
  synthesizeSfx,
} from '../lib/sfxSynth';
import { encodeWavBlob } from '../lib/audioLooper';
import { Button } from '../components/ui/Button';
import { Slider } from '../components/ui/Slider';
import { Select } from '../components/ui/Select';
import { WorkstationPanel } from '../components/workstation/WorkstationPanel';

export interface ToolProps {
  onRegisterCanvas?: (canvas: HTMLCanvasElement | null) => void;
  onSetStatus?: (status: string) => void;
  onSetResolution?: (res: string) => void;
}

export function SfxSynthTool(props: ToolProps) {
  let scopeCanvasRef: HTMLCanvasElement | undefined;
  let audioContext: AudioContext | null = null;
  let activeSourceNode: AudioBufferSourceNode | null = null;

  const [params, setParams] = createSignal<SfxSynthParams>({
    ...SFX_PRESETS['Coin / Pickup'],
  });
  const [samples, setSamples] = createSignal<Float32Array>(
    synthesizeSfx(SFX_PRESETS['Coin / Pickup'], 44100),
  );
  const [isPlaying, setIsPlaying] = createSignal<boolean>(false);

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

  const playSfx = (buf?: Float32Array) => {
    stopAudio();
    const data = buf ?? samples();
    if (data.length === 0) return;

    const ctx = getAudioContext();
    const audioBuf = ctx.createBuffer(1, data.length, 44100);
    audioBuf.copyToChannel(new Float32Array(data), 0);

    const src = ctx.createBufferSource();
    src.buffer = audioBuf;
    src.connect(ctx.destination);
    src.onended = () => {
      if (activeSourceNode === src) setIsPlaying(false);
    };
    src.start(0);
    activeSourceNode = src;
    setIsPlaying(true);
  };

  const drawScope = (data: Float32Array) => {
    const canvas = scopeCanvasRef;
    if (!canvas) return;
    const w = canvas.width;
    const h = canvas.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#141517';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#26282b';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const step = Math.max(1, Math.floor(data.length / w));
    for (let x = 0; x < w; x++) {
      const idx = Math.floor((x / w) * data.length);
      let min = 1;
      let max = -1;
      for (let k = 0; k < step && idx + k < data.length; k++) {
        const v = data[idx + k];
        if (v < min) min = v;
        if (v > max) max = v;
      }
      ctx.moveTo(x, (0.5 - max * 0.44) * h);
      ctx.lineTo(x, (0.5 - min * 0.44) * h);
    }
    ctx.stroke();

    props.onRegisterCanvas?.(canvas);
  };

  createEffect(() => {
    const p = params();
    const generated = synthesizeSfx(p, 44100);
    setSamples(generated);
    drawScope(generated);
    props.onSetResolution?.(`44100Hz / ${Math.round(p.duration * 1000)}ms`);
    props.onSetStatus?.(`SYNTH: ${p.waveform.toUpperCase()} (${Math.round(p.startFreq)}Hz)`);
  });

  const applyPreset = (name: string) => {
    const preset = { ...SFX_PRESETS[name] };
    setParams(preset);
    const buf = synthesizeSfx(preset, 44100);
    setSamples(buf);
    playSfx(buf);
  };

  const handleMutate = () => {
    const next = mutateSfxParams(params());
    setParams(next);
    const buf = synthesizeSfx(next, 44100);
    setSamples(buf);
    playSfx(buf);
  };

  const handleRandomize = () => {
    const waveforms: SfxWaveform[] = ['square', 'sawtooth', 'sine', 'triangle', 'noise'];
    const wf = waveforms[Math.floor(Math.random() * waveforms.length)];
    const next: SfxSynthParams = {
      waveform: wf,
      duration: Number((0.1 + Math.random() * 0.7).toFixed(2)),
      attack: Number((Math.random() * 0.04).toFixed(3)),
      decay: Number((0.08 + Math.random() * 0.6).toFixed(2)),
      punch: Math.round(Math.random() * 80),
      startFreq: Math.round(120 + Math.random() * 1400),
      minFreq: Math.round(30 + Math.random() * 150),
      freqSlide: Math.round((Math.random() * 2 - 1) * 1600),
      vibratoDepth: Math.random() > 0.6 ? Math.round(Math.random() * 40) : 0,
      vibratoSpeed: Math.round(5 + Math.random() * 25),
      lowpassHz: Math.round(1500 + Math.random() * 14000),
      highpassHz: Math.round(30 + Math.random() * 220),
      gain: 75,
      seed: Math.floor(Math.random() * 99999),
    };
    setParams(next);
    const buf = synthesizeSfx(next, 44100);
    setSamples(buf);
    playSfx(buf);
  };

  const handleExport = () => {
    const blob = encodeWavBlob([samples()], 44100, 16);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sfx_${params().waveform}_${params().seed}.wav`;
    a.click();
    URL.revokeObjectURL(url);
    props.onSetStatus?.('EXPORTED WAV');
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
                el.height = 240;
              }
              scopeCanvasRef = el;
              drawScope(samples());
            }}
            class="w-full h-60 bg-[#141517] rounded-[2px] border border-[#1c1d1f]"
          />

          <div class="grid grid-cols-3 gap-2 font-mono text-[11px] bg-[#141517] p-2.5 rounded-[2px] border border-[#2c2c2c]">
            <div>
              <span class="text-[#8b949e] block text-[9px]">OSCILLATOR</span>
              <span class="text-white uppercase">{params().waveform}</span>
            </div>
            <div>
              <span class="text-[#8b949e] block text-[9px]">PITCH / SLIDE</span>
              <span class="text-[#38bdf8]">
                {params().startFreq}Hz ({params().freqSlide >= 0 ? '+' : ''}
                {params().freqSlide}Hz/s)
              </span>
            </div>
            <div>
              <span class="text-[#8b949e] block text-[9px]">DURATION</span>
              <span class="text-white">{Math.round(params().duration * 1000)} ms</span>
            </div>
          </div>
        </div>

        {/* Bottom Action Bar */}
        <div class="absolute bottom-4 flex items-center gap-2 bg-[#26282b]/90 backdrop-blur-xs border border-[#1c1d1f] p-1.5 rounded-[4px] shadow-lg">
          <Button
            size="xs"
            variant={isPlaying() ? 'danger' : 'accent'}
            onClick={() => (isPlaying() ? stopAudio() : playSfx())}
          >
            {isPlaying() ? 'STOP' : 'Play'}
          </Button>
          <Button size="xs" variant="default" onClick={handleMutate}>
            MUTATE
          </Button>
          <Button size="xs" variant="outline" onClick={handleRandomize}>
            RANDOMIZE
          </Button>
          <div class="h-4 w-px bg-[#1c1d1f]" />
          <Button size="xs" variant="primary" onClick={handleExport}>
            Export
          </Button>
        </div>
      </div>

      {/* Right Controls Sidebar */}
      <div class="w-96 shrink-0 min-h-0 bg-[#26282b] border-l border-[#1c1d1f] flex flex-col overflow-y-auto dcc-scroll p-3 gap-3">
        <WorkstationPanel title="GAME SFX PRESETS" badge="QUICK">
          <div class="grid grid-cols-2 gap-1.5">
            {Object.keys(SFX_PRESETS).map((name) => (
              <Button size="xs" variant="outline" onClick={() => applyPreset(name)}>
                {name}
              </Button>
            ))}
          </div>
        </WorkstationPanel>

        <WorkstationPanel title="OSCILLATOR & ENVELOPE" badge="SYNTH">
          <Select
            label="Waveform"
            value={params().waveform}
            options={[
              { label: 'Square (8-Bit Retro)', value: 'square' },
              { label: 'Sawtooth (Laser / Synth)', value: 'sawtooth' },
              { label: 'Sine (UI / Bell / Thump)', value: 'sine' },
              { label: 'Triangle (Soft Chime)', value: 'triangle' },
              { label: 'Noise (Impact / Explosion)', value: 'noise' },
            ]}
            onChange={(val) =>
              setParams((p) => ({ ...p, waveform: val as SfxWaveform }))
            }
          />
          <Slider
            label="Duration"
            value={params().duration}
            min={0.05}
            max={2.5}
            step={0.05}
            unit=" s"
            onChange={(val) => setParams((p) => ({ ...p, duration: val }))}
          />
          <Slider
            label="Attack"
            value={params().attack}
            min={0}
            max={0.3}
            step={0.005}
            unit=" s"
            onChange={(val) => setParams((p) => ({ ...p, attack: val }))}
          />
          <Slider
            label="Decay"
            value={params().decay}
            min={0.02}
            max={1.5}
            step={0.02}
            unit=" s"
            onChange={(val) => setParams((p) => ({ ...p, decay: val }))}
          />
          <Slider
            label="Transient Punch"
            value={params().punch}
            min={0}
            max={100}
            unit="%"
            onChange={(val) => setParams((p) => ({ ...p, punch: val }))}
          />
        </WorkstationPanel>

        <WorkstationPanel title="PITCH & MODULATION" badge="FREQ">
          <Slider
            label="Start Frequency"
            value={params().startFreq}
            min={40}
            max={2400}
            step={10}
            unit=" Hz"
            onChange={(val) => setParams((p) => ({ ...p, startFreq: val }))}
          />
          <Slider
            label="Frequency Slide"
            value={params().freqSlide}
            min={-2000}
            max={2000}
            step={25}
            unit=" Hz/s"
            onChange={(val) => setParams((p) => ({ ...p, freqSlide: val }))}
          />
          <Slider
            label="Vibrato Depth"
            value={params().vibratoDepth}
            min={0}
            max={100}
            unit="%"
            onChange={(val) => setParams((p) => ({ ...p, vibratoDepth: val }))}
          />
          <Slider
            label="Vibrato Speed"
            value={params().vibratoSpeed}
            min={0}
            max={40}
            unit=" Hz"
            onChange={(val) => setParams((p) => ({ ...p, vibratoSpeed: val }))}
          />
        </WorkstationPanel>

        <WorkstationPanel title="FILTER & OUTPUT" badge="TONE">
          <Slider
            label="Lowpass Cutoff"
            value={params().lowpassHz}
            min={200}
            max={20000}
            step={100}
            unit=" Hz"
            onChange={(val) => setParams((p) => ({ ...p, lowpassHz: val }))}
          />
          <Slider
            label="Highpass Cutoff"
            value={params().highpassHz}
            min={20}
            max={2000}
            step={20}
            unit=" Hz"
            onChange={(val) => setParams((p) => ({ ...p, highpassHz: val }))}
          />
          <Slider
            label="Master Gain"
            value={params().gain}
            min={10}
            max={100}
            unit="%"
            onChange={(val) => setParams((p) => ({ ...p, gain: val }))}
          />
        </WorkstationPanel>
      </div>
    </div>
  );
}
