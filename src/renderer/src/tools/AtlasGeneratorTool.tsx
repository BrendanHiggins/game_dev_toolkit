import { createSignal, createEffect, onMount, For } from 'solid-js';
import {
  packAtlas,
  exportAtlasJson,
  exportAtlasCss,
  SpriteInput,
  AtlasPackResult,
  AtlasOptions,
} from '../lib/atlas';
import { useIncomingImage } from '../lib/assetHandoff';
import { loadRandomTextures, imageToCanvas } from '../lib/bundledTextures';
import { Button } from '../components/ui/Button';
import { Slider } from '../components/ui/Slider';
import { Checkbox } from '../components/ui/Checkbox';
import { ResolutionStepper } from '../components/ui/ResolutionStepper';
import { WorkstationPanel } from '../components/workstation/WorkstationPanel';
import { ZoomableViewport } from '../components/workstation/ZoomableViewport';

export interface ToolProps {
  onRegisterCanvas?: (canvas: HTMLCanvasElement | null) => void;
  onSetStatus?: (status: string) => void;
  onSetResolution?: (res: string) => void;
}

export function AtlasGeneratorTool(props: ToolProps) {
  let atlasCanvasRef: HTMLCanvasElement | undefined;

  const [sprites, setSprites] = createSignal<SpriteInput[]>([]);
  const [packResult, setPackResult] = createSignal<AtlasPackResult | null>(null);

  const [options, setOptions] = createSignal<AtlasOptions>({
    padding: 2,
    powerOfTwo: true,
    trimTransparency: true,
    extrude: 1,
    maxSize: 1024,
  });

  const [showWireframe, setShowWireframe] = createSignal<boolean>(true);

  const loadRandomTexturePack = async () => {
    const loaded = await loadRandomTextures(6);
    const list: SpriteInput[] = loaded.map((tex) => ({
      id: Math.random().toString(),
      name: tex.name,
      canvas: imageToCanvas(tex.image),
      width: tex.image.width,
      height: tex.image.height,
    }));
    setSprites(list);
  };

  onMount(() => {
    const hadIncoming = useIncomingImage('atlasgenerator', (img, name) => {
      const c = imageToCanvas(img);
      setSprites((prev) => [
        ...prev,
        {
          id: Math.random().toString(36).slice(2),
          name,
          canvas: c,
          width: img.width,
          height: img.height,
        },
      ]);
      props.onSetStatus?.(`ADDED TO ATLAS QUEUE: ${name}`);
    });
    if (!hadIncoming) {
      void loadRandomTexturePack();
    }
  });

  const runPacker = () => {
    const list = sprites();
    if (list.length === 0 || !atlasCanvasRef) return;

    props.onSetStatus?.('PACKING TEXTURE ATLAS...');
    const result = packAtlas(list, options());
    setPackResult(result);

    const canvas = atlasCanvasRef;
    canvas.width = result.atlasWidth;
    canvas.height = result.atlasHeight;
    const ctx = canvas.getContext('2d')!;

    // Checkerboard background
    const pattern = ctx.createPattern(createCheckerCanvas(), 'repeat');
    if (pattern) {
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, result.atlasWidth, result.atlasHeight);
    }

    // Draw packed result
    ctx.drawImage(result.canvas, 0, 0);

    // Optional Wireframe bounding boxes
    if (showWireframe()) {
      ctx.lineWidth = 1;
      for (const s of result.packedSprites) {
        ctx.strokeStyle = '#38bdf8';
        ctx.strokeRect(s.x, s.y, s.w, s.h);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.8)';
        ctx.font = '9px monospace';
        ctx.fillText(s.name.replace('.png', ''), s.x + 2, s.y + 10);
      }
    }

    props.onSetResolution?.(`${result.atlasWidth}x${result.atlasHeight}`);
    props.onRegisterCanvas?.(canvas);
    props.onSetStatus?.(`PACKED ${result.packedSprites.length} SPRITES (${result.occupancyPercent}% EFFICIENCY)`);
  };

  createEffect(() => {
    sprites();
    options();
    showWireframe();
    runPacker();
  });

  const createCheckerCanvas = () => {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 16;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#1c1d1f';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#26282b';
    ctx.fillRect(0, 0, 8, 8);
    ctx.fillRect(8, 8, 8, 8);
    return c;
  };

  const handleFileUpload = (files: FileList) => {
    const newItems: SpriteInput[] = [];
    let loaded = 0;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const c = document.createElement('canvas');
          c.width = img.width;
          c.height = img.height;
          const ctx = c.getContext('2d')!;
          ctx.drawImage(img, 0, 0);

          newItems.push({
            id: Math.random().toString(),
            name: file.name,
            canvas: c,
            width: img.width,
            height: img.height,
          });

          loaded++;
          if (loaded === files.length) {
            setSprites([...sprites(), ...newItems]);
          }
        };
        img.src = e.target?.result as string;
      };
      reader.readAsDataURL(file);
    }
  };

  const removeSprite = (id: string) => {
    setSprites(sprites().filter((s) => s.id !== id));
  };

  const exportPng = () => {
    const res = packResult();
    if (!res) return;
    const dataUrl = res.canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'texture_atlas.png';
    a.click();
  };

  const exportJson = () => {
    const res = packResult();
    if (!res) return;
    const jsonText = exportAtlasJson(res.packedSprites, res.atlasWidth, res.atlasHeight);
    const blob = new Blob([jsonText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'texture_atlas.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportCss = () => {
    const res = packResult();
    if (!res) return;
    const cssText = exportAtlasCss(res.packedSprites);
    const blob = new Blob([cssText], { type: 'text/css' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'texture_atlas.css';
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
              variant={showWireframe() ? 'accent' : 'default'}
              onClick={() => setShowWireframe(!showWireframe())}
            >
              {showWireframe() ? 'WIREFRAME: ON' : 'WIREFRAME: OFF'}
            </Button>

            <div class="h-4 w-px bg-[#1c1d1f]" />

            <Button size="xs" variant="primary" onClick={exportPng}>
              EXPORT ATLAS PNG
            </Button>
            <Button size="xs" variant="default" onClick={exportJson}>
              EXPORT JSON MAP
            </Button>
            <Button size="xs" variant="outline" onClick={exportCss}>
              EXPORT CSS RULES
            </Button>
          </div>
        }
      >
        <canvas
          ref={(el) => {
            atlasCanvasRef = el;
            props.onRegisterCanvas?.(el);
          }}
          class="shadow-md rounded-[2px]"
        />
      </ZoomableViewport>

      {/* Controls Panel */}
      <div class="w-96 shrink-0 min-h-0 bg-[#26282b] border-l border-[#1c1d1f] flex flex-col overflow-y-auto dcc-scroll p-3 gap-3">
        <WorkstationPanel title="SPRITE SOURCES" badge={`${sprites().length} ITEMS`}>
          <div class="flex flex-col gap-2">
            <label class="flex items-center justify-center h-7 px-3 text-[11px] bg-[#383b40] hover:bg-[#444850] text-[#f0f3f6] border border-[#1c1d1f] rounded-[3px] cursor-pointer">
              <span>ADD IMAGES (MULTI-SELECT)...</span>
              <input
                type="file"
                multiple
                accept="image/*"
                class="sr-only"
                onChange={(e) => {
                  const files = e.currentTarget.files;
                  if (files) handleFileUpload(files);
                }}
              />
            </label>
            <div class="flex gap-2">
              <Button size="xs" variant="outline" class="flex-1" onClick={() => void loadRandomTexturePack()}>
                LOAD RANDOM TEXTURES
              </Button>
              <Button size="xs" variant="danger" onClick={() => setSprites([])}>
                CLEAR ALL
              </Button>
            </div>

            {/* Sprites List */}
            <div class="max-h-40 overflow-y-auto dcc-scroll flex flex-col gap-1 pr-1">
              <For each={sprites()}>
                {(s) => (
                  <div class="flex items-center justify-between p-1.5 bg-[#1e2022] border border-[#1c1d1f] rounded-[2px] font-mono text-[10px]">
                    <div class="flex items-center gap-2 truncate">
                      <span class="w-2 h-2 rounded-full bg-[#007acc]" />
                      <span class="truncate text-white">{s.name}</span>
                    </div>
                    <div class="flex items-center gap-2">
                      <span class="text-[#8b949e]">{s.width}x{s.height}</span>
                      <button
                        type="button"
                        onClick={() => removeSprite(s.id)}
                        class="text-[#ef4444] hover:text-white px-1 cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                )}
              </For>
            </div>
          </div>
        </WorkstationPanel>

        <WorkstationPanel title="PACKING CONFIGURATION" badge="ATLAS">
          <Slider
            label="Sprite Padding"
            value={options().padding}
            min={0}
            max={16}
            unit="px"
            onChange={(val) => setOptions((o) => ({ ...o, padding: val }))}
          />
          <Slider
            label="Edge Extrusion (Bleed)"
            value={options().extrude}
            min={0}
            max={4}
            unit="px"
            onChange={(val) => setOptions((o) => ({ ...o, extrude: val }))}
          />
          <Checkbox
            label="Force Power-of-Two (POT)"
            checked={options().powerOfTwo}
            onChange={(c) => setOptions((o) => ({ ...o, powerOfTwo: c }))}
          />
          <Checkbox
            label="Trim Transparent Borders"
            checked={options().trimTransparency}
            onChange={(c) => setOptions((o) => ({ ...o, trimTransparency: c }))}
          />
          <ResolutionStepper
            label="Max Atlas Dimension"
            value={options().maxSize}
            onChange={(val) => setOptions((o) => ({ ...o, maxSize: val }))}
          />
        </WorkstationPanel>

        <WorkstationPanel title="TELEMETRY & EFFICIENCY" badge="METRICS">
          <div class="grid grid-cols-2 gap-2 font-mono text-[11px]">
            <div class="p-2 bg-[#1e2022] border border-[#1c1d1f] rounded-[3px]">
              <div class="text-[#8b949e] text-[9px] uppercase">RESOLUTION</div>
              <div class="text-white font-bold text-[13px]">
                {packResult()?.atlasWidth || 0}x{packResult()?.atlasHeight || 0}
              </div>
            </div>
            <div class="p-2 bg-[#1e2022] border border-[#1c1d1f] rounded-[3px]">
              <div class="text-[#8b949e] text-[9px] uppercase">OCCUPANCY</div>
              <div class="text-[#22c55e] font-bold text-[13px]">
                {packResult()?.occupancyPercent || 0}%
              </div>
            </div>
          </div>
        </WorkstationPanel>
      </div>
    </div>
  );
}
