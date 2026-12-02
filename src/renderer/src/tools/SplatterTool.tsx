import { createSignal, createEffect, onMount } from 'solid-js';
import { Button } from '../components/ui/Button';
import { Slider } from '../components/ui/Slider';
import { Select } from '../components/ui/Select';
import { Checkbox } from '../components/ui/Checkbox';
import { ColorPicker } from '../components/ui/ColorPicker';
import { ResolutionStepper } from '../components/ui/ResolutionStepper';
import { WorkstationPanel } from '../components/workstation/WorkstationPanel';
import { ZoomableViewport } from '../components/workstation/ZoomableViewport';
import { createSplatterRNG } from '../lib/procedural';

export interface ToolProps {
  onRegisterCanvas?: (canvas: HTMLCanvasElement | null) => void;
  onSetStatus?: (status: string) => void;
  onSetResolution?: (res: string) => void;
}

export function SplatterTool(props: ToolProps) {
  let canvasRef: HTMLCanvasElement | undefined;

  const [resolution, setResolution] = createSignal<number>(256);
  const [chaos, setChaos] = createSignal<number>(8);
  const [spread, setSpread] = createSignal<number>(0.5);
  const [opacity, setOpacity] = createSignal<number>(1);
  const [angle, setAngle] = createSignal<number>(0);
  const [blur, setBlur] = createSignal<number>(0);
  const [layerCount, setLayerCount] = createSignal<number>(1);
  const [symmetryAxes, setSymmetryAxes] = createSignal<number>(1);

  const [gradientColor1, setGradientColor1] = createSignal<string>('#e11d48');
  const [gradientColor2, setGradientColor2] = createSignal<string>('#881337');
  const [splatterPattern, setSplatterPattern] = createSignal<'random' | 'starburst' | 'circular' | 'chaotic'>('random');

  const [holePoking, setHolePoking] = createSignal<boolean>(false);
  const [holeCount, setHoleCount] = createSignal<number>(600);
  const [seed, setSeed] = createSignal<number>(1337);

  const createRNG = createSplatterRNG;

  const renderSplatter = () => {
    if (!canvasRef) return;
    props.onSetStatus?.('GENERATING SPLATTER...');

    const res = resolution();
    canvasRef.width = res;
    canvasRef.height = res;
    const ctx = canvasRef.getContext('2d')!;
    ctx.clearRect(0, 0, res, res);

    const rng = createRNG(seed());
    const cx = res / 2;
    const cy = res / 2;

    const layers = layerCount();
    for (let l = 0; l < layers; l++) {
      const gradOuter = Math.max(1, res * spread());
      const gradInner = Math.min(5, gradOuter * 0.1);
      const grad = ctx.createRadialGradient(cx, cy, gradInner, cx, cy, gradOuter);
      grad.addColorStop(0, gradientColor1());
      grad.addColorStop(1, gradientColor2());
      ctx.fillStyle = grad;
      ctx.globalAlpha = opacity();
      if (blur() > 0) {
        ctx.filter = `blur(${blur()}px)`;
      } else {
        ctx.filter = 'none';
      }

      const axes = symmetryAxes();
      const numDrops = 30 + chaos() * 12;

      for (let i = 0; i < numDrops; i++) {
        let r = 0;
        let theta = 0;

        switch (splatterPattern()) {
          case 'starburst':
            r = Math.pow(rng(), 0.5) * (res * 0.45 * spread());
            theta = rng() * Math.PI * 2;
            break;
          case 'circular':
            r = rng() * (res * 0.4 * spread());
            theta = rng() * Math.PI * 2;
            break;
          case 'chaotic':
            r = Math.pow(rng(), 1.5) * (res * 0.48 * spread());
            theta = (rng() * Math.PI * 2) + Math.sin(r * 0.1) * chaos();
            break;
          case 'random':
          default:
            r = Math.pow(rng(), 0.8) * (res * 0.45 * spread());
            theta = rng() * Math.PI * 2;
            break;
        }

        const dropRadius = Math.max(1.5, (1 - r / (res * 0.5)) * (4 + chaos() * 0.8) * rng());

        for (let a = 0; a < axes; a++) {
          const symAngle = theta + (a * (Math.PI * 2)) / axes + (angle() * Math.PI) / 180;
          const px = cx + Math.cos(symAngle) * r;
          const py = cy + Math.sin(symAngle) * r;

          ctx.beginPath();
          ctx.arc(px, py, dropRadius, 0, Math.PI * 2);
          ctx.fill();

          // Sub droplets / spray
          if (rng() > 0.6) {
            const sprayDist = dropRadius * (1.5 + rng() * 2);
            const sprayAngle = symAngle + (rng() - 0.5);
            ctx.beginPath();
            ctx.arc(
              px + Math.cos(sprayAngle) * sprayDist,
              py + Math.sin(sprayAngle) * sprayDist,
              dropRadius * 0.4,
              0,
              Math.PI * 2
            );
            ctx.fill();
          }
        }
      }

      // Center main splat blob
      ctx.beginPath();
      const centerRadius = (res * 0.08 + chaos() * 2) * spread();
      ctx.arc(cx, cy, centerRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hole poking (e.g. porous organic splatter or mask)
    if (holePoking()) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.filter = 'none';
      const holes = holeCount();
      for (let h = 0; h < holes; h++) {
        const hr = Math.pow(rng(), 0.6) * (res * 0.4 * spread());
        const ht = rng() * Math.PI * 2;
        const hx = cx + Math.cos(ht) * hr;
        const hy = cy + Math.sin(ht) * hr;
        const holeSize = 1 + rng() * 2.5;

        ctx.beginPath();
        ctx.arc(hx, hy, holeSize, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    ctx.filter = 'none';
    ctx.globalAlpha = 1.0;

    props.onSetResolution?.(`${res}x${res}`);
    props.onRegisterCanvas?.(canvasRef);
    props.onSetStatus?.('READY');
  };

  onMount(() => {
    renderSplatter();
  });

  createEffect(() => {
    resolution();
    chaos();
    spread();
    opacity();
    angle();
    blur();
    layerCount();
    symmetryAxes();
    gradientColor1();
    gradientColor2();
    splatterPattern();
    holePoking();
    holeCount();
    seed();
    renderSplatter();
  });

  const handleExport = async () => {
    if (!canvasRef) return;
    const dataUrl = canvasRef.toDataURL('image/png');
    if (window.api?.saveImage) {
      await window.api.saveImage(dataUrl, 'splatter_export.png');
    } else {
      const a = document.createElement('a');
      a.download = 'splatter_export.png';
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
              onClick={() => setSeed(Math.floor(Math.random() * 999999))}
            >
              RANDOMIZE SPLAT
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
          style={{ 'image-rendering': resolution() <= 64 ? 'pixelated' : 'auto' }}
        />
      </ZoomableViewport>

      {/* Right Controls Panel */}
      <div class="w-96 shrink-0 min-h-0 bg-[#26282b] border-l border-[#1c1d1f] flex flex-col overflow-y-auto dcc-scroll p-3 gap-3">
        <WorkstationPanel title="SPLATTER DYNAMICS" badge="SHAPE">
          <Select
            label="Splatter Pattern"
            value={splatterPattern()}
            options={[
              { label: 'Organic Random', value: 'random' },
              { label: 'Starburst Directional', value: 'starburst' },
              { label: 'Circular Radial', value: 'circular' },
              { label: 'Chaotic Swirl', value: 'chaotic' },
            ]}
            onChange={(val) => setSplatterPattern(val as any)}
          />

          <Slider
            label="Chaos / Density"
            value={chaos()}
            min={1}
            max={20}
            onChange={(val) => setChaos(val)}
          />

          <Slider
            label="Spread Radius"
            value={Math.round(spread() * 100)}
            min={10}
            max={100}
            unit="%"
            onChange={(val) => setSpread(val / 100)}
          />

          <Slider
            label="Rotation Angle"
            value={angle()}
            min={0}
            max={360}
            unit="°"
            onChange={(val) => setAngle(val)}
          />

          <Slider
            label="Radial Symmetry"
            value={symmetryAxes()}
            min={1}
            max={8}
            onChange={(val) => setSymmetryAxes(val)}
          />
        </WorkstationPanel>

        <WorkstationPanel title="COLOR & MATERIAL" badge="TINT">
          <div class="grid grid-cols-2 gap-2">
            <ColorPicker
              label="Center Core"
              value={gradientColor1()}
              onChange={(c) => setGradientColor1(c)}
            />
            <ColorPicker
              label="Outer Droplets"
              value={gradientColor2()}
              onChange={(c) => setGradientColor2(c)}
            />
          </div>

          <Slider
            label="Opacity"
            value={Math.round(opacity() * 100)}
            min={10}
            max={100}
            unit="%"
            onChange={(val) => setOpacity(val / 100)}
          />

          <Slider
            label="Edge Softness / Blur"
            value={blur()}
            min={0}
            max={8}
            unit="px"
            onChange={(val) => setBlur(val)}
          />

          <div class="pt-2 border-t border-[#1c1d1f] flex flex-col gap-2">
            <Checkbox
              label="Enable Porous Hole Poking"
              checked={holePoking()}
              onChange={(c) => setHolePoking(c)}
            />
            {holePoking() && (
              <Slider
                label="Hole Density"
                value={holeCount()}
                min={100}
                max={1500}
                onChange={(val) => setHoleCount(val)}
              />
            )}
          </div>
        </WorkstationPanel>

        <WorkstationPanel title="RESOLUTION" badge="OUTPUT">
          <ResolutionStepper
            label="Canvas Dimensions"
            value={resolution()}
            onChange={(val) => setResolution(val)}
          />
        </WorkstationPanel>
      </div>
    </div>
  );
}
