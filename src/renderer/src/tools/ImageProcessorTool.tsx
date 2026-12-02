import { createSignal, createEffect, onMount, onCleanup, Show } from 'solid-js';
import {
  runImageProcessorPipeline,
  DEFAULT_PIPELINE_SETTINGS,
  ProcessorPipelineSettings,
  CropMode,
  rotateSettingsCW90,
  rotateSettingsCCW90,
} from '../lib/imageProcessor';
import { useIncomingImage } from '../lib/assetHandoff';
import { exportCanvasImage, ImageExportFormat } from '../lib/imageExport';
import { loadRandomTexture } from '../lib/bundledTextures';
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

export function ImageProcessorTool(props: ToolProps) {
  let canvasRef: HTMLCanvasElement | undefined;
  let fileInputRef: HTMLInputElement | undefined;
  let lastCoalesceKey: string | null = null;
  let lastCoalesceAt = 0;

  const [sourceImg, setSourceImg] = createSignal<HTMLImageElement | null>(null);
  const [settings, setSettings] = createSignal<ProcessorPipelineSettings>({
    ...DEFAULT_PIPELINE_SETTINGS,
  });
  const [history, setHistory] = createSignal<ProcessorPipelineSettings[]>([]);
  const [showOriginal, setShowOriginal] = createSignal<boolean>(false);
  const [copyFeedback, setCopyFeedback] = createSignal<boolean>(false);
  const [exportFormat, setExportFormat] = createSignal<ImageExportFormat>('png');
  const [exportQuality, setExportQuality] = createSignal<number>(92);

  const updateSettings = (
    updater: (s: ProcessorPipelineSettings) => ProcessorPipelineSettings,
    coalesceKey?: string,
  ) => {
    const now = Date.now();
    const cur = settings();
    const isCoalesced = Boolean(
      coalesceKey &&
        coalesceKey === lastCoalesceKey &&
        now - lastCoalesceAt < 450,
    );
    if (!isCoalesced) {
      setHistory((prev) => [...prev.slice(-49), { ...cur }]);
    }
    lastCoalesceKey = coalesceKey ?? null;
    lastCoalesceAt = coalesceKey ? now : 0;
    setSettings(updater(cur));
  };

  const handleUndo = () => {
    const h = history();
    if (h.length === 0) return;
    const prev = h[h.length - 1];
    setHistory(h.slice(0, -1));
    lastCoalesceKey = null;
    setSettings(prev);
    props.onSetStatus?.('UNDO APPLIED');
  };

  const loadImageFromDataUrl = (dataUrl: string) => {
    const img = new Image();
    img.onload = () => setSourceImg(img);
    img.src = dataUrl;
  };

  const loadRandomSample = async () => {
    const tex = await loadRandomTexture();
    setSourceImg(tex.image);
  };

  onMount(() => {
    const hadIncoming = useIncomingImage('imageprocessor', (img, name) => {
      setSourceImg(img);
      props.onSetStatus?.(`LOADED INTO IMAGE PROCESSOR: ${name}`);
    });
    if (!hadIncoming) {
      void loadRandomSample();
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        const el = document.activeElement as HTMLElement | null;
        if (el) {
          const tag = el.tagName;
          const type = (el as HTMLInputElement).type;
          if (tag === 'TEXTAREA' || (tag === 'INPUT' && (type === 'text' || type === 'number'))) {
            return;
          }
        }
        e.preventDefault();
        handleUndo();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    onCleanup(() => window.removeEventListener('keydown', onKeyDown));
  });

  const renderPipeline = () => {
    const img = sourceImg();
    if (!img || !canvasRef) return;

    props.onSetStatus?.('PROCESSING PIPELINE...');

    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = img.width;
    srcCanvas.height = img.height;
    const sctx = srcCanvas.getContext('2d')!;
    sctx.drawImage(img, 0, 0);

    if (showOriginal()) {
      canvasRef.width = img.width;
      canvasRef.height = img.height;
      const ctx = canvasRef.getContext('2d')!;
      ctx.drawImage(srcCanvas, 0, 0);
      props.onSetResolution?.(`${img.width}x${img.height}`);
      props.onRegisterCanvas?.(canvasRef);
      props.onSetStatus?.('SHOWING SOURCE ASSET');
      return;
    }

    const processed = runImageProcessorPipeline(srcCanvas, settings());

    canvasRef.width = processed.width;
    canvasRef.height = processed.height;
    const ctx = canvasRef.getContext('2d')!;
    ctx.drawImage(processed, 0, 0);

    props.onSetResolution?.(`${processed.width}x${processed.height}`);
    props.onRegisterCanvas?.(canvasRef);
    props.onSetStatus?.('READY');
  };

  createEffect(() => {
    sourceImg();
    settings();
    showOriginal();
    renderPipeline();
  });

  const handleFileUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      if (result) loadImageFromDataUrl(result);
    };
    reader.readAsDataURL(file);
  };

  const handleImport = async () => {
    if (window.api?.openImage) {
      const res = await window.api.openImage();
      if (!res.canceled && res.dataUrl) {
        loadImageFromDataUrl(res.dataUrl);
        props.onSetStatus?.(`LOADED: ${res.fileName ?? 'IMAGE'}`);
      }
      return;
    }
    fileInputRef?.click();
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

  const exportPng = async () => {
    if (!canvasRef) return;
    const res = await exportCanvasImage(
      canvasRef,
      'processed_image',
      exportFormat(),
      exportQuality(),
    );
    if (res.saved && res.filePath) {
      props.onSetStatus?.(`EXPORTED: ${res.filePath}`);
    }
  };

  const hasSpatialTransform = () => {
    const s = settings();
    return s.flipH || s.flipV || s.rotation !== 0;
  };

  const transformBadge = () => {
    const s = settings();
    const parts: string[] = [];
    if (s.rotation !== 0) parts.push(`${s.rotation}°`);
    if (s.flipH) parts.push('H');
    if (s.flipV) parts.push('V');
    return parts.length > 0 ? parts.join(' · ') : 'IDENTITY';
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
              variant="default"
              disabled={history().length === 0}
              onClick={handleUndo}
              title="Undo last action (Ctrl+Z)"
            >
              UNDO{history().length > 0 ? ` (${history().length})` : ''}
            </Button>

            <Button
              size="xs"
              variant={showOriginal() ? 'accent' : 'default'}
              onClick={() => setShowOriginal(!showOriginal())}
            >
              {showOriginal() ? 'VIEWING SOURCE' : 'SHOW ORIGINAL'}
            </Button>

            <Button
              size="xs"
              variant="outline"
              onClick={() => updateSettings(() => ({ ...DEFAULT_PIPELINE_SETTINGS }))}
            >
              RESET ALL
            </Button>

            <div class="h-4 w-px bg-[#1c1d1f]" />

            <Button
              size="xs"
              variant={copyFeedback() ? 'accent' : 'default'}
              onClick={() => void handleCopy()}
            >
              {copyFeedback() ? 'COPIED' : 'COPY'}
            </Button>

            <Button size="xs" variant="primary" onClick={() => void exportPng()}>
              EXPORT {exportFormat().toUpperCase()}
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
          style={{
            'image-rendering':
              settings().resizeMode === 'pot' && settings().potDimension <= 64
                ? 'pixelated'
                : 'auto',
          }}
        />
      </ZoomableViewport>

      {/* Controls Panel */}
      <div class="w-96 shrink-0 min-h-0 bg-[#26282b] border-l border-[#1c1d1f] flex flex-col overflow-y-auto dcc-scroll p-3 gap-3">
        <WorkstationPanel title="INPUT TEXTURE" badge="SOURCE">
          <div class="flex flex-col gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              class="sr-only"
              onChange={(e) => {
                const f = e.currentTarget.files?.[0];
                if (f) handleFileUpload(f);
              }}
            />
            <Button size="xs" variant="default" onClick={() => void handleImport()}>
              IMPORT IMAGE FILE...
            </Button>
            <Button size="xs" variant="outline" onClick={() => void loadRandomSample()}>
              LOAD RANDOM TEXTURE
            </Button>
          </div>
        </WorkstationPanel>

        <WorkstationPanel title="01 // SPATIAL TRANSFORMS" badge={transformBadge()}>
          <div class="grid grid-cols-2 gap-1.5">
            <Button
              size="xs"
              variant={settings().flipH ? 'accent' : 'default'}
              onClick={() =>
                updateSettings((s) => ({ ...s, flipH: !s.flipH }))
              }
            >
              FLIP HORZ
            </Button>
            <Button
              size="xs"
              variant={settings().flipV ? 'accent' : 'default'}
              onClick={() =>
                updateSettings((s) => ({ ...s, flipV: !s.flipV }))
              }
            >
              FLIP VERT
            </Button>
            <Button
              size="xs"
              variant="default"
              onClick={() => updateSettings(rotateSettingsCCW90)}
            >
              ROTATE CCW 90°
            </Button>
            <Button
              size="xs"
              variant="default"
              onClick={() => updateSettings(rotateSettingsCW90)}
            >
              ROTATE CW 90°
            </Button>
          </div>
          <Show when={hasSpatialTransform()}>
            <Button
              size="xs"
              variant="outline"
              onClick={() =>
                updateSettings((s) => ({
                  ...s,
                  flipH: false,
                  flipV: false,
                  rotation: 0,
                }))
              }
            >
              RESET TRANSFORMS
            </Button>
          </Show>
        </WorkstationPanel>

        <WorkstationPanel title="02 // SIGNAL MODULATION" badge="COLOR">
          <div class="grid grid-cols-2 gap-1.5 pb-1">
            <Button
              size="xs"
              variant={settings().invert ? 'accent' : 'default'}
              onClick={() =>
                updateSettings((s) => ({ ...s, invert: !s.invert }))
              }
            >
              INVERT
            </Button>
            <Button
              size="xs"
              variant={settings().grayscale ? 'accent' : 'default'}
              onClick={() =>
                updateSettings((s) => ({ ...s, grayscale: !s.grayscale }))
              }
            >
              GRAYSCALE
            </Button>
          </div>

          <Slider
            label="Contrast"
            value={settings().contrast}
            min={0}
            max={200}
            unit="%"
            onChange={(val) =>
              updateSettings((s) => ({ ...s, contrast: val }), 'contrast')
            }
          />
          <Slider
            label="Brightness"
            value={settings().brightness}
            min={-100}
            max={100}
            onChange={(val) =>
              updateSettings((s) => ({ ...s, brightness: val }), 'brightness')
            }
          />
          <Slider
            label="Saturation"
            value={settings().saturation}
            min={0}
            max={200}
            unit="%"
            onChange={(val) =>
              updateSettings((s) => ({ ...s, saturation: val }), 'saturation')
            }
          />

          <div class="pt-2 border-t border-[#1c1d1f] flex flex-col gap-2">
            <Checkbox
              label="Tint Overlay (Multiply)"
              checked={settings().tintEnabled}
              onChange={(c) =>
                updateSettings((s) => ({ ...s, tintEnabled: c }))
              }
            />
            <ColorPicker
              label="Tint Color"
              value={settings().tintColor}
              disabled={!settings().tintEnabled}
              onChange={(hex) =>
                updateSettings(
                  (s) => ({ ...s, tintColor: hex }),
                  'tintColor',
                )
              }
            />
            <Slider
              label="Tint Opacity"
              value={settings().tintOpacity}
              min={0}
              max={100}
              unit="%"
              disabled={!settings().tintEnabled}
              onChange={(val) =>
                updateSettings(
                  (s) => ({ ...s, tintOpacity: val }),
                  'tintOpacity',
                )
              }
            />
          </div>

          <div class="pt-2 border-t border-[#1c1d1f] flex flex-col gap-2">
            <Checkbox
              label="Enable Binarization (Threshold)"
              checked={settings().thresholdEnabled}
              onChange={(c) =>
                updateSettings((s) => ({ ...s, thresholdEnabled: c }))
              }
            />
            <Slider
              label="Threshold Cutoff"
              value={settings().thresholdValue}
              min={0}
              max={255}
              disabled={!settings().thresholdEnabled}
              onChange={(val) =>
                updateSettings(
                  (s) => ({ ...s, thresholdValue: val }),
                  'thresholdValue',
                )
              }
            />
          </div>
        </WorkstationPanel>

        <WorkstationPanel title="CONVOLUTION FILTERS" badge="FILTER">
          <Select
            label="Spatial Filter Kernel"
            value={settings().filter}
            options={[
              { label: 'None (Bypass)', value: 'none' },
              { label: 'Gaussian / Box Blur (3x3)', value: 'blur' },
              { label: 'High-Pass Sharpen (3x3)', value: 'sharpen' },
              { label: 'Edge Detection / Laplacian', value: 'edge' },
              { label: 'Emboss Normal Effect', value: 'emboss' },
            ]}
            onChange={(val) =>
              updateSettings((s) => ({
                ...s,
                filter: val as 'none' | 'blur' | 'sharpen' | 'edge' | 'emboss',
              }))
            }
          />
        </WorkstationPanel>

        <WorkstationPanel title="03 // SCALING & EXPORT" badge="OUTPUT">
          <div class="flex flex-col gap-2 pb-1 border-b border-[#1c1d1f]">
            <Checkbox
              label="Auto-Trim Transparent Margins"
              checked={settings().autoTrimAlpha}
              onChange={(c) =>
                updateSettings((s) => ({ ...s, autoTrimAlpha: c }))
              }
            />
            <Slider
              label="Uniform Padding"
              value={settings().paddingPx}
              min={0}
              max={64}
              unit="px"
              onChange={(val) =>
                updateSettings((s) => ({ ...s, paddingPx: val }), 'paddingPx')
              }
            />
          </div>

          <Select
            label="Resolution Mode"
            value={settings().resizeMode}
            options={[
              { label: 'Native / Resolution Stepper (POT)', value: 'pot' },
              { label: 'Maintain Native Resolution', value: 'none' },
              { label: 'Custom Width × Height', value: 'custom' },
            ]}
            onChange={(val) =>
              updateSettings((s) => ({
                ...s,
                resizeMode: val as 'none' | 'pot' | 'custom',
              }))
            }
          />

          <Show
            when={settings().resizeMode === 'custom'}
            fallback={
              <ResolutionStepper
                label="Output Resolution"
                value={
                  settings().resizeMode === 'none'
                    ? 'native'
                    : settings().potDimension
                }
                allowNative
                onSelectNative={() =>
                  updateSettings((s) => ({ ...s, resizeMode: 'none' }))
                }
                onChange={(val) =>
                  updateSettings((s) => ({
                    ...s,
                    resizeMode: 'pot',
                    potDimension: val,
                  }))
                }
              />
            }
          >
            <div class="grid grid-cols-2 gap-2">
              <div class="flex flex-col gap-1">
                <span class="font-mono text-[10px] uppercase text-[#8b949e]">Width (px)</span>
                <input
                  type="number"
                  min={1}
                  max={4096}
                  value={settings().targetWidth}
                  onInput={(e) => {
                    const v = parseInt(e.currentTarget.value, 10) || 1;
                    updateSettings((s) => ({ ...s, targetWidth: v }), 'targetW');
                  }}
                  class="h-7 px-2 bg-[#111111] border border-[#2c2c2c] rounded-[3px] font-mono text-[12px] text-white"
                />
              </div>
              <div class="flex flex-col gap-1">
                <span class="font-mono text-[10px] uppercase text-[#8b949e]">Height (px)</span>
                <input
                  type="number"
                  min={1}
                  max={4096}
                  value={settings().targetHeight}
                  onInput={(e) => {
                    const v = parseInt(e.currentTarget.value, 10) || 1;
                    updateSettings((s) => ({ ...s, targetHeight: v }), 'targetH');
                  }}
                  class="h-7 px-2 bg-[#111111] border border-[#2c2c2c] rounded-[3px] font-mono text-[12px] text-white"
                />
              </div>
            </div>
          </Show>

          <Select
            label="Crop Mode (Export)"
            value={settings().cropMode}
            disabled={settings().resizeMode === 'none'}
            options={[
              { label: 'Fit / Contain (Aspect)', value: 'contain' },
              { label: 'Cover / Crop (Center)', value: 'cover' },
              { label: 'Stretch (Fill)', value: 'stretch' },
            ]}
            onChange={(val) =>
              updateSettings((s) => ({ ...s, cropMode: val as CropMode }))
            }
          />

          <div class="pt-2 border-t border-[#1c1d1f] flex flex-col gap-2">
            <Select
              label="Export Format"
              value={exportFormat()}
              options={[
                { label: 'PNG (Lossless + Alpha)', value: 'png' },
                { label: 'WebP (Compact + Alpha)', value: 'webp' },
                { label: 'JPEG (Opaque)', value: 'jpeg' },
              ]}
              onChange={(val) => setExportFormat(val as ImageExportFormat)}
            />
            <Show when={exportFormat() !== 'png'}>
              <Slider
                label="Lossy Quality"
                value={exportQuality()}
                min={10}
                max={100}
                unit="%"
                onChange={(val) => setExportQuality(val)}
              />
            </Show>
          </div>
        </WorkstationPanel>
      </div>
    </div>
  );
}
