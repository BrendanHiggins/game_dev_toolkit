import { createSignal, createEffect, onMount, For } from 'solid-js';
import {
  crushVram,
  DEFAULT_VRAM_SETTINGS,
  VramCrushSettings,
  VramMemoryStats,
  VramColorFormat,
  VramDither,
} from '../lib/vramCrush';
import { useIncomingImage } from '../lib/assetHandoff';
import { loadRandomTexture } from '../lib/bundledTextures';
import { Button } from '../components/ui/Button';
import { Select } from '../components/ui/Select';
import { Checkbox } from '../components/ui/Checkbox';
import { ResolutionStepper } from '../components/ui/ResolutionStepper';
import { WorkstationPanel } from '../components/workstation/WorkstationPanel';
import { ZoomableViewport } from '../components/workstation/ZoomableViewport';

export interface ToolProps {
  onRegisterCanvas?: (canvas: HTMLCanvasElement | null) => void;
  onSetStatus?: (status: string) => void;
  onSetResolution?: (res: string) => void;
}

export function VramCrushTool(props: ToolProps) {
  let mainCanvasRef: HTMLCanvasElement | undefined;

  const [sourceImg, setSourceImg] = createSignal<HTMLImageElement | null>(null);
  const [settings, setSettings] = createSignal<VramCrushSettings>({ ...DEFAULT_VRAM_SETTINGS });
  const [stats, setStats] = createSignal<VramMemoryStats | null>(null);
  const [mipCanvases, setMipCanvases] = createSignal<HTMLCanvasElement[]>([]);
  const [viewMode, setViewMode] = createSignal<'crushed' | 'split' | 'original' | 'mipmaps'>('crushed');

  const loadRandomSample = async () => {
    const tex = await loadRandomTexture();
    setSourceImg(tex.image);
  };

  onMount(() => {
    const hadIncoming = useIncomingImage('vramcrush', (img, name) => {
      setSourceImg(img);
      props.onSetStatus?.(`LOADED INTO VRAM CRUSH: ${name}`);
    });
    if (!hadIncoming) {
      void loadRandomSample();
    }
  });

  const renderOptimization = () => {
    const img = sourceImg();
    if (!img || !mainCanvasRef) return;

    props.onSetStatus?.('OPTIMIZING VRAM FOOTPRINT...');

    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = img.width;
    srcCanvas.height = img.height;
    srcCanvas.getContext('2d')!.drawImage(img, 0, 0);

    const { canvas: crushedCanvas, stats: newStats, mipCanvases: mips } = crushVram(
      srcCanvas,
      settings(),
    );
    setStats(newStats);
    setMipCanvases(mips);

    const vm = viewMode();
    const w = crushedCanvas.width;
    const h = crushedCanvas.height;

    if (vm === 'mipmaps') {
      // Draw horizontal mipmap chain strip
      let totalW = 0;
      for (const m of mips) totalW += m.width + 4;
      mainCanvasRef.width = Math.max(w, totalW);
      mainCanvasRef.height = h;

      const ctx = mainCanvasRef.getContext('2d')!;
      ctx.fillStyle = '#161719';
      ctx.fillRect(0, 0, mainCanvasRef.width, h);

      let curX = 0;
      for (let i = 0; i < mips.length; i++) {
        const m = mips[i];
        ctx.drawImage(m, curX, (h - m.height) / 2);
        ctx.strokeStyle = '#007acc';
        ctx.strokeRect(curX, (h - m.height) / 2, m.width, m.height);
        curX += m.width + 4;
      }
    } else if (vm === 'original') {
      mainCanvasRef.width = img.width;
      mainCanvasRef.height = img.height;
      mainCanvasRef.getContext('2d')!.drawImage(img, 0, 0);
    } else if (vm === 'split') {
      mainCanvasRef.width = w;
      mainCanvasRef.height = h;
      const ctx = mainCanvasRef.getContext('2d')!;
      ctx.drawImage(srcCanvas, 0, 0, w, h);

      ctx.save();
      ctx.beginPath();
      ctx.rect(w / 2, 0, w / 2, h);
      ctx.clip();
      ctx.drawImage(crushedCanvas, 0, 0);
      ctx.restore();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, h);
      ctx.stroke();
    } else {
      mainCanvasRef.width = w;
      mainCanvasRef.height = h;
      mainCanvasRef.getContext('2d')!.drawImage(crushedCanvas, 0, 0);
    }

    props.onSetResolution?.(`${w}x${h}`);
    props.onRegisterCanvas?.(mainCanvasRef);
    props.onSetStatus?.(`VRAM REDUCTION: ${newStats.savingsPercent}%`);
  };

  createEffect(() => {
    sourceImg();
    settings();
    viewMode();
    renderOptimization();
  });

  const handleFileUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => setSourceImg(img);
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const exportCrushedPng = () => {
    if (!mainCanvasRef) return;
    const dataUrl = mainCanvasRef.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `vram_crushed_${settings().format}.png`;
    a.click();
  };

  return (
    <div class="flex-1 flex min-h-0 min-w-0 overflow-hidden bg-[#2b2d30]">
      {/* Viewport */}
      <ZoomableViewport
        overlay={
          <div class="flex items-center gap-2 bg-[#26282b]/90 backdrop-blur-xs border border-[#1c1d1f] p-1.5 rounded-[4px] shadow-lg">
            <Button
              size="xs"
              variant={viewMode() === 'crushed' ? 'accent' : 'default'}
              onClick={() => setViewMode('crushed')}
            >
              CRUSHED TEXTURE
            </Button>
            <Button
              size="xs"
              variant={viewMode() === 'split' ? 'accent' : 'default'}
              onClick={() => setViewMode('split')}
            >
              SPLIT (RAW / CRUSHED)
            </Button>
            <Button
              size="xs"
              variant={viewMode() === 'mipmaps' ? 'accent' : 'default'}
              onClick={() => setViewMode('mipmaps')}
            >
              MIPMAP CHAIN ({mipCanvases().length} LEVELS)
            </Button>
            <Button
              size="xs"
              variant={viewMode() === 'original' ? 'accent' : 'default'}
              onClick={() => setViewMode('original')}
            >
              ORIGINAL
            </Button>

            <div class="h-4 w-px bg-[#1c1d1f]" />

            <Button size="xs" variant="primary" onClick={exportCrushedPng}>
              EXPORT CRUSHED PNG
            </Button>
          </div>
        }
      >
        <canvas
          ref={(el) => {
            mainCanvasRef = el;
            props.onRegisterCanvas?.(el);
          }}
          class="shadow-md rounded-[2px]"
          style={{
            'image-rendering':
              settings().powerOfTwo && settings().potDimension <= 64
                ? 'pixelated'
                : 'auto',
          }}
        />
      </ZoomableViewport>

      {/* Controls Panel */}
      <div class="w-96 shrink-0 min-h-0 bg-[#26282b] border-l border-[#1c1d1f] flex flex-col overflow-y-auto dcc-scroll p-3 gap-3">
        <WorkstationPanel title="INPUT ASSET" badge="SOURCE">
          <div class="flex flex-col gap-2">
            <label class="flex items-center justify-center h-7 px-3 text-[11px] bg-[#383b40] hover:bg-[#444850] text-[#f0f3f6] border border-[#1c1d1f] rounded-[3px] cursor-pointer">
              <span>UPLOAD TEXTURE FILE...</span>
              <input
                type="file"
                accept="image/*"
                class="sr-only"
                onChange={(e) => {
                  const f = e.currentTarget.files?.[0];
                  if (f) handleFileUpload(f);
                }}
              />
            </label>
            <Button size="xs" variant="outline" onClick={() => void loadRandomSample()}>
              LOAD RANDOM TEXTURE
            </Button>
          </div>
        </WorkstationPanel>

        <WorkstationPanel title="VRAM COLOR DEPTH" badge="QUANTIZATION">
          <Select
            label="Target Bit Depth / Format"
            value={settings().format}
            options={[
              { label: '16-bit RGB 565 (50% VRAM Reduction)', value: 'rgb565' },
              { label: '16-bit RGBA 4444 (Alpha Support)', value: 'rgba4444' },
              { label: '8-bit RGB 3:3:2 (75% VRAM Reduction)', value: 'rgb332_8bit' },
              { label: '4-bit 16-Color Indexed (87.5% Reduction)', value: 'indexed_4bit' },
              { label: '32-bit RGBA 8888 (Uncompressed Baseline)', value: 'rgba32' },
            ]}
            onChange={(val) => setSettings((s) => ({ ...s, format: val as VramColorFormat }))}
          />

          <Select
            label="Dithering Engine"
            value={settings().dither}
            options={[
              { label: '4x4 Ordered Bayer Matrix (Retro Dither)', value: 'bayer' },
              { label: 'Floyd-Steinberg Error Diffusion', value: 'floyd' },
              { label: 'None (Posterized / Hard Cut)', value: 'none' },
            ]}
            onChange={(val) => setSettings((s) => ({ ...s, dither: val as VramDither }))}
          />
        </WorkstationPanel>

        <WorkstationPanel title="POWER-OF-TWO & MIPMAPS" badge="GPU">
          <Checkbox
            label="Force Power-of-Two (POT)"
            checked={settings().powerOfTwo}
            onChange={(c) => setSettings((s) => ({ ...s, powerOfTwo: c }))}
          />

          {settings().powerOfTwo && (
            <ResolutionStepper
              label="POT Dimension"
              value={settings().potDimension}
              onChange={(val) => setSettings((s) => ({ ...s, potDimension: val }))}
            />
          )}

          <Checkbox
            label="Generate Mipmap Pyramid Chain (+33% VRAM)"
            checked={settings().generateMipmaps}
            onChange={(c) => setSettings((s) => ({ ...s, generateMipmaps: c }))}
          />
        </WorkstationPanel>

        <WorkstationPanel title="VRAM MEMORY TELEMETRY" badge="METRICS">
          <div class="grid grid-cols-2 gap-2 font-mono text-[11px]">
            <div class="p-2 bg-[#1e2022] border border-[#1c1d1f] rounded-[3px]">
              <div class="text-[#8b949e] text-[9px] uppercase">UNCOMPRESSED</div>
              <div class="text-white font-bold text-[13px]">
                {((stats()?.uncompressedBytes || 0) / 1024).toFixed(1)} KB
              </div>
              <div class="text-[#8b949e] text-[9px]">32 bpp RGBA</div>
            </div>

            <div class="p-2 bg-[#1e2022] border border-[#1c1d1f] rounded-[3px]">
              <div class="text-[#8b949e] text-[9px] uppercase">CRUSHED VRAM</div>
              <div class="text-[#22c55e] font-bold text-[13px]">
                {((stats()?.crushedBytes || 0) / 1024).toFixed(1)} KB
              </div>
              <div class="text-[#8b949e] text-[9px]">{stats()?.bitsPerPixel} bpp</div>
            </div>
          </div>

          <div class="p-2 bg-[#1e2022] border border-[#1c1d1f] rounded-[3px] font-mono text-[11px] flex items-center justify-between">
            <span class="text-[#8b949e] uppercase text-[9px]">TOTAL VRAM SAVINGS:</span>
            <span class="text-[#007acc] font-bold text-[14px]">
              {stats()?.savingsPercent || 0}% REDUCTION
            </span>
          </div>
        </WorkstationPanel>
      </div>
    </div>
  );
}
