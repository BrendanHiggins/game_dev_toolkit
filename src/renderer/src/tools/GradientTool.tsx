import { createSignal, createEffect, onMount, For, Show } from 'solid-js';
import { createStore } from 'solid-js/store';
import {
  GradientStop,
  GradientType,
  TextureFitMode,
  createStopId,
  renderGradientToCanvas,
} from '../lib/gradient';
import { loadRandomTexture, loadImageFromDataUrl } from '../lib/bundledTextures';
import { Button } from '../components/ui/Button';
import { Slider } from '../components/ui/Slider';
import { Select } from '../components/ui/Select';
import { ColorPicker } from '../components/ui/ColorPicker';
import { ResolutionStepper } from '../components/ui/ResolutionStepper';
import { GradientRamp } from '../components/ui/GradientRamp';
import { WorkstationPanel } from '../components/workstation/WorkstationPanel';
import { ZoomableViewport } from '../components/workstation/ZoomableViewport';

export interface ToolProps {
  onRegisterCanvas?: (canvas: HTMLCanvasElement | null) => void;
  onSetStatus?: (status: string) => void;
  onSetResolution?: (res: string) => void;
}

interface PresetStopTemplate {
  color: string;
  alpha: number;
  pos: number;
}

const PRESETS: Record<string, PresetStopTemplate[]> = {
  Sunset: [
    { color: '#0d1b2a', alpha: 100, pos: 0 },
    { color: '#7209b7', alpha: 100, pos: 40 },
    { color: '#f72585', alpha: 100, pos: 75 },
    { color: '#ffb703', alpha: 100, pos: 100 },
  ],
  Cyberpunk: [
    { color: '#050505', alpha: 100, pos: 0 },
    { color: '#00f0ff', alpha: 100, pos: 50 },
    { color: '#ff003c', alpha: 100, pos: 100 },
  ],
  Ocean: [
    { color: '#03045e', alpha: 100, pos: 0 },
    { color: '#0077b6', alpha: 100, pos: 50 },
    { color: '#90e0ef', alpha: 100, pos: 100 },
  ],
  Fire: [
    { color: '#2b0900', alpha: 100, pos: 0 },
    { color: '#d00000', alpha: 100, pos: 45 },
    { color: '#ffba08', alpha: 100, pos: 90 },
    { color: '#ffffff', alpha: 100, pos: 100 },
  ],
};

function makeColorStop(color: string, alpha: number, pos: number): GradientStop {
  return {
    id: createStopId(),
    mode: 'color',
    color,
    alpha,
    pos,
    textureFit: 'tile',
  };
}

