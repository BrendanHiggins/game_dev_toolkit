import { createSignal, createEffect, onMount, Show, Index } from 'solid-js';
import { createStore } from 'solid-js/store';
import {
  BLEND_MODE_OPTIONS,
  BlendLayerInput,
  BlendMode,
  MaskLogic,
  MaskTarget,
  compositeMultiLayer,
  computeMaskWeight,
} from '../lib/imageBlend';
import { useIncomingImage } from '../lib/assetHandoff';
import { loadRandomTexture, loadRandomTextures } from '../lib/bundledTextures';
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

type LayerId = 'layer1' | 'layer2' | 'layer3';
type ImportTarget = LayerId | 'mask';
type ViewMode = 'composite' | LayerId | 'mask';

interface LayerSlotState {
  id: LayerId;
  title: string;
  image: HTMLImageElement | null;
  enabled: boolean;
  blendMode: BlendMode;
  opacity: number;
}

const DEFAULT_LAYERS: LayerSlotState[] = [
  { id: 'layer1', title: 'LAYER 1 (BASE)', image: null, enabled: true, blendMode: 'normal', opacity: 100 },
  { id: 'layer2', title: 'LAYER 2 (MID)', image: null, enabled: true, blendMode: 'multiply', opacity: 85 },
  { id: 'layer3', title: 'LAYER 3 (TOP)', image: null, enabled: true, blendMode: 'overlay', opacity: 75 },
];

function imageToCanvas(img: HTMLImageElement, w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d')!.drawImage(img, 0, 0, w, h);
  return c;
}

