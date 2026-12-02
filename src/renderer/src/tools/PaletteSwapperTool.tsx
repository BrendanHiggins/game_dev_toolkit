import { createSignal, createEffect, onMount, For } from 'solid-js';
import {
  extractPaletteFromImageData,
  swapPalette,
  exportToGpl,
  exportToHex,
  exportToJson,
  PALETTE_PRESETS,
  ColorSwapMapping,
  PaletteColor,
} from '../lib/palette';
import { useIncomingImage } from '../lib/assetHandoff';
import { loadRandomTexture } from '../lib/bundledTextures';
import { Button } from '../components/ui/Button';
import { Slider } from '../components/ui/Slider';
import { ColorPicker } from '../components/ui/ColorPicker';
import { WorkstationPanel } from '../components/workstation/WorkstationPanel';
import { ZoomableViewport } from '../components/workstation/ZoomableViewport';

export interface ToolProps {
  onRegisterCanvas?: (canvas: HTMLCanvasElement | null) => void;
  onSetStatus?: (status: string) => void;
  onSetResolution?: (res: string) => void;
}

export function PaletteSwapperTool(props: ToolProps) {
  let canvasRef: HTMLCanvasElement | undefined;

  const [sourceImg, setSourceImg] = createSignal<HTMLImageElement | null>(null);
  const [extractedPalette, setExtractedPalette] = createSignal<PaletteColor[]>([]);
  const [mappings, setMappings] = createSignal<ColorSwapMapping[]>([]);
  const [tolerance, setTolerance] = createSignal<number>(25);
  const [showOriginal, setShowOriginal] = createSignal<boolean>(false);

  const loadRandomSample = async () => {
    const tex = await loadRandomTexture();
    setSourceImg(tex.image);
  };

  onMount(() => {
    const hadIncoming = useIncomingImage('paletteswapper', (img, name) => {
      setSourceImg(img);
      props.onSetStatus?.(`LOADED INTO PALETTE SWAPPER: ${name}`);
    });
    if (!hadIncoming) {
      void loadRandomSample();
    }
  });

  // Extract palette whenever source image changes
  createEffect(() => {
    const img = sourceImg();
    if (!img) return;

    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, img.width, img.height);

    const pal = extractPaletteFromImageData(data, 16, 12);
    setExtractedPalette(pal);

    // Default mapping: map to themselves
    const initialMappings: ColorSwapMapping[] = pal.map((p) => ({
      fromHex: p.hex,
      toHex: p.hex,
    }));
    setMappings(initialMappings);
  });

  const renderSwap = () => {
    const img = sourceImg();
    if (!img || !canvasRef) return;

    const w = img.width;
    const h = img.height;
    canvasRef.width = w;
    canvasRef.height = h;

    const ctx = canvasRef.getContext('2d', { willReadFrequently: true })!;
    ctx.imageSmoothingEnabled = false;

    if (showOriginal()) {
      ctx.drawImage(img, 0, 0);
      props.onSetResolution?.(`${w}x${h}`);
      props.onRegisterCanvas?.(canvasRef);
      props.onSetStatus?.('SHOWING ORIGINAL');
      return;
    }

    // Draw source then swap
    ctx.drawImage(img, 0, 0);
    const srcData = ctx.getImageData(0, 0, w, h);
    const swapped = swapPalette(srcData, mappings(), tolerance());
    ctx.putImageData(swapped, 0, 0);

    props.onSetResolution?.(`${w}x${h}`);
    props.onRegisterCanvas?.(canvasRef);
    props.onSetStatus?.('PALETTE SWAPPED');
  };

  createEffect(() => {
    sourceImg();
    mappings();
    tolerance();
    showOriginal();
    renderSwap();
  });

  const applyTargetPreset = (colors: string[]) => {
    const src = extractedPalette();
    const newMappings: ColorSwapMapping[] = src.map((p, idx) => {
      // Map index into preset range
      const targetIdx = Math.min(colors.length - 1, Math.floor((idx / src.length) * colors.length));
      return {
        fromHex: p.hex,
        toHex: colors[targetIdx],
      };
    });
    setMappings(newMappings);
  };

  const updateMapping = (idx: number, newHex: string) => {
    const cur = [...mappings()];
    if (cur[idx]) {
      cur[idx] = { ...cur[idx], toHex: newHex };
      setMappings(cur);
    }
  };

  const handleFileUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => setSourceImg(img);
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const exportPng = () => {
    if (!canvasRef) return;
    const dataUrl = canvasRef.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'palette_swapped.png';
    a.click();
  };

  const exportGplFile = () => {
    const colors = mappings().map((m) => m.toHex);
    const text = exportToGpl(colors, 'Swapped_Palette');
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'swapped_palette.gpl';
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportHexFile = () => {
    const colors = mappings().map((m) => m.toHex);
    const text = exportToHex(colors);
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'swapped_palette.hex';
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportJsonFile = () => {
    const colors = mappings().map((m) => m.toHex);
    const text = exportToJson(colors);
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'swapped_palette.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div class="flex-1 flex min-h-0 min-w-0 overflow-hidden bg-[#2b2d30]">
      {/* Viewport */}
      <ZoomableViewport
        checkerboard
        overlay={
          <div class="flex items-center gap-2 bg-[#26282b]/90 backdrop-blur-xs border border-[#1c1d1f] p-1.5 rounded-[4px] shadow-lg">
            <Button
              size="xs"
              variant={showOriginal() ? 'accent' : 'default'}
              onClick={() => setShowOriginal(!showOriginal())}
            >
              {showOriginal() ? 'VIEWING ORIGINAL' : 'SHOW ORIGINAL'}
            </Button>

            <div class="h-4 w-px bg-[#1c1d1f]" />

            <Button size="xs" variant="primary" onClick={exportPng}>
              EXPORT SWAPPED PNG
            </Button>
            <Button size="xs" variant="default" onClick={exportGplFile}>
              EXPORT .GPL
            </Button>
            <Button size="xs" variant="outline" onClick={exportHexFile}>
              EXPORT .HEX
            </Button>
            <Button size="xs" variant="outline" onClick={exportJsonFile}>
              EXPORT JSON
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
          style={{ 'image-rendering': 'pixelated' }}
        />
      </ZoomableViewport>

      {/* Controls Panel */}
      <div class="w-96 shrink-0 min-h-0 bg-[#26282b] border-l border-[#1c1d1f] flex flex-col overflow-y-auto dcc-scroll p-3 gap-3">
        <WorkstationPanel title="SPRITE INPUT" badge="SOURCE">
          <div class="flex flex-col gap-2">
            <label class="flex items-center justify-center h-7 px-3 text-[11px] bg-[#383b40] hover:bg-[#444850] text-[#f0f3f6] border border-[#1c1d1f] rounded-[3px] cursor-pointer">
              <span>UPLOAD PIXEL ART FILE...</span>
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
            <Slider
              label="Color Match Tolerance"
              value={tolerance()}
              min={0}
              max={80}
              unit="ΔE"
              onChange={(val) => setTolerance(val)}
            />
          </div>
        </WorkstationPanel>

        <WorkstationPanel title="TARGET PALETTE PRESETS" badge="PRESETS">
          <div class="grid grid-cols-2 gap-1.5">
            <For each={PALETTE_PRESETS}>
              {(p) => (
                <button
                  type="button"
                  onClick={() => applyTargetPreset(p.colors)}
                  class="p-1.5 bg-[#1e2022] hover:bg-[#383b40] border border-[#1c1d1f] rounded-[3px] text-left transition-colors cursor-pointer"
                >
                  <div class="text-[10px] font-mono font-bold text-white truncate mb-1">
                    {p.name}
                  </div>
                  <div class="flex h-3 rounded-[2px] overflow-hidden">
                    <For each={p.colors.slice(0, 8)}>
                      {(c) => <div class="flex-1 h-full" style={{ 'background-color': c }} />}
                    </For>
                  </div>
                </button>
              )}
            </For>
          </div>
        </WorkstationPanel>

        <WorkstationPanel title="COLOR REMAPPING SLOTS" badge={`${mappings().length} SLOTS`}>
          <div class="flex flex-col gap-2">
            <For each={mappings()}>
              {(m, idx) => (
                <div class="p-2 bg-[#1e2022] border border-[#1c1d1f] rounded-[3px] flex items-center justify-between gap-2">
                  <div class="flex items-center gap-1.5">
                    <div
                      class="w-5 h-5 rounded-[2px] border border-black/40"
                      style={{ 'background-color': m.fromHex }}
                    />
                    <span class="font-mono text-[10px] text-[#8b949e]">➜</span>
                  </div>
                  <div class="flex-1">
                    <ColorPicker
                      label={`Slot #${idx() + 1}`}
                      value={m.toHex}
                      onChange={(hex) => updateMapping(idx(), hex)}
                    />
                  </div>
                </div>
              )}
            </For>
          </div>
        </WorkstationPanel>
      </div>
    </div>
  );
}
