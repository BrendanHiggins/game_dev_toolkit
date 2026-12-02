import { createSignal, createEffect, onMount, Show, For } from 'solid-js';
import { createStore } from 'solid-js/store';
import {
  OverlayLayerConfig,
  OverlayLayerId,
  OverlayMaskLogic,
  compositeOverlayEngine,
  createDefaultOverlayLayers,
  generateOverlayNoiseCanvas,
} from '../lib/overlayEngine';
import { BLEND_MODE_OPTIONS, BlendMode } from '../lib/imageBlend';
import { useIncomingImage } from '../lib/assetHandoff';
import { imageToCanvas, loadRandomTexture } from '../lib/bundledTextures';
import { Button } from '../components/ui/Button';
import { Slider } from '../components/ui/Slider';
import { Select } from '../components/ui/Select';
import { Checkbox } from '../components/ui/Checkbox';
import { ColorPicker } from '../components/ui/ColorPicker';
import { WorkstationPanel } from '../components/workstation/WorkstationPanel';
import { ZoomableViewport } from '../components/workstation/ZoomableViewport';

export interface ToolProps {
  onRegisterCanvas?: (canvas: HTMLCanvasElement | null) => void;
  onSetStatus?: (status: string) => void;
  onSetResolution?: (res: string) => void;
}

type ActiveTab = 'base' | OverlayLayerId;

