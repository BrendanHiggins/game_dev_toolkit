import { createSignal, createEffect, onMount } from 'solid-js';
import {
  generateGrungeCanvas,
  DEFAULT_GRUNGE_PARAMS,
  GrungeParams,
} from '../lib/grunge';
import { Button } from '../components/ui/Button';
import { Slider } from '../components/ui/Slider';
import { Checkbox } from '../components/ui/Checkbox';
import { ResolutionStepper } from '../components/ui/ResolutionStepper';
import { WorkstationPanel } from '../components/workstation/WorkstationPanel';
import { ZoomableViewport } from '../components/workstation/ZoomableViewport';
import { MeshViewer } from '../three/MeshViewer';

export interface ToolProps {
  onRegisterCanvas?: (canvas: HTMLCanvasElement | null) => void;
  onSetStatus?: (status: string) => void;
  onSetResolution?: (res: string) => void;
}

const PRESETS: Record<string, Partial<GrungeParams>> = {
  'Worn Metal Plate': {
    scratchesDensity: 60,
    scratchesLength: 120,
    dustDensity: 30,
    grimeCoverage: 60,
    stainsCount: 8,
    contrast: 130,
  },
  'Dirty Window Glass': {
    scratchesDensity: 15,
    dustDensity: 85,
    grimeCoverage: 35,
    stainsCount: 25,
    contrast: 90,
  },
  'Heavy Battle Damage': {
    scratchesDensity: 90,
    scratchesLength: 180,
    dustDensity: 60,
    grimeCoverage: 80,
    stainsCount: 30,
    contrast: 150,
  },
  'Fine Dust & Smudges': {
    scratchesDensity: 5,
    dustDensity: 95,
    grimeCoverage: 20,
    stainsCount: 5,
    contrast: 80,
  },
};

