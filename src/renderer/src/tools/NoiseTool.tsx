import { createSignal, createEffect, onMount, For } from 'solid-js';
import { createStore } from 'solid-js/store';
import { Layer, renderComposition } from '../lib/noise';
import { Button } from '../components/ui/Button';
import { Slider } from '../components/ui/Slider';
import { Select } from '../components/ui/Select';
import { Checkbox } from '../components/ui/Checkbox';
import { ColorPicker } from '../components/ui/ColorPicker';
import { ResolutionStepper } from '../components/ui/ResolutionStepper';
import { WorkstationPanel } from '../components/workstation/WorkstationPanel';
import { ZoomableViewport } from '../components/workstation/ZoomableViewport';

export interface ToolProps {
  onRegisterCanvas?: (canvas: HTMLCanvasElement | null) => void;
  onSetStatus?: (status: string) => void;
  onSetResolution?: (res: string) => void;
}

export function NoiseTool(props: ToolProps) {
  let canvasRef: HTMLCanvasElement | undefined;

  const [seed, setSeed] = createSignal<number>(42);
  const [size, setSize] = createSignal<number>(512);

  const [layers, setLayers] = createStore<Layer[]>([
    {
      id: 0,
      name: 'BASE_LAYER',
      type: 'flat',
      blend: 'source-over',
      scale: 50,
      thresh: 0,
      detail: 1,
      color: '#111827',
      alpha: 100,
      active: true,
    },
    {
      id: 1,
      name: 'NOISE_LYR_1',
      type: 'simplex',
      blend: 'source-over',
      scale: 45,
      thresh: 10,
      detail: 1,
      color: '#38bdf8',
      alpha: 100,
      active: true,
    },
    {
      id: 2,
      name: 'NOISE_LYR_2',
      type: 'musgrave',
      blend: 'multiply',
      scale: 80,
      thresh: 0,
      detail: 4,
      color: '#ffffff',
      alpha: 70,
      active: true,
    },
  ]);

  const renderNoise = () => {
    if (!canvasRef) return;
    props.onSetStatus?.('COMPUTING NOISE...');

    const s = size();
    canvasRef.width = s;
    canvasRef.height = s;

    const rendered = renderComposition(layers, s, seed());
    const ctx = canvasRef.getContext('2d')!;
    ctx.clearRect(0, 0, s, s);
    ctx.drawImage(rendered, 0, 0);

    props.onSetResolution?.(`${s}x${s}`);
    props.onRegisterCanvas?.(canvasRef);
    props.onSetStatus?.('READY');
  };

  onMount(() => {
    renderNoise();
  });

  createEffect(() => {
    seed();
    size();
    layers.length;
    layers.forEach((l) => {
      l.type; l.blend; l.scale; l.thresh; l.detail; l.color; l.alpha; l.active;
    });
    renderNoise();
  });

  const addLayer = () => {
    const newId = Date.now();
    setLayers([
      ...layers,
      {
        id: newId,
        name: `LAYER_${layers.length + 1}`,
        type: 'simplex',
        blend: 'screen',
        scale: 40,
        thresh: 0,
        detail: 2,
        color: '#f43f5e',
        alpha: 80,
        active: true,
      },
    ]);
  };

  const removeLayer = (id: number) => {
    if (layers.length <= 1) return;
    setLayers(layers.filter((l) => l.id !== id));
  };

  const handleExport = async () => {
    if (!canvasRef) return;
    const dataUrl = canvasRef.toDataURL('image/png');
    if (window.api?.saveImage) {
      await window.api.saveImage(dataUrl, 'noise_composition.png');
    } else {
      const a = document.createElement('a');
      a.download = 'noise_composition.png';
      a.href = dataUrl;
      a.click();
    }
  };

  return (
    <div class="flex-1 flex min-h-0 min-w-0 overflow-hidden bg-[#2b2d30]">
      {/* Center Viewport */}
      <ZoomableViewport
        overlay={
          <div class="flex items-center gap-2 bg-[#26282b]/90 backdrop-blur-xs border border-[#1c1d1f] p-1.5 rounded-[4px] shadow-lg">
            <Button
              size="xs"
              variant="default"
              onClick={() => setSeed(Math.floor(Math.random() * 99999))}
            >
              RANDOMIZE SEED
            </Button>
            <div class="h-4 w-px bg-[#1c1d1f]" />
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
          style={{ 'image-rendering': size() <= 64 ? 'pixelated' : 'auto' }}
        />
      </ZoomableViewport>

      {/* Right Controls Panel */}
      <div class="w-96 shrink-0 min-h-0 bg-[#26282b] border-l border-[#1c1d1f] flex flex-col overflow-y-auto dcc-scroll p-3 gap-3">
        <WorkstationPanel title="CANVAS CONFIG" badge="OUTPUT">
          <ResolutionStepper
            label="Resolution"
            value={size()}
            onChange={(val) => setSize(val)}
          />
        </WorkstationPanel>

        <WorkstationPanel title="NOISE LAYERS" badge={`${layers.length} LAYERS`}>
          <div class="flex flex-col gap-3">
            <For each={layers}>
              {(layer, idx) => (
                <div class="p-2.5 bg-[#1e2022] border border-[#1c1d1f] rounded-[3px] flex flex-col gap-2">
                  <div class="flex items-center justify-between">
                    <div class="flex items-center gap-2">
                      <Checkbox
                        label=""
                        checked={layer.active}
                        onChange={(c) => setLayers(idx(), 'active', c)}
                      />
                      <span class="font-mono text-[11px] font-bold text-[#f0f3f6]">
                        {layer.name}
                      </span>
                    </div>
                    <Button
                      size="xs"
                      variant="danger"
                      disabled={layers.length <= 1}
                      onClick={() => removeLayer(layer.id)}
                    >
                      REMOVE
                    </Button>
                  </div>

                  <Select
                    label="Noise Type"
                    value={layer.type}
                    options={[
                      { label: 'Flat Color', value: 'flat' },
                      { label: 'Simplex Noise', value: 'simplex' },
                      { label: 'Musgrave Fractal', value: 'musgrave' },
                      { label: 'Cellular / Cells', value: 'cellular' },
                      { label: 'Voronoi Cells', value: 'voronoi' },
                    ]}
                    onChange={(val) => setLayers(idx(), 'type', val)}
                  />

                  <Select
                    label="Blend Mode"
                    value={layer.blend}
                    options={[
                      { label: 'Source Over (Normal)', value: 'source-over' },
                      { label: 'Multiply', value: 'multiply' },
                      { label: 'Screen', value: 'screen' },
                      { label: 'Overlay', value: 'overlay' },
                      { label: 'Lighter (Add)', value: 'lighter' },
                    ]}
                    onChange={(val) => setLayers(idx(), 'blend', val)}
                  />

                  <ColorPicker
                    label="Layer Tint"
                    value={layer.color}
                    onChange={(hex) => setLayers(idx(), 'color', hex)}
                  />

                  {layer.type !== 'flat' && (
                    <>
                      <Slider
                        label="Frequency / Scale"
                        value={layer.scale}
                        min={5}
                        max={200}
                        onChange={(val) => setLayers(idx(), 'scale', val)}
                      />
                      <Slider
                        label="Contrast / Threshold"
                        value={layer.thresh}
                        min={-50}
                        max={100}
                        onChange={(val) => setLayers(idx(), 'thresh', val)}
                      />
                      <Slider
                        label="Fractal Octaves"
                        value={layer.detail}
                        min={1}
                        max={6}
                        onChange={(val) => setLayers(idx(), 'detail', val)}
                      />
                    </>
                  )}

                  <Slider
                    label="Opacity / Alpha"
                    value={layer.alpha}
                    min={0}
                    max={100}
                    unit="%"
                    onChange={(val) => setLayers(idx(), 'alpha', val)}
                  />
                </div>
              )}
            </For>

            <Button size="sm" variant="default" onClick={addLayer}>
              + ADD NOISE LAYER
            </Button>
          </div>
        </WorkstationPanel>
      </div>
    </div>
  );
}