export function GradientTool(props: ToolProps) {
  let canvasRef: HTMLCanvasElement | undefined;
  const imageCache = new Map<string, HTMLImageElement>();

  const initialStops: GradientStop[] = [
    makeColorStop('#0d1b2a', 100, 0),
    makeColorStop('#7209b7', 100, 50),
    makeColorStop('#f72585', 100, 100),
  ];

  const [type, setType] = createSignal<GradientType>('linear');
  const [direction, setDirection] = createSignal<string>('s');
  const [exportSize, setExportSize] = createSignal<number>(512);
  const [stops, setStops] = createStore<GradientStop[]>(initialStops);
  const [selectedStopId, setSelectedStopId] = createSignal<string>(initialStops[0].id);
  const [isDraggingStop, setIsDraggingStop] = createSignal<boolean>(false);
  const [textureVersion, setTextureVersion] = createSignal<number>(0);

  const hasTextureStops = () => stops.some((s) => s.mode === 'texture' && !!s.textureDataUrl);

  const drawGradient = () => {
    if (!canvasRef) return;
    const targetSize = exportSize();
    // Keep interactive dragging smooth for large texture-blended canvases
    const renderSize =
      isDraggingStop() && hasTextureStops() && targetSize > 512 ? 512 : targetSize;

    renderGradientToCanvas(
      canvasRef,
      renderSize,
      type(),
      direction(),
      stops,
      imageCache,
    );

    props.onSetResolution?.(`${targetSize}x${targetSize}`);
    props.onRegisterCanvas?.(canvasRef);
  };

  onMount(() => {
    drawGradient();
  });

  createEffect(() => {
    type();
    direction();
    exportSize();
    isDraggingStop();
    textureVersion();
    stops.length;
    stops.forEach((s) => {
      s.mode;
      s.color;
      s.alpha;
      s.pos;
      s.textureDataUrl;
      s.textureFit;
    });
    drawGradient();
  });

  const assignRandomTextureToStop = async (idx: number) => {
    const tex = await loadRandomTexture();
    imageCache.set(tex.dataUrl, tex.image);
    setStops(idx, {
      mode: 'texture',
      textureDataUrl: tex.dataUrl,
      textureName: tex.name,
      textureFit: stops[idx]?.textureFit || 'tile',
    });
    setTextureVersion((v) => v + 1);
  };

  const handleStopTextureUpload = (idx: number, file: File) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      const dataUrl = e.target?.result as string;
      if (!dataUrl) return;
      const img = await loadImageFromDataUrl(dataUrl);
      imageCache.set(dataUrl, img);
      setStops(idx, {
        mode: 'texture',
        textureDataUrl: dataUrl,
        textureName: file.name,
        textureFit: stops[idx]?.textureFit || 'tile',
      });
      setTextureVersion((v) => v + 1);
    };
    reader.readAsDataURL(file);
  };

  const switchStopMode = (idx: number, mode: 'color' | 'texture') => {
    setStops(idx, 'mode', mode);
    if (mode === 'texture' && !stops[idx]?.textureDataUrl) {
      void assignRandomTextureToStop(idx);
    }
  };

  const moveStopById = (id: string, newPos: number) => {
    const idx = stops.findIndex((s) => s.id === id);
    if (idx !== -1) {
      setStops(idx, 'pos', Math.max(0, Math.min(100, Math.round(newPos))));
    }
  };

  const addStop = (posOverride?: number) => {
    const last = stops[stops.length - 1];
    const pos =
      posOverride !== undefined
        ? Math.max(0, Math.min(100, Math.round(posOverride)))
        : Math.min(100, (last?.pos || 0) + 15);
    const created = makeColorStop('#ffffff', 100, pos);
    setStops([...stops, created]);
    setSelectedStopId(created.id);
  };

  const removeStop = (idx: number) => {
    if (stops.length <= 2) return;
    const removedId = stops[idx]?.id;
    const next = stops.filter((_, i) => i !== idx);
    setStops(next);
    if (removedId === selectedStopId() && next[0]) {
      setSelectedStopId(next[0].id);
    }
  };

  const applyPreset = (presetName: string) => {
    if (PRESETS[presetName]) {
      const nextStops = PRESETS[presetName].map((p) => makeColorStop(p.color, p.alpha, p.pos));
      setStops(nextStops);
      if (nextStops[0]) setSelectedStopId(nextStops[0].id);
    }
  };

  const handleExport = async () => {
    if (!canvasRef) return;
    // Ensure final export uses full target resolution
    renderGradientToCanvas(canvasRef, exportSize(), type(), direction(), stops, imageCache);
    const dataUrl = canvasRef.toDataURL('image/png');
    if (window.api?.saveImage) {
      await window.api.saveImage(dataUrl, 'gradient_export.png');
    } else {
      const a = document.createElement('a');
      a.download = 'gradient_export.png';
      a.href = dataUrl;
      a.click();
    }
  };

  return (
    <div class="flex-1 flex min-h-0 min-w-0 overflow-hidden bg-[#2b2d30]">
      {/* Viewport Area */}
      <ZoomableViewport
        checkerboard
        overlay={
          <div class="flex items-center gap-2 bg-[#26282b]/90 backdrop-blur-xs border border-[#1c1d1f] p-1.5 rounded-[4px] shadow-lg">
            <Button size="xs" variant="primary" onClick={handleExport}>
              EXPORT PNG
            </Button>
          </div>
        }
      >
        <canvas
          ref={(el) => {
            canvasRef = el;
            props.onRegisterCanvas?.(el);
          }}
          class="shadow-md rounded-[2px]"
          style={{ 'image-rendering': exportSize() <= 64 ? 'pixelated' : 'auto' }}
        />
      </ZoomableViewport>

      {/* Right Controls Panel */}
      <div class="w-96 shrink-0 min-h-0 bg-[#26282b] border-l border-[#1c1d1f] flex flex-col overflow-y-auto dcc-scroll p-3 gap-3">
        <WorkstationPanel title="GRADIENT GEOMETRY" badge="LAYOUT">
          <Select
            label="Gradient Type"
            value={type()}
            options={[
              { label: 'Linear Gradient', value: 'linear' },
              { label: 'Radial Gradient', value: 'radial' },
            ]}
            onChange={(val) => setType(val as GradientType)}
          />

          {type() === 'linear' && (
            <div class="flex flex-col gap-1">
              <span class="font-mono text-[11px] uppercase tracking-wider text-[#8b949e] font-semibold">
                DIRECTION
              </span>
              <div class="grid grid-cols-4 gap-1">
                <For each={['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw']}>
                  {(dir) => (
                    <Button
                      size="xs"
                      variant={direction() === dir ? 'primary' : 'default'}
                      onClick={() => setDirection(dir)}
                    >
                      {dir.toUpperCase()}
                    </Button>
                  )}
                </For>
              </div>
            </div>
          )}

          <ResolutionStepper
            label="Resolution"
            value={exportSize()}
            onChange={(val) => setExportSize(val)}
          />
        </WorkstationPanel>

        <WorkstationPanel title="GRADIENT STOPS" badge={`${stops.length} STOPS`}>
          {/* Interactive Draggable Ramp Bar */}
          <GradientRamp
            stops={stops}
            selectedStopId={selectedStopId()}
            imageCache={imageCache}
            textureVersion={textureVersion()}
            onSelectStop={(id) => setSelectedStopId(id)}
            onMoveStop={moveStopById}
            onAddStopAt={(pos) => addStop(pos)}
            onDragStateChange={(d) => setIsDraggingStop(d)}
          />

          <div class="flex flex-wrap items-center gap-1 pt-1">
            <For each={Object.keys(PRESETS)}>
              {(p) => (
                <Button size="xs" variant="outline" onClick={() => applyPreset(p)}>
                  {p}
                </Button>
              )}
            </For>
          </div>

          <div class="flex flex-col gap-3">
            <For each={stops}>
              {(stop, idx) => {
                const isSelected = () => selectedStopId() === stop.id;
                return (
                  <div
                    onClick={() => setSelectedStopId(stop.id)}
                    class={`p-2 bg-[#1e2022] border rounded-[3px] flex flex-col gap-2 transition-colors ${
                      isSelected() ? 'border-[var(--accent-color)]' : 'border-[#1c1d1f]'
                    }`}
                  >
                    <div class="flex items-center justify-between gap-2">
                      <span class="font-mono text-[10px] uppercase font-bold text-[#8b949e]">
                        STOP #{idx() + 1} ({stop.pos}%)
                      </span>
                      <div class="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            switchStopMode(idx(), 'color');
                          }}
                          class={`px-1.5 py-0.5 text-[9px] font-mono uppercase rounded-[2px] border cursor-pointer ${
                            stop.mode === 'color'
                              ? 'bg-[var(--accent-color)] text-white border-[#005f9e]'
                              : 'bg-[#141414] text-[#94a3b8] border-[#2c2c2c] hover:text-white'
                          }`}
                        >
                          COLOR
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            switchStopMode(idx(), 'texture');
                          }}
                          class={`px-1.5 py-0.5 text-[9px] font-mono uppercase rounded-[2px] border cursor-pointer ${
                            stop.mode === 'texture'
                              ? 'bg-[var(--accent-color)] text-white border-[#005f9e]'
                              : 'bg-[#141414] text-[#94a3b8] border-[#2c2c2c] hover:text-white'
                          }`}
                        >
                          TEXTURE
                        </button>
                        <Button
                          size="xs"
                          variant="danger"
                          disabled={stops.length <= 2}
                          onClick={(e) => {
                            e.stopPropagation();
                            removeStop(idx());
                          }}
                        >
                          ✕
                        </Button>
                      </div>
                    </div>

                    <Show
                      when={stop.mode === 'texture'}
                      fallback={
                        <ColorPicker
                          label="Stop Color"
                          value={stop.color}
                          onChange={(hex) => setStops(idx(), 'color', hex)}
                        />
                      }
                    >
                      <div class="flex flex-col gap-2 p-2 bg-[#141414] border border-[#2c2c2c] rounded-[3px]">
                        <div class="flex items-center gap-2">
                          <div
                            class="w-9 h-9 shrink-0 rounded-[2px] border border-[#2c2c2c] bg-[#111111]"
                            style={
                              stop.textureDataUrl
                                ? {
                                    'background-image': `url(${stop.textureDataUrl})`,
                                    'background-size': 'cover',
                                    'background-position': 'center',
                                  }
                                : undefined
                            }
                          />
                          <div class="flex-1 min-w-0 font-mono text-[10px]">
                            <div class="text-white truncate">
                              {stop.textureName || 'Loading texture...'}
                            </div>
                            <div class="flex items-center gap-1 mt-1">
                              <For each={['tile', 'stretch'] as TextureFitMode[]}>
                                {(fit) => (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setStops(idx(), 'textureFit', fit);
                                    }}
                                    class={`px-1.5 py-0.5 text-[9px] uppercase rounded-[2px] border cursor-pointer ${
                                      (stop.textureFit || 'tile') === fit
                                        ? 'bg-[#383b40] text-white border-[#4b5563]'
                                        : 'bg-[#111111] text-[#8b949e] border-[#2c2c2c]'
                                    }`}
                                  >
                                    {fit}
                                  </button>
                                )}
                              </For>
                            </div>
                          </div>
                        </div>

                        <div class="grid grid-cols-2 gap-1.5">
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={(e) => {
                              e.stopPropagation();
                              void assignRandomTextureToStop(idx());
                            }}
                          >
                            RANDOM TEX
                          </Button>
                          <label
                            onClick={(e) => e.stopPropagation()}
                            class="flex items-center justify-center h-6 px-2 text-[10px] font-mono bg-[#383b40] hover:bg-[#444850] text-[#f0f3f6] border border-[#1c1d1f] rounded-[3px] cursor-pointer"
                          >
                            <span>UPLOAD...</span>
                            <input
                              type="file"
                              accept="image/*"
                              class="sr-only"
                              onChange={(e) => {
                                const f = e.currentTarget.files?.[0];
                                if (f) handleStopTextureUpload(idx(), f);
                              }}
                            />
                          </label>
                        </div>
                      </div>
                    </Show>

                    <Slider
                      label="Position"
                      value={stop.pos}
                      min={0}
                      max={100}
                      unit="%"
                      onChange={(val) => setStops(idx(), 'pos', val)}
                    />
                    <Slider
                      label="Opacity / Alpha"
                      value={stop.alpha}
                      min={0}
                      max={100}
                      unit="%"
                      onChange={(val) => setStops(idx(), 'alpha', val)}
                    />
                  </div>
                );
              }}
            </For>

            <Button size="sm" variant="default" onClick={() => addStop()}>
              + ADD STOP
            </Button>
          </div>
        </WorkstationPanel>
      </div>
    </div>
  );
}