export function OverlayEngineTool(props: ToolProps) {
  let canvasRef: HTMLCanvasElement | undefined;
  let fileInputRef: HTMLInputElement | undefined;
  let pendingTarget: ActiveTab = 'base';

  const [baseCanvas, setBaseCanvas] = createSignal<HTMLCanvasElement | null>(null);
  const [baseLabel, setBaseLabel] = createSignal<string>('NO BASE LOADED');
  const [layers, setLayers] = createStore<OverlayLayerConfig[]>(
    createDefaultOverlayLayers(),
  );
  const [activeTab, setActiveTab] = createSignal<ActiveTab>('base');
  const [showOriginal, setShowOriginal] = createSignal<boolean>(false);
  const [copyFeedback, setCopyFeedback] = createSignal<boolean>(false);

  const loadInitialSetup = async () => {
    const tex = await loadRandomTexture();
    const base = imageToCanvas(tex.image);
    setBaseCanvas(base);
    setBaseLabel(`${tex.name} (${base.width}×${base.height})`);

    // Pre-populate Layer B with procedural moss/grime noise so engine previews immediately
    const noiseW = Math.min(256, base.width);
    const noiseH = Math.min(256, base.height);
    const seed = 1337;
    setLayers(0, {
      sourceCanvas: generateOverlayNoiseCanvas(noiseW, noiseH, seed),
      sourceLabel: `NOISE #${seed}`,
      tintEnabled: true,
      tintColor: '#389e0d',
      maskLogic: 'luma_hide_white',
      blendMode: 'multiply',
      opacity: 65,
      visible: true,
      noiseSeed: seed,
    });
  };

  onMount(() => {
    const hadIncoming = useIncomingImage('overlayengine', (img, name) => {
      const c = imageToCanvas(img);
      setBaseCanvas(c);
      setBaseLabel(`${name} (${c.width}×${c.height})`);
      props.onSetStatus?.(`LOADED BASE INTO OVERLAY ENGINE: ${name}`);
    });
    if (!hadIncoming) {
      void loadInitialSetup();
    }
  });

  const activeLayerIndex = (): number => {
    const t = activeTab();
    if (t === 'base') return -1;
    return layers.findIndex((l) => l.id === t);
  };

  const renderPipeline = () => {
    const base = baseCanvas();
    const canvas = canvasRef;
    if (!base || !canvas) return;

    canvas.width = base.width;
    canvas.height = base.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.clearRect(0, 0, base.width, base.height);

    if (showOriginal()) {
      ctx.drawImage(base, 0, 0);
      props.onSetResolution?.(`${base.width}x${base.height}`);
      props.onRegisterCanvas?.(canvas);
      props.onSetStatus?.('VIEWING BASE LAYER (A)');
      return;
    }

    const composited = compositeOverlayEngine(base, layers);
    ctx.drawImage(composited, 0, 0);

    props.onSetResolution?.(`${composited.width}x${composited.height}`);
    props.onRegisterCanvas?.(canvas);

    const activeCount = layers.filter((l) => l.visible && l.sourceCanvas).length;
    props.onSetStatus?.(
      `OVERLAY ENGINE READY (${activeCount} ACTIVE OVERLAY${activeCount === 1 ? '' : 'S'})`,
    );
  };

  createEffect(() => {
    baseCanvas();
    showOriginal();
    for (let i = 0; i < layers.length; i++) {
      layers[i].visible;
      layers[i].sourceCanvas;
      layers[i].maskLogic;
      layers[i].tintEnabled;
      layers[i].tintColor;
      layers[i].blendMode;
      layers[i].opacity;
      layers[i].rotation;
      layers[i].scale;
      layers[i].offsetX;
      layers[i].offsetY;
    }
    renderPipeline();
  });

  const applyImageToTarget = (
    img: HTMLImageElement,
    label: string,
    target: ActiveTab,
  ) => {
    const c = imageToCanvas(img);
    if (target === 'base') {
      setBaseCanvas(c);
      setBaseLabel(`${label} (${c.width}×${c.height})`);
      return;
    }
    const idx = layers.findIndex((l) => l.id === target);
    if (idx !== -1) {
      setLayers(idx, {
        sourceCanvas: c,
        sourceLabel: `${label} (${c.width}×${c.height})`,
        visible: true,
      });
    }
  };

  const handleFileUpload = (file: File, target: ActiveTab) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      if (!result) return;
      const img = new Image();
      img.onload = () => applyImageToTarget(img, file.name, target);
      img.src = result;
    };
    reader.readAsDataURL(file);
  };

  const importImageFor = async (target: ActiveTab) => {
    if (window.api?.openImage) {
      const res = await window.api.openImage();
      if (!res.canceled && res.dataUrl) {
        const img = new Image();
        img.onload = () =>
          applyImageToTarget(img, res.fileName ?? 'IMPORTED IMAGE', target);
        img.src = res.dataUrl;
      }
      return;
    }
    pendingTarget = target;
    fileInputRef?.click();
  };

  const loadRandomBase = async () => {
    const tex = await loadRandomTexture();
    const base = imageToCanvas(tex.image);
    setBaseCanvas(base);
    setBaseLabel(`${tex.name} (${base.width}×${base.height})`);
  };

  const loadRandomLayerTexture = async (idx: number) => {
    const tex = await loadRandomTexture();
    const c = imageToCanvas(tex.image);
    setLayers(idx, {
      sourceCanvas: c,
      sourceLabel: `${tex.name} (${c.width}×${c.height})`,
      visible: true,
    });
  };

  const generateLayerNoise = (idx: number, customSeed?: number) => {
    const base = baseCanvas();
    const w = Math.min(256, base?.width ?? 256);
    const h = Math.min(256, base?.height ?? 256);
    const seed = customSeed ?? Math.floor(Math.random() * 99999);
    setLayers(idx, {
      sourceCanvas: generateOverlayNoiseCanvas(w, h, seed),
      sourceLabel: `NOISE #${seed}`,
      noiseSeed: seed,
      visible: true,
    });
  };

  const randomizeLayer = (idx: number) => {
    const cur = layers[idx];
    const nextRot = Math.floor(Math.random() * 360);
    const nextScale = Number((0.5 + Math.random() * 2.0).toFixed(2));
    const nextOffX = Math.floor(Math.random() * 61) - 30;
    const nextOffY = Math.floor(Math.random() * 61) - 30;
    const isNoiseOrEmpty =
      !cur.sourceCanvas || cur.sourceLabel.startsWith('NOISE #');

    if (isNoiseOrEmpty) {
      generateLayerNoise(idx);
    }
    setLayers(idx, {
      rotation: nextRot,
      scale: nextScale,
      offsetX: nextOffX,
      offsetY: nextOffY,
    });
  };

  const randomizeAllLayers = () => {
    const hasAny = layers.some((l) => Boolean(l.sourceCanvas));
    if (!hasAny) {
      randomizeLayer(0);
      return;
    }
    for (let i = 0; i < layers.length; i++) {
      if (layers[i].sourceCanvas) {
        randomizeLayer(i);
      }
    }
  };

  const handleCopy = async () => {
    if (!canvasRef) return;
    const dataUrl = canvasRef.toDataURL('image/png');
    if (window.api?.copyImageToClipboard) {
      await window.api.copyImageToClipboard(dataUrl);
    } else if (navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvasRef!.toBlob((b) => resolve(b), 'image/png'),
      );
      if (blob) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      }
    }
    setCopyFeedback(true);
    props.onSetStatus?.('COPIED PNG TO CLIPBOARD');
    window.setTimeout(() => setCopyFeedback(false), 1500);
  };

  const handleExport = async () => {
    if (!canvasRef) return;
    const dataUrl = canvasRef.toDataURL('image/png');
    if (window.api?.saveImage) {
      const res = await window.api.saveImage(dataUrl, 'overlay_engine_render.png');
      if (!res.canceled && res.filePath) {
        props.onSetStatus?.(`EXPORTED: ${res.filePath}`);
      }
      return;
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'overlay_engine_render.png';
    a.click();
  };

  return (
    <div class="flex-1 flex min-h-0 min-w-0 overflow-hidden bg-[#2b2d30]">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        class="sr-only"
        onChange={(e) => {
          const f = e.currentTarget.files?.[0];
          if (f) handleFileUpload(f, pendingTarget);
          e.currentTarget.value = '';
        }}
      />

      {/* Viewport */}
      <ZoomableViewport
        checkerboard
        overlay={
          <div class="flex items-center gap-1.5 bg-[#26282b]/90 backdrop-blur-xs border border-[#1c1d1f] p-1.5 rounded-[4px] shadow-lg">
            <Button
              size="xs"
              variant={showOriginal() ? 'accent' : 'default'}
              onClick={() => setShowOriginal(!showOriginal())}
            >
              {showOriginal() ? 'VIEWING BASE (A)' : 'SHOW ORIGINAL'}
            </Button>

            <Button size="xs" variant="outline" onClick={randomizeAllLayers}>
              RANDOMIZE LAYERS
            </Button>

            <div class="h-4 w-px bg-[#1c1d1f] mx-0.5" />

            <Button
              size="xs"
              variant={copyFeedback() ? 'accent' : 'default'}
              onClick={() => void handleCopy()}
            >
              {copyFeedback() ? 'COPIED' : 'COPY'}
            </Button>
            <Button size="xs" variant="primary" onClick={() => void handleExport()}>
              EXPORT RENDER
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
        />
      </ZoomableViewport>

      {/* Controls Sidebar */}
      <div class="w-96 shrink-0 min-h-0 bg-[#26282b] border-l border-[#1c1d1f] flex flex-col overflow-y-auto dcc-scroll p-3 gap-3">
        {/* Layer Tabs Strip: LYR A [BASE] + LYR B-E */}
        <div class="grid grid-cols-5 gap-1 p-1 bg-[#1b1c1f] border border-[#1c1d1f] rounded-[3px]">
          <button
            type="button"
            onClick={() => setActiveTab('base')}
            class={`h-7 rounded-[2px] font-mono text-[10px] font-semibold cursor-pointer border transition-colors ${
              activeTab() === 'base'
                ? 'bg-[#0e70c0] text-white border-[#005f9e]'
                : 'bg-[#26282b] hover:bg-[#32353a] text-[#cbd5e1] border-[#1c1d1f]'
            }`}
            title="Base Source (Layer A)"
          >
            LYR A
          </button>
          <For each={layers}>
            {(layer) => {
              const isSelected = () => activeTab() === layer.id;
              const isActiveOverlay = () =>
                Boolean(layer.sourceCanvas) && layer.visible;
              return (
                <button
                  type="button"
                  onClick={() => setActiveTab(layer.id)}
                  class={`h-7 rounded-[2px] font-mono text-[10px] font-semibold cursor-pointer border transition-colors flex items-center justify-center gap-1 ${
                    isSelected()
                      ? 'bg-[#0e70c0] text-white border-[#005f9e]'
                      : 'bg-[#26282b] hover:bg-[#32353a] text-[#cbd5e1] border-[#1c1d1f]'
                  }`}
                >
                  <span>{layer.label.replace('LYR ', '')}</span>
                  <span
                    class={`w-1.5 h-1.5 rounded-full ${
                      isActiveOverlay()
                        ? 'bg-[#4ade80]'
                        : layer.sourceCanvas
                          ? 'bg-[#64748b]'
                          : 'bg-transparent'
                    }`}
                  />
                </button>
              );
            }}
          </For>
        </div>

        {/* Layer A (Base) Inspector */}
        <Show when={activeTab() === 'base'}>
          <WorkstationPanel
            title="01 // BASE SOURCE (LYR A)"
            badge={
              baseCanvas()
                ? `${baseCanvas()!.width}×${baseCanvas()!.height}`
                : 'EMPTY'
            }
          >
            <div class="px-2 py-1.5 bg-[#141414] border border-[#2c2c2c] rounded-[2px] font-mono text-[10px] text-[#94a3b8] truncate">
              {baseLabel()}
            </div>
            <div class="flex flex-col gap-1.5">
              <Button
                size="xs"
                variant="default"
                onClick={() => void importImageFor('base')}
              >
                IMPORT BASE IMAGE...
              </Button>
              <Button
                size="xs"
                variant="outline"
                onClick={() => void loadRandomBase()}
              >
                LOAD RANDOM TEXTURE
              </Button>
            </div>
          </WorkstationPanel>

          <WorkstationPanel title="02 // INFO" badge="FOUNDATION">
            <p class="font-mono text-[10px] leading-relaxed text-[#94a3b8]">
              Layer A acts as the canvas foundation. All subsequent overlay layers (B–E)
              are scaled, rotated, masked, tinted, and composited relative to this image's
              dimensions.
            </p>
          </WorkstationPanel>
        </Show>

        {/* Layers B-E Inspector */}
        <Show when={activeLayerIndex() !== -1}>
          {(() => {
            const idx = activeLayerIndex();
            const layer = () => layers[idx];
            return (
              <>
                <WorkstationPanel
                  title={`${layer().label} // PARAMETERS`}
                  badge={layer().sourceCanvas ? 'LOADED' : 'EMPTY'}
                >
                  <Checkbox
                    label="Visible"
                    checked={layer().visible}
                    onChange={(c) => setLayers(idx, 'visible', c)}
                  />
                  <div class="px-2 py-1.5 bg-[#141414] border border-[#2c2c2c] rounded-[2px] font-mono text-[10px] text-[#94a3b8] truncate">
                    {layer().sourceLabel}
                  </div>
                  <div class="grid grid-cols-2 gap-1.5">
                    <Button
                      size="xs"
                      variant="default"
                      onClick={() => void importImageFor(layer().id)}
                    >
                      UPLOAD IMG
                    </Button>
                    <Button
                      size="xs"
                      variant="primary"
                      onClick={() => generateLayerNoise(idx)}
                    >
                      GEN NOISE
                    </Button>
                  </div>
                  <div class="flex gap-1.5">
                    <Button
                      size="xs"
                      variant="outline"
                      class="flex-1"
                      onClick={() => void loadRandomLayerTexture(idx)}
                    >
                      RANDOM TEX
                    </Button>
                    <Show when={layer().sourceCanvas}>
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() =>
                          setLayers(idx, {
                            sourceCanvas: null,
                            sourceLabel: 'NO DATA BUFFER',
                          })
                        }
                      >
                        CLEAR
                      </Button>
                    </Show>
                  </div>
                  <div class="pt-1 border-t border-[#1c1d1f]">
                    <Select
                      label="Mask Logic"
                      value={layer().maskLogic}
                      options={[
                        { label: 'Luma (Hide White)', value: 'luma_hide_white' },
                        { label: 'Luma (Hide Black)', value: 'luma_hide_black' },
                        { label: 'None (Image Alpha)', value: 'none' },
                      ]}
                      onChange={(val) =>
                        setLayers(idx, 'maskLogic', val as OverlayMaskLogic)
                      }
                    />
                  </div>
                </WorkstationPanel>

                <WorkstationPanel
                  title="COLORIZATION"
                  badge={layer().tintEnabled ? 'TINT ON' : 'OFF'}
                >
                  <Checkbox
                    label="Enable Tint"
                    checked={layer().tintEnabled}
                    onChange={(c) => setLayers(idx, 'tintEnabled', c)}
                  />
                  <ColorPicker
                    label="Tint Color"
                    value={layer().tintColor}
                    disabled={!layer().tintEnabled}
                    onChange={(hex) => setLayers(idx, 'tintColor', hex)}
                  />
                  <p class="font-mono text-[9px] leading-snug text-[#8b949e]">
                    Overrides texture color while preserving alpha/luma mask. Useful
                    for moss, rust, or dirt effects.
                  </p>
                </WorkstationPanel>

                <WorkstationPanel title="COMPOSITING" badge="BLEND">
                  <Select
                    label="Blend Mode"
                    value={layer().blendMode}
                    options={[...BLEND_MODE_OPTIONS]}
                    onChange={(val) =>
                      setLayers(idx, 'blendMode', val as BlendMode)
                    }
                  />
                  <Slider
                    label="Opacity"
                    value={layer().opacity}
                    min={0}
                    max={100}
                    unit="%"
                    onChange={(val) => setLayers(idx, 'opacity', val)}
                  />
                </WorkstationPanel>

                <WorkstationPanel title="TRANSFORM" badge="UV">
                  <Slider
                    label="Rotation (Deg)"
                    value={layer().rotation}
                    min={0}
                    max={360}
                    unit="°"
                    onChange={(val) => setLayers(idx, 'rotation', val)}
                  />
                  <Slider
                    label="Scale (Factor)"
                    value={Math.round(layer().scale * 100)}
                    min={25}
                    max={400}
                    unit="%"
                    onChange={(val) =>
                      setLayers(idx, 'scale', Number((val / 100).toFixed(2)))
                    }
                  />
                  <Slider
                    label="Offset X"
                    value={layer().offsetX}
                    min={-50}
                    max={50}
                    unit="%"
                    onChange={(val) => setLayers(idx, 'offsetX', val)}
                  />
                  <Slider
                    label="Offset Y"
                    value={layer().offsetY}
                    min={-50}
                    max={50}
                    unit="%"
                    onChange={(val) => setLayers(idx, 'offsetY', val)}
                  />
                  <Button
                    size="xs"
                    variant="default"
                    onClick={() => randomizeLayer(idx)}
                  >
                    RANDOMIZE LAYER
                  </Button>
                </WorkstationPanel>
              </>
            );
          })()}
        </Show>
      </div>
    </div>
  );
}