export function ImageBlendTool(props: ToolProps) {
  let mainCanvasRef: HTMLCanvasElement | undefined;
  let fileInputRef: HTMLInputElement | undefined;
  let pendingFileTarget: ImportTarget = 'layer1';

  const [layer0Enabled, setLayer0Enabled] = createSignal<boolean>(false);
  const [layer0Color, setLayer0Color] = createSignal<string>('#1e2022');
  const [layer0Opacity, setLayer0Opacity] = createSignal<number>(100);

  const [layers, setLayers] = createStore<LayerSlotState[]>(
    DEFAULT_LAYERS.map((l) => ({ ...l })),
  );

  const [maskImg, setMaskImg] = createSignal<HTMLImageElement | null>(null);
  const [maskLogic, setMaskLogic] = createSignal<MaskLogic>('luma');
  const [maskTarget, setMaskTarget] = createSignal<MaskTarget>('top_layers');

  const [viewMode, setViewMode] = createSignal<ViewMode>('composite');
  const [copyFeedback, setCopyFeedback] = createSignal<boolean>(false);

  const loadRandomStack = async (count: 2 | 3) => {
    const picked = await loadRandomTextures(count);
    setLayers(0, 'image', picked[0]?.image ?? null);
    setLayers(0, 'enabled', true);
    setLayers(1, 'image', picked[1]?.image ?? null);
    setLayers(1, 'enabled', true);
    if (count === 3) {
      setLayers(2, 'image', picked[2]?.image ?? null);
      setLayers(2, 'enabled', true);
    }
  };

  const resetAll = () => {
    setLayer0Enabled(false);
    setLayer0Color('#1e2022');
    setLayer0Opacity(100);
    setLayers(0, { blendMode: 'normal', opacity: 100, enabled: true });
    setLayers(1, { blendMode: 'multiply', opacity: 85, enabled: true });
    setLayers(2, { image: null, blendMode: 'overlay', opacity: 75, enabled: true });
    setMaskImg(null);
    setMaskLogic('luma');
    setMaskTarget('top_layers');
    setViewMode('composite');
  };

  onMount(() => {
    const hadIncoming = useIncomingImage('imageblend', (img, name) => {
      setLayers(0, 'image', img);
      setLayers(0, 'enabled', true);
      props.onSetStatus?.(`LOADED BASE INTO IMAGE BLEND: ${name}`);
    });
    if (!hadIncoming) {
      void loadRandomStack(2);
    }
  });

  const getLayerById = (id: LayerId) => layers.find((l) => l.id === id);

  const resolveCanvasSize = (): { w: number; h: number } => {
    for (let i = 0; i < layers.length; i++) {
      const img = layers[i].image;
      if (img) return { w: img.width, h: img.height };
    }
    return { w: 512, h: 512 };
  };

  const renderBlend = () => {
    if (!mainCanvasRef) return;

    // Auto-fallback if inspected layer/mask was cleared
    const vm = viewMode();
    if (vm === 'mask' && !maskImg()) {
      setViewMode('composite');
      return;
    }
    if ((vm === 'layer1' || vm === 'layer2' || vm === 'layer3') && !getLayerById(vm)?.image) {
      setViewMode('composite');
      return;
    }

    const { w, h } = resolveCanvasSize();
    mainCanvasRef.width = w;
    mainCanvasRef.height = h;
    const ctx = mainCanvasRef.getContext('2d', { willReadFrequently: true })!;
    ctx.clearRect(0, 0, w, h);

    if (vm === 'mask') {
      const m = maskImg();
      if (m) {
        const mCanvas = imageToCanvas(m, w, h);
        const mData = mCanvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h);
        const px = mData.data;
        const logic = maskLogic();
        for (let i = 0; i < px.length; i += 4) {
          const val = Math.round(computeMaskWeight(px[i], px[i + 1], px[i + 2], px[i + 3], logic) * 255);
          px[i] = val;
          px[i + 1] = val;
          px[i + 2] = val;
          px[i + 3] = 255;
        }
        ctx.putImageData(mData, 0, 0);
      }
      props.onSetResolution?.(`${w}x${h}`);
      props.onRegisterCanvas?.(mainCanvasRef);
      props.onSetStatus?.(`VIEWING MASK (${maskLogic().toUpperCase()})`);
      return;
    }

    if (vm === 'layer1' || vm === 'layer2' || vm === 'layer3') {
      const slot = getLayerById(vm);
      if (slot?.image) {
        ctx.drawImage(slot.image, 0, 0, w, h);
      }
      props.onSetResolution?.(`${w}x${h}`);
      props.onRegisterCanvas?.(mainCanvasRef);
      props.onSetStatus?.(`VIEWING ${slot?.title ?? vm.toUpperCase()}`);
      return;
    }

    const activeInputs: BlendLayerInput[] = [];
    for (let i = 0; i < layers.length; i++) {
      const slot = layers[i];
      if (slot.image && slot.enabled && slot.opacity > 0) {
        activeInputs.push({
          id: slot.id,
          canvas: imageToCanvas(slot.image, w, h),
          blendMode: slot.blendMode,
          opacity: slot.opacity,
          enabled: slot.enabled,
        });
      }
    }

    const m = maskImg();
    const composited = compositeMultiLayer({
      width: w,
      height: h,
      baseColorLayer: {
        enabled: layer0Enabled(),
        color: layer0Color(),
        opacity: layer0Opacity(),
      },
      layers: activeInputs,
      mask: m
        ? {
            canvas: imageToCanvas(m, w, h),
            logic: maskLogic(),
            target: maskTarget(),
          }
        : undefined,
    });

    ctx.drawImage(composited, 0, 0);
    props.onSetResolution?.(`${w}x${h}`);
    props.onRegisterCanvas?.(mainCanvasRef);

    const activeCount = activeInputs.length + (layer0Enabled() ? 1 : 0);
    props.onSetStatus?.(
      `COMPOSITED (${activeCount} LAYER${activeCount === 1 ? '' : 'S'}${m ? ' + MASK' : ''})`,
    );
  };

  createEffect(() => {
    layer0Enabled();
    layer0Color();
    layer0Opacity();
    for (let i = 0; i < layers.length; i++) {
      layers[i].image;
      layers[i].enabled;
      layers[i].blendMode;
      layers[i].opacity;
    }
    maskImg();
    maskLogic();
    maskTarget();
    viewMode();
    renderBlend();
  });

  const assignLoadedImage = (img: HTMLImageElement, target: ImportTarget) => {
    if (target === 'mask') {
      setMaskImg(img);
      return;
    }
    const idx = layers.findIndex((l) => l.id === target);
    if (idx !== -1) {
      setLayers(idx, 'image', img);
      setLayers(idx, 'enabled', true);
    }
  };

  const handleFileUpload = (file: File, target: ImportTarget) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      if (!result) return;
      const img = new Image();
      img.onload = () => assignLoadedImage(img, target);
      img.src = result;
    };
    reader.readAsDataURL(file);
  };

  const importImageFor = async (target: ImportTarget) => {
    if (window.api?.openImage) {
      const res = await window.api.openImage();
      if (!res.canceled && res.dataUrl) {
        const img = new Image();
        img.onload = () => assignLoadedImage(img, target);
        img.src = res.dataUrl;
      }
      return;
    }
    pendingFileTarget = target;
    fileInputRef?.click();
  };

  const loadRandomFor = async (target: ImportTarget) => {
    const tex = await loadRandomTexture();
    assignLoadedImage(tex.image, target);
  };

  const moveLayer = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= layers.length) return;
    const a = { ...layers[index] };
    const b = { ...layers[nextIdx] };
    setLayers(index, {
      image: b.image,
      enabled: b.enabled,
      blendMode: b.blendMode,
      opacity: b.opacity,
    });
    setLayers(nextIdx, {
      image: a.image,
      enabled: a.enabled,
      blendMode: a.blendMode,
      opacity: a.opacity,
    });
  };

  const handleCopy = async () => {
    if (!mainCanvasRef) return;
    const dataUrl = mainCanvasRef.toDataURL('image/png');
    if (window.api?.copyImageToClipboard) {
      await window.api.copyImageToClipboard(dataUrl);
    } else if (navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') {
      const blob = await new Promise<Blob | null>((resolve) =>
        mainCanvasRef!.toBlob((b) => resolve(b), 'image/png'),
      );
      if (blob) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      }
    }
    setCopyFeedback(true);
    props.onSetStatus?.('COPIED PNG TO CLIPBOARD');
    window.setTimeout(() => setCopyFeedback(false), 1500);
  };

  const exportPng = async () => {
    if (!mainCanvasRef) return;
    const dataUrl = mainCanvasRef.toDataURL('image/png');
    if (window.api?.saveImage) {
      const res = await window.api.saveImage(dataUrl, 'image_blend_composite.png');
      if (!res.canceled && res.filePath) {
        props.onSetStatus?.(`EXPORTED: ${res.filePath}`);
      }
      return;
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'image_blend_composite.png';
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
          if (f) handleFileUpload(f, pendingFileTarget);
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
              variant={viewMode() === 'composite' ? 'accent' : 'default'}
              onClick={() => setViewMode('composite')}
            >
              COMPOSITE
            </Button>
            <Button
              size="xs"
              variant={viewMode() === 'layer1' ? 'accent' : 'default'}
              disabled={!layers[0].image}
              onClick={() => setViewMode('layer1')}
            >
              L1
            </Button>
            <Button
              size="xs"
              variant={viewMode() === 'layer2' ? 'accent' : 'default'}
              disabled={!layers[1].image}
              onClick={() => setViewMode('layer2')}
            >
              L2
            </Button>
            <Button
              size="xs"
              variant={viewMode() === 'layer3' ? 'accent' : 'default'}
              disabled={!layers[2].image}
              onClick={() => setViewMode('layer3')}
            >
              L3
            </Button>
            <Button
              size="xs"
              variant={viewMode() === 'mask' ? 'accent' : 'default'}
              disabled={!maskImg()}
              onClick={() => setViewMode('mask')}
            >
              MASK
            </Button>

            <div class="h-4 w-px bg-[#1c1d1f] mx-0.5" />

            <Button
              size="xs"
              variant={copyFeedback() ? 'accent' : 'default'}
              onClick={() => void handleCopy()}
            >
              {copyFeedback() ? 'COPIED' : 'COPY'}
            </Button>
            <Button size="xs" variant="primary" onClick={() => void exportPng()}>
              EXPORT PNG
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
        />
      </ZoomableViewport>

      {/* Controls Panel */}
      <div class="w-96 shrink-0 min-h-0 bg-[#26282b] border-l border-[#1c1d1f] flex flex-col overflow-y-auto dcc-scroll p-3 gap-3">
        {/* Layer 0: Solid Color Base */}
        <WorkstationPanel
          title="00 // SOLID BASE COLOR"
          badge={layer0Enabled() ? 'ON' : 'OFF'}
        >
          <Checkbox
            label="Enable Solid Base Color"
            checked={layer0Enabled()}
            onChange={(c) => setLayer0Enabled(c)}
          />
          <ColorPicker
            label="Base Color"
            value={layer0Color()}
            disabled={!layer0Enabled()}
            onChange={(hex) => setLayer0Color(hex)}
          />
          <Slider
            label="Base Opacity"
            value={layer0Opacity()}
            min={0}
            max={100}
            unit="%"
            disabled={!layer0Enabled()}
            onChange={(val) => setLayer0Opacity(val)}
          />
        </WorkstationPanel>

        {/* Image Layers 1-3 */}
        <WorkstationPanel title="01 // IMAGE LAYERS (1–3)" badge="STACK">
          <div class="grid grid-cols-2 gap-1.5">
            <Button size="xs" variant="outline" onClick={() => void loadRandomStack(3)}>
              RANDOM STACK (3)
            </Button>
            <Button size="xs" variant="outline" onClick={resetAll}>
              RESET STACK
            </Button>
          </div>

          <div class="flex flex-col gap-2.5 pt-1">
            <Index each={layers}>
              {(layer, idx) => (
                <div class="p-2 bg-[#1b1c1f] border border-[#2c2c2c] rounded-[3px] flex flex-col gap-1.5">
                  <div class="flex items-center justify-between gap-1">
                    <Checkbox
                      label={layer().title}
                      checked={layer().enabled}
                      onChange={(c) => setLayers(idx, 'enabled', c)}
                    />
                    <div class="flex items-center gap-1">
                      <span class="font-mono text-[9px] text-[#8b949e]">
                        {layer().image ? `${layer().image!.width}×${layer().image!.height}` : 'EMPTY'}
                      </span>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveLayer(idx, -1)}
                        class="w-5 h-5 flex items-center justify-center rounded-[2px] bg-[#2a2d32] hover:bg-[#383b40] text-[#cbd5e1] text-[10px] border border-[#1c1d1f] disabled:opacity-30 cursor-pointer"
                        title="Move layer down (earlier in stack)"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        disabled={idx === layers.length - 1}
                        onClick={() => moveLayer(idx, 1)}
                        class="w-5 h-5 flex items-center justify-center rounded-[2px] bg-[#2a2d32] hover:bg-[#383b40] text-[#cbd5e1] text-[10px] border border-[#1c1d1f] disabled:opacity-30 cursor-pointer"
                        title="Move layer up (higher in stack)"
                      >
                        ↓
                      </button>
                    </div>
                  </div>

                  <div class="flex items-center gap-1.5">
                    <Button
                      size="xs"
                      variant="default"
                      class="flex-1"
                      onClick={() => void importImageFor(layer().id)}
                    >
                      {layer().image ? 'REPLACE...' : 'IMPORT...'}
                    </Button>
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => void loadRandomFor(layer().id)}
                    >
                      RANDOM
                    </Button>
                    <Show when={layer().image}>
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => setLayers(idx, 'image', null)}
                      >
                        CLEAR
                      </Button>
                    </Show>
                  </div>

                  <Select
                    label="Blend Mode"
                    value={layer().blendMode}
                    disabled={!layer().image || !layer().enabled}
                    options={[...BLEND_MODE_OPTIONS]}
                    onChange={(val) => setLayers(idx, 'blendMode', val as BlendMode)}
                  />
                  <Slider
                    label="Opacity"
                    value={layer().opacity}
                    min={0}
                    max={100}
                    unit="%"
                    disabled={!layer().image || !layer().enabled}
                    onChange={(val) => setLayers(idx, 'opacity', val)}
                  />
                </div>
              )}
            </Index>
          </div>
        </WorkstationPanel>

        {/* Mask Buffer */}
        <WorkstationPanel
          title="02 // MASK BUFFER"
          badge={maskImg() ? `${maskImg()!.width}×${maskImg()!.height}` : 'OPTIONAL'}
        >
          <div class="flex items-center gap-1.5">
            <Button
              size="xs"
              variant="default"
              class="flex-1"
              onClick={() => void importImageFor('mask')}
            >
              {maskImg() ? 'REPLACE MASK...' : 'IMPORT MASK...'}
            </Button>
            <Button size="xs" variant="outline" onClick={() => void loadRandomFor('mask')}>
              RANDOM
            </Button>
            <Show when={maskImg()}>
              <Button size="xs" variant="outline" onClick={() => setMaskImg(null)}>
                CLEAR
              </Button>
            </Show>
          </div>

          <Select
            label="Mask Logic"
            value={maskLogic()}
            disabled={!maskImg()}
            options={[
              { label: 'Luma (White = Visible)', value: 'luma' },
              { label: 'Luma Inverted (Black = Visible)', value: 'luma_inv' },
              { label: 'Alpha (Opaque = Visible)', value: 'alpha' },
              { label: 'Alpha Inverted (Transparent = Visible)', value: 'alpha_inv' },
            ]}
            onChange={(val) => setMaskLogic(val as MaskLogic)}
          />

          <Select
            label="Mask Target"
            value={maskTarget()}
            disabled={!maskImg()}
            options={[
              { label: 'Overlay Layers (2 & 3)', value: 'top_layers' },
              { label: 'Layer 1 Only', value: 'layer1' },
              { label: 'Layer 2 Only', value: 'layer2' },
              { label: 'Layer 3 Only', value: 'layer3' },
              { label: 'Final Output Alpha', value: 'final_alpha' },
            ]}
            onChange={(val) => setMaskTarget(val as MaskTarget)}
          />
        </WorkstationPanel>
      </div>
    </div>
  );
}