export function GrungeEngineTool(props: ToolProps) {
  let canvasRef: HTMLCanvasElement | undefined;

  const [params, setParams] = createSignal<GrungeParams>({ ...DEFAULT_GRUNGE_PARAMS });
  const [resolution, setResolution] = createSignal<number>(512);
  const [viewMode, setViewMode] = createSignal<'2d' | '3d'>('2d');

  const renderGrunge = () => {
    const canvas = canvasRef;
    if (!canvas) return;

    props.onSetStatus?.('SYNTHESIZING PROCEDURAL GRUNGE...');
    const size = resolution();
    canvas.width = size;
    canvas.height = size;

    generateGrungeCanvas(canvas, params());

    props.onSetResolution?.(`${size}x${size}`);
    props.onRegisterCanvas?.(canvas);
    props.onSetStatus?.('READY');
  };

  onMount(() => {
    renderGrunge();
  });

  createEffect(() => {
    resolution();
    params();
    renderGrunge();
  });

  const applyPreset = (name: string) => {
    const p = PRESETS[name];
    if (p) {
      setParams((prev) => ({ ...prev, ...p }));
    }
  };

  const rerollSeed = () => {
    setParams((p) => ({ ...p, seed: Math.floor(Math.random() * 100000) }));
  };

  const exportPng = () => {
    if (!canvasRef) return;
    const dataUrl = canvasRef.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = params().invertMap ? 'glossiness_map.png' : 'roughness_map.png';
    a.click();
  };

  return (
    <div class="flex-1 flex min-h-0 min-w-0 overflow-hidden bg-[#2b2d30]">
      {/* Viewport */}
      <ZoomableViewport
        disabled={viewMode() === '3d'}
        overlay={
          <div class="flex items-center gap-2 bg-[#26282b]/90 backdrop-blur-xs border border-[#1c1d1f] p-1.5 rounded-[4px] shadow-lg">
            <Button
              size="xs"
              variant={viewMode() === '2d' ? 'accent' : 'default'}
              onClick={() => setViewMode('2d')}
            >
              2D ROUGHNESS MAP
            </Button>
            <Button
              size="xs"
              variant={viewMode() === '3d' ? 'accent' : 'default'}
              onClick={() => setViewMode('3d')}
            >
              3D LIT PBR PREVIEW
            </Button>

            <div class="h-4 w-px bg-[#1c1d1f]" />

            <Button size="xs" variant="default" onClick={rerollSeed}>
              🎲 RE-SEED ({params().seed})
            </Button>

            <div class="h-4 w-px bg-[#1c1d1f]" />

            <Button size="xs" variant="primary" onClick={exportPng}>
              EXPORT MAP PNG
            </Button>
          </div>
        }
      >
        {/* 2D Canvas Viewport */}
        <div class={viewMode() === '2d' ? 'flex items-center justify-center' : 'hidden'}>
          <canvas
            ref={(el) => {
              canvasRef = el;
              if (viewMode() === '2d') props.onRegisterCanvas?.(el);
            }}
            class="shadow-md rounded-[2px]"
            style={{ 'image-rendering': resolution() <= 64 ? 'pixelated' : 'auto' }}
          />
        </div>

        {/* 3D PBR Viewport */}
        <div
          class={`w-full h-full max-h-[75vh] border border-[#1c1d1f] rounded-[4px] overflow-hidden ${
            viewMode() === '3d' ? 'block' : 'hidden'
          }`}
        >
          <MeshViewer diffuseCanvas={() => canvasRef || null} repeat={1} />
        </div>
      </ZoomableViewport>

      {/* Controls Panel */}
      <div class="w-96 shrink-0 min-h-0 bg-[#26282b] border-l border-[#1c1d1f] flex flex-col overflow-y-auto dcc-scroll p-3 gap-3">
        <WorkstationPanel title="PRESETS & OUTPUT" badge="MAP">
          <div class="flex flex-col gap-2">
            <div class="grid grid-cols-2 gap-1">
              {Object.keys(PRESETS).map((p) => (
                <Button size="xs" variant="outline" onClick={() => applyPreset(p)}>
                  {p}
                </Button>
              ))}
            </div>
            <ResolutionStepper
              label="Resolution"
              value={resolution()}
              onChange={(val) => setResolution(val)}
            />
            <Checkbox
              label="Invert Map (Glossiness Mode)"
              checked={params().invertMap}
              onChange={(c) => setParams((p) => ({ ...p, invertMap: c }))}
            />
          </div>
        </WorkstationPanel>

        <WorkstationPanel title="SCRATCHES & DUST" badge="LAYER 1">
          <Slider
            label="Scratches Density"
            value={params().scratchesDensity}
            min={0}
            max={100}
            unit="%"
            onChange={(val) => setParams((p) => ({ ...p, scratchesDensity: val }))}
          />
          <Slider
            label="Scratch Length"
            value={params().scratchesLength}
            min={10}
            max={200}
            unit="px"
            onChange={(val) => setParams((p) => ({ ...p, scratchesLength: val }))}
          />
          <Slider
            label="Dust Speckles Density"
            value={params().dustDensity}
            min={0}
            max={100}
            unit="%"
            onChange={(val) => setParams((p) => ({ ...p, dustDensity: val }))}
          />
        </WorkstationPanel>

        <WorkstationPanel title="GRIME & WATER STAINS" badge="LAYER 2">
          <Slider
            label="Grime Coverage"
            value={params().grimeCoverage}
            min={0}
            max={100}
            unit="%"
            onChange={(val) => setParams((p) => ({ ...p, grimeCoverage: val }))}
          />
          <Slider
            label="Grime Noise Scale"
            value={params().grimeScale}
            min={10}
            max={100}
            onChange={(val) => setParams((p) => ({ ...p, grimeScale: val }))}
          />
          <Slider
            label="Water Stain Rings"
            value={params().stainsCount}
            min={0}
            max={40}
            onChange={(val) => setParams((p) => ({ ...p, stainsCount: val }))}
          />
          <Slider
            label="Contrast Ratio"
            value={params().contrast}
            min={50}
            max={200}
            unit="%"
            onChange={(val) => setParams((p) => ({ ...p, contrast: val }))}
          />
        </WorkstationPanel>
      </div>
    </div>
  );
}
