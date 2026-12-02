import { createSignal, createEffect, onMount, onCleanup, For } from 'solid-js';
import {
  generateAudioVariants,
  generateProceduralSfx,
  DEFAULT_VARIANT_CONFIG,
  AudioVariantConfig,
  GeneratedVariant,
} from '../lib/audioVariants';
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

export function AudioVariantsTool(props: ToolProps) {
  let audioContext: AudioContext | null = null;
  let activeSource: AudioBufferSourceNode | null = null;

  const [rawChannels, setRawChannels] = createSignal<Float32Array[]>([]);
  const [sampleRate, setSampleRate] = createSignal<number>(44100);
  const [config, setConfig] = createSignal<AudioVariantConfig>({ ...DEFAULT_VARIANT_CONFIG });
  const [variants, setVariants] = createSignal<GeneratedVariant[]>([]);
  const [activePlayingId, setActivePlayingId] = createSignal<number | null>(null);

  onMount(() => {
    const sfx = generateProceduralSfx('footstep', 44100);
    setRawChannels(sfx);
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
    setActivePlayingId(null);
  };

  const playVariant = (v: GeneratedVariant) => {
    stopAudio();
    const ctx = getAudioContext();
    const buf = ctx.createBuffer(v.channels.length, v.channels[0].length, v.sampleRate);
    for (let c = 0; c < v.channels.length; c++) {
      buf.getChannelData(c).set(v.channels[c]);
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.onended = () => setActivePlayingId(null);
    src.start();
    activeSource = src;
    setActivePlayingId(v.id);
    props.onSetStatus?.(`PLAYING VARIANT #${v.id} (${v.pitchDeltaSemitones > 0 ? '+' : ''}${v.pitchDeltaSemitones} st)`);
  };

  // Re-generate variants on changes
  createEffect(() => {
    const raw = rawChannels();
    const sr = sampleRate();
    const cfg = config();
    if (raw.length === 0) return;

    props.onSetStatus?.('SYNTHESIZING SFX VARIATION SET...');
    const result = generateAudioVariants(raw, sr, cfg);
    setVariants(result);
    props.onSetStatus?.(`GENERATED ${result.length} AUDIO VARIANTS`);
    props.onSetResolution?.(`${result.length} Variations`);
  });

  const rerollSeed = () => {
    setConfig((c) => ({ ...c, seed: Math.floor(Math.random() * 100000) }));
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

  const loadProceduralPreset = (type: 'footstep' | 'impact' | 'coin' | 'explosion') => {
    const sr = 44100;
    setRawChannels(generateProceduralSfx(type, sr));
    setSampleRate(sr);
  };

  const exportSingleVariant = (v: GeneratedVariant) => {
    const blob = encodeWavBlob(v.channels, v.sampleRate, 16);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sfx_variant_${String(v.id).padStart(2, '0')}.wav`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportAllVariants = () => {
    const vars = variants();
    vars.forEach((v, idx) => {
      setTimeout(() => {
        exportSingleVariant(v);
      }, idx * 150);
    });
    props.onSetStatus?.(`EXPORTING ALL ${vars.length} VARIANTS...`);
  };

  return (
    <div class="flex-1 flex min-h-0 min-w-0 overflow-hidden bg-[#2b2d30]">
      {/* Variants Viewport Area */}
      <div class="flex-1 flex flex-col min-w-0 min-h-0 p-6 overflow-y-auto dcc-scroll gap-4 relative">
        <div class="flex items-center justify-between">
          <div class="font-mono text-[12px] font-bold text-white uppercase tracking-wider">
            GENERATED VARIATION SET ({variants().length} ITEMS)
          </div>
          <Button size="xs" variant="primary" onClick={exportAllVariants}>
            EXPORT
          </Button>
        </div>

        {/* Variant Cards Grid */}
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          <For each={variants()}>
            {(v) => {
              const isThisPlaying = () => activePlayingId() === v.id;

              return (
                <div
                  class={`p-3 bg-[#1e2022] border rounded-[4px] flex flex-col gap-2 transition-all ${
                    isThisPlaying() ? 'border-[#007acc] shadow-md ring-1 ring-[#007acc]' : 'border-[#1c1d1f]'
                  }`}
                >
                  <div class="flex items-center justify-between font-mono text-[11px]">
                    <span class="font-bold text-white">VARIANT #{String(v.id).padStart(2, '0')}</span>
                    <span class="text-[#8b949e]">{v.durationSec}s</span>
                  </div>

                  {/* Mini Waveform Canvas */}
                  <div class="h-16 bg-[#161719] border border-[#1c1d1f] rounded-[2px] overflow-hidden flex items-center justify-center">
                    <canvas
                      ref={(el) => {
                        if (!el) return;
                        el.width = 240;
                        el.height = 64;
                        const ctx = el.getContext('2d')!;
                        ctx.fillStyle = '#161719';
                        ctx.fillRect(0, 0, 240, 64);
                        ctx.strokeStyle = isThisPlaying() ? '#38bdf8' : '#007acc';
                        ctx.lineWidth = 1.2;
                        ctx.beginPath();
                        const ch = v.channels[0];
                        const step = Math.max(1, Math.floor(ch.length / 240));
                        for (let x = 0; x < 240; x++) {
                          const val = ch[x * step] || 0;
                          const y = (1 - val) * 32;
                          if (x === 0) ctx.moveTo(x, y);
                          else ctx.lineTo(x, y);
                        }
                        ctx.stroke();
                      }}
                      class="w-full h-full object-fill"
                    />
                  </div>

                  {/* Variation Telemetry */}
                  <div class="grid grid-cols-2 gap-1 font-mono text-[10px] text-[#8b949e]">
                    <div>
                      Pitch: <span class="text-white font-semibold">{v.pitchDeltaSemitones > 0 ? `+${v.pitchDeltaSemitones}` : v.pitchDeltaSemitones} st</span>
                    </div>
                    <div>
                      Gain: <span class="text-white font-semibold">{v.gainDb > 0 ? `+${v.gainDb}` : v.gainDb} dB</span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div class="flex items-center gap-1.5 pt-1 border-t border-[#1c1d1f]">
                    <Button
                      size="xs"
                      variant={isThisPlaying() ? 'danger' : 'accent'}
                      class="flex-1"
                      onClick={() => (isThisPlaying() ? stopAudio() : playVariant(v))}
                    >
                      {isThisPlaying() ? '■ STOP' : '▶ PLAY'}
                    </Button>
                    <Button size="xs" variant="outline" onClick={() => exportSingleVariant(v)}>
                      WAV
                    </Button>
                  </div>
                </div>
              );
            }}
          </For>
        </div>
      </div>

      {/* Controls Panel */}
      <div class="w-96 shrink-0 min-h-0 bg-[#26282b] border-l border-[#1c1d1f] flex flex-col overflow-y-auto dcc-scroll p-3 gap-3">
        <WorkstationPanel title="SFX BASE SAMPLE" badge="SOURCE">
          <div class="flex flex-col gap-2">
            <label class="flex items-center justify-center h-7 px-3 text-[11px] bg-[#383b40] hover:bg-[#444850] text-[#f0f3f6] border border-[#1c1d1f] rounded-[3px] cursor-pointer">
              <span>UPLOAD SOURCE SFX...</span>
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
            <div class="grid grid-cols-2 gap-1">
              <Button size="xs" variant="outline" onClick={() => loadProceduralPreset('footstep')}>
                Footstep
              </Button>
              <Button size="xs" variant="outline" onClick={() => loadProceduralPreset('impact')}>
                Punch Impact
              </Button>
              <Button size="xs" variant="outline" onClick={() => loadProceduralPreset('coin')}>
                Coin Ping
              </Button>
              <Button size="xs" variant="outline" onClick={() => loadProceduralPreset('explosion')}>
                Explosion
              </Button>
            </div>
          </div>
        </WorkstationPanel>

        <WorkstationPanel title="VARIATION RANDOMIZATION" badge="RNG">
          <Slider
            label="Variation Count"
            value={config().count}
            min={2}
            max={12}
            unit=" SFX"
            onChange={(val) => setConfig((c) => ({ ...c, count: val }))}
          />
          <Slider
            label="Pitch Variance (±)"
            value={config().pitchRangeSemitones}
            min={0}
            max={12}
            step={0.5}
            unit=" st"
            onChange={(val) => setConfig((c) => ({ ...c, pitchRangeSemitones: val }))}
          />
          <Slider
            label="Gain Variance (±)"
            value={config().gainRangeDb}
            min={0}
            max={6}
            step={0.5}
            unit=" dB"
            onChange={(val) => setConfig((c) => ({ ...c, gainRangeDb: val }))}
          />
          <Slider
            label="Timing Jitter"
            value={config().timingJitterMs}
            min={0}
            max={50}
            unit="ms"
            onChange={(val) => setConfig((c) => ({ ...c, timingJitterMs: val }))}
          />
          <Slider
            label="Tone / Filter Jitter"
            value={config().filterJitter}
            min={0}
            max={100}
            unit="%"
            onChange={(val) => setConfig((c) => ({ ...c, filterJitter: val }))}
          />
          <div class="flex items-center gap-2 pt-1">
            <Button size="xs" variant="default" class="flex-1" onClick={rerollSeed}>
              🎲 RE-ROLL SEED ({config().seed})
            </Button>
          </div>
        </WorkstationPanel>
      </div>
    </div>
  );
}
