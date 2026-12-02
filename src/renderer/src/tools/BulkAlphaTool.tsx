import { createSignal, createEffect, onMount, For, Show } from 'solid-js';
import {
  BrightnessAlphaOptions,
  ChromaKeyOptions,
  DEFAULT_BRIGHTNESS_ALPHA_OPTIONS,
  DEFAULT_CHROMA_KEY_OPTIONS,
  processBrightnessAlpha,
  processChromaKey,
} from '../lib/alphaThreshold';
import { useIncomingImage } from '../lib/assetHandoff';
import { loadRandomTextures, imageToCanvas } from '../lib/bundledTextures';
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

interface BatchItem {
  id: string;
  name: string;
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
}

export function BulkAlphaTool(props: ToolProps) {
  let mainCanvasRef: HTMLCanvasElement | undefined;
  let fileInputRef: HTMLInputElement | undefined;

  const [batchItems, setBatchItems] = createSignal<BatchItem[]>([]);
  const [activeIdx, setActiveIdx] = createSignal<number>(0);
  const [keyMode, setKeyMode] = createSignal<'luma' | 'chroma'>('luma');
  const [options, setOptions] = createSignal<BrightnessAlphaOptions>({
    ...DEFAULT_BRIGHTNESS_ALPHA_OPTIONS,
  });
  const [chromaOptions, setChromaOptions] = createSignal<ChromaKeyOptions>({
    ...DEFAULT_CHROMA_KEY_OPTIONS,
  });
  const [viewChannel, setViewChannel] = createSignal<
    'rgba' | 'original' | 'alphaMask' | 'alphaRed'
  >('rgba');
  const [isDragging, setIsDragging] = createSignal<boolean>(false);
  const [copyFeedback, setCopyFeedback] = createSignal<boolean>(false);

  const loadRandomSampleBatch = async () => {
    const loaded = await loadRandomTextures(3);
    const list: BatchItem[] = loaded.map((tex) => {
      const c = imageToCanvas(tex.image);
      return {
        id: Math.random().toString(36).slice(2),
        name: tex.name,
        canvas: c,
        width: c.width,
        height: c.height,
      };
    });
    setBatchItems(list);
    setActiveIdx(0);
  };

  onMount(() => {
    const hadIncoming = useIncomingImage('bulkalpha', (img, name) => {
      const c = imageToCanvas(img);
      const item: BatchItem = {
        id: Math.random().toString(36).slice(2),
        name,
        canvas: c,
        width: c.width,
        height: c.height,
      };
      setBatchItems((prev) => [...prev, item]);
      setActiveIdx(batchItems().length - 1);
      props.onSetStatus?.(`QUEUED IN BULK ALPHA: ${name}`);
    });
    if (!hadIncoming) {
      void loadRandomSampleBatch();
    }
  });

  const applyKeying = (rawData: ImageData): ImageData => {
    if (keyMode() === 'chroma') {
      return processChromaKey(rawData, chromaOptions());
    }
    return processBrightnessAlpha(rawData, options());
  };

  const processItemToCanvas = (item: BatchItem): HTMLCanvasElement => {
    const srcCtx = item.canvas.getContext('2d', { willReadFrequently: true })!;
    const rawData = srcCtx.getImageData(0, 0, item.width, item.height);
    const processed = applyKeying(rawData);

    const c = document.createElement('canvas');
    c.width = item.width;
    c.height = item.height;
    c.getContext('2d')!.putImageData(processed, 0, 0);
    return c;
  };

  const renderActive = () => {
    const items = batchItems();
    const canvas = mainCanvasRef;
    if (!canvas) return;

    if (items.length === 0) {
      canvas.width = 256;
      canvas.height = 256;
      canvas.getContext('2d')!.clearRect(0, 0, 256, 256);
      props.onSetResolution?.('0x0');
      props.onRegisterCanvas?.(canvas);
      props.onSetStatus?.('QUEUE EMPTY');
      return;
    }

    const idx = Math.max(0, Math.min(activeIdx(), items.length - 1));
    if (idx !== activeIdx()) setActiveIdx(idx);

    const item = items[idx];
    const w = item.width;
    const h = item.height;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.clearRect(0, 0, w, h);

    const vc = viewChannel();
    if (vc === 'original') {
      ctx.drawImage(item.canvas, 0, 0);
      props.onSetResolution?.(`${w}x${h}`);
      props.onRegisterCanvas?.(canvas);
      props.onSetStatus?.(`ORIGINAL (${idx + 1}/${items.length}: ${item.name})`);
      return;
    }

    const srcCtx = item.canvas.getContext('2d', { willReadFrequently: true })!;
    const rawData = srcCtx.getImageData(0, 0, w, h);
    const processed = applyKeying(rawData);

    if (vc === 'rgba') {
      ctx.putImageData(processed, 0, 0);
    } else if (vc === 'alphaMask') {
      const maskData = ctx.createImageData(w, h);
      for (let i = 0; i < processed.data.length; i += 4) {
        const a = processed.data[i + 3];
        maskData.data[i] = a;
        maskData.data[i + 1] = a;
        maskData.data[i + 2] = a;
        maskData.data[i + 3] = 255;
      }
      ctx.putImageData(maskData, 0, 0);
    } else {
      const redData = ctx.createImageData(w, h);
      for (let i = 0; i < processed.data.length; i += 4) {
        redData.data[i] = processed.data[i + 3];
        redData.data[i + 1] = 0;
        redData.data[i + 2] = 0;
        redData.data[i + 3] = 255;
      }
      ctx.putImageData(redData, 0, 0);
    }

    props.onSetResolution?.(`${w}x${h}`);
    props.onRegisterCanvas?.(canvas);
    props.onSetStatus?.(`KEYED ITEM ${idx + 1} OF ${items.length}`);
  };

  createEffect(() => {
    batchItems();
    activeIdx();
    keyMode();
    options();
    chromaOptions();
    viewChannel();
    renderActive();
  });

  const handleFileUpload = (files: FileList) => {
    const imageFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) return;

    const newItems: BatchItem[] = [];
    let loaded = 0;

    for (let i = 0; i < imageFiles.length; i++) {
      const file = imageFiles[i];
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const c = imageToCanvas(img);
          newItems.push({
            id: Math.random().toString(36).slice(2),
            name: file.name,
            canvas: c,
            width: img.width,
            height: img.height,
          });
          loaded++;
          if (loaded === imageFiles.length) {
            const hadItems = batchItems().length > 0;
            setBatchItems([...batchItems(), ...newItems]);
            if (!hadItems) setActiveIdx(0);
          }
        };
        img.src = e.target?.result as string;
      };
      reader.readAsDataURL(file);
    }
  };

  const removeItem = (idx: number) => {
    const next = batchItems().filter((_, i) => i !== idx);
    setBatchItems(next);
    setActiveIdx((cur) => Math.max(0, Math.min(cur, next.length - 1)));
  };

  const handleCopy = async () => {
    if (!mainCanvasRef || batchItems().length === 0) return;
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

  const exportCurrent = async () => {
    const items = batchItems();
    const item = items[activeIdx()];
    if (!item) return;

    const outCanvas = processItemToCanvas(item);
    const dataUrl = outCanvas.toDataURL('image/png');
    const outName = `alpha_${item.name.replace(/\.[^.]+$/, '')}.png`;

    if (window.api?.saveImage) {
      const res = await window.api.saveImage(dataUrl, outName);
      if (!res.canceled && res.filePath) {
        props.onSetStatus?.(`EXPORTED: ${res.filePath}`);
      }
      return;
    }

    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = outName;
    a.click();
  };

  const exportAllBatch = () => {
    const items = batchItems();
    if (items.length === 0) return;
    items.forEach((item, idx) => {
      window.setTimeout(() => {
        const outCanvas = processItemToCanvas(item);
        const a = document.createElement('a');
        a.href = outCanvas.toDataURL('image/png');
        a.download = `alpha_${item.name.replace(/\.[^.]+$/, '')}.png`;
        a.click();
      }, idx * 150);
    });
    props.onSetStatus?.(`PROCESSING & EXPORTING ${items.length} FILES...`);
  };

  const clipMin = () => Math.min(options().startIndex, options().endIndex);
  const clipMax = () => Math.max(options().startIndex, options().endIndex);

  return (
    <div class="flex-1 flex min-h-0 min-w-0 overflow-hidden bg-[#2b2d30]">
      {/* Viewport */}
      <ZoomableViewport
        checkerboard
        overlay={
          <div class="flex items-center gap-1.5 bg-[#26282b]/90 backdrop-blur-xs border border-[#1c1d1f] p-1.5 rounded-[4px] shadow-lg">
            <Button
              size="xs"
              variant={viewChannel() === 'rgba' ? 'accent' : 'default'}
              onClick={() => setViewChannel('rgba')}
            >
              RGBA RESULT
            </Button>
            <Button
              size="xs"
              variant={viewChannel() === 'original' ? 'accent' : 'default'}
              onClick={() => setViewChannel('original')}
            >
              ORIGINAL
            </Button>
            <Button
              size="xs"
              variant={viewChannel() === 'alphaMask' ? 'accent' : 'default'}
              onClick={() => setViewChannel('alphaMask')}
            >
              ALPHA MASK
            </Button>
            <Button
              size="xs"
              variant={viewChannel() === 'alphaRed' ? 'accent' : 'default'}
              onClick={() => setViewChannel('alphaRed')}
            >
              ALPHA HEAT
            </Button>

            <div class="h-4 w-px bg-[#1c1d1f] mx-0.5" />

            <Button
              size="xs"
              variant={copyFeedback() ? 'accent' : 'default'}
              disabled={batchItems().length === 0}
              onClick={() => void handleCopy()}
            >
              {copyFeedback() ? 'COPIED' : 'COPY'}
            </Button>
            <Button
              size="xs"
              variant="primary"
              disabled={batchItems().length === 0}
              onClick={() => void exportCurrent()}
            >
              EXPORT ACTIVE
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
        <WorkstationPanel
          title="01 // QUEUE MANAGEMENT"
          badge={`${batchItems().length} FILE(S)`}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*"
            class="sr-only"
            onChange={(e) => {
              const files = e.currentTarget.files;
              if (files) handleFileUpload(files);
              e.currentTarget.value = '';
            }}
          />

          <div
            onClick={() => fileInputRef?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer?.files) handleFileUpload(e.dataTransfer.files);
            }}
            class={`flex flex-col items-center justify-center p-3 border border-dashed rounded-[3px] cursor-pointer font-mono text-[10px] text-center transition-colors ${
              isDragging()
                ? 'border-[#0e70c0] bg-[#0e70c0]/15 text-white'
                : 'border-[#3e4249] bg-[#1b1c1f] hover:border-[#64748b] text-[#94a3b8]'
            }`}
          >
            <span class="font-semibold text-[#e2e8f0]">IMPORT / DROP IMAGES...</span>
            <span class="text-[9px] text-[#64748b] mt-0.5">
              {batchItems().length} FILE(S) QUEUED
            </span>
          </div>

          <div class="flex gap-2">
            <Button
              size="xs"
              variant="outline"
              class="flex-1"
              onClick={() => void loadRandomSampleBatch()}
            >
              LOAD RANDOM TEXTURES
            </Button>
            <Button
              size="xs"
              variant="danger"
              disabled={batchItems().length === 0}
              onClick={() => setBatchItems([])}
            >
              CLEAR
            </Button>
          </div>

          {/* Loaded Files Queue */}
          <Show when={batchItems().length > 0}>
            <div class="max-h-40 overflow-y-auto dcc-scroll flex flex-col gap-1 pr-1">
              <For each={batchItems()}>
                {(item, idx) => (
                  <div
                    class={`flex items-center justify-between gap-1 p-1.5 rounded-[2px] font-mono text-[10px] transition-colors ${
                      activeIdx() === idx()
                        ? 'bg-[var(--accent-color)] text-white'
                        : 'bg-[#1e2022] hover:bg-[#2a2d32] text-[#94a3b8]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveIdx(idx())}
                      class="flex-1 flex items-center justify-between gap-2 text-left truncate cursor-pointer"
                    >
                      <span class="truncate">{item.name}</span>
                      <span class="shrink-0 opacity-75">
                        {item.width}×{item.height}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeItem(idx())}
                      class="w-4 h-4 shrink-0 flex items-center justify-center rounded-[2px] hover:bg-black/30 text-[11px] cursor-pointer"
                      title="Remove from queue"
                    >
                      ×
                    </button>
                  </div>
                )}
              </For>
            </div>
          </Show>
        </WorkstationPanel>

        <WorkstationPanel title="02 // ALPHA MODULATION" badge="KEYING">
          <Select
            label="Keying Mode"
            value={keyMode()}
            options={[
              { label: 'Luminance / Black Key', value: 'luma' },
              { label: 'Chroma Key (Color Removal)', value: 'chroma' },
            ]}
            onChange={(val) => setKeyMode(val as 'luma' | 'chroma')}
          />

          <Show
            when={keyMode() === 'luma'}
            fallback={
              <div class="flex flex-col gap-2">
                <ColorPicker
                  label="Key Background Color"
                  value={chromaOptions().keyColor}
                  onChange={(hex) => setChromaOptions((c) => ({ ...c, keyColor: hex }))}
                />
                <div class="grid grid-cols-4 gap-1">
                  {[
                    { label: 'GREEN', hex: '#00ff00' },
                    { label: 'MAGENTA', hex: '#ff00ff' },
                    { label: 'WHITE', hex: '#ffffff' },
                    { label: 'BLACK', hex: '#000000' },
                  ].map((p) => (
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => setChromaOptions((c) => ({ ...c, keyColor: p.hex }))}
                    >
                      {p.label}
                    </Button>
                  ))}
                </div>
                <Slider
                  label="Color Tolerance"
                  value={chromaOptions().tolerance}
                  min={0}
                  max={180}
                  onChange={(val) => setChromaOptions((c) => ({ ...c, tolerance: val }))}
                />
                <Slider
                  label="Edge Softness"
                  value={chromaOptions().softness}
                  min={0}
                  max={80}
                  onChange={(val) => setChromaOptions((c) => ({ ...c, softness: val }))}
                />
                <Slider
                  label="Spill Suppression"
                  value={chromaOptions().spillSuppression}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(val) => setChromaOptions((c) => ({ ...c, spillSuppression: val }))}
                />
              </div>
            }
          >
            <Slider
              label="Black Threshold"
              value={options().blackThreshold}
              min={0}
              max={255}
              onChange={(val) => setOptions((o) => ({ ...o, blackThreshold: val }))}
            />
            <Slider
              label="Range Opacity"
              value={options().rangeOpacity}
              min={0}
              max={100}
              unit="%"
              onChange={(val) => setOptions((o) => ({ ...o, rangeOpacity: val }))}
            />
          </Show>
        </WorkstationPanel>

        <Show when={keyMode() === 'luma'}>
          <WorkstationPanel title="03 // BRIGHTNESS CLIP" badge="RANGE">
            <Slider
              label="Start Index"
              value={options().startIndex}
              min={0}
              max={255}
              onChange={(val) => setOptions((o) => ({ ...o, startIndex: val }))}
            />
            <Slider
              label="End Index"
              value={options().endIndex}
              min={0}
              max={255}
              onChange={(val) => setOptions((o) => ({ ...o, endIndex: val }))}
            />
            <div class="px-2 py-1.5 bg-[#141414] border border-[#2c2c2c] rounded-[2px] font-mono text-[10px] text-[#94a3b8]">
              CLIP BAND: <span class="text-white">{clipMin()}–{clipMax()}</span> →{' '}
              <span class="text-[#38bdf8]">{options().rangeOpacity}%</span> ALPHA
            </div>
          </WorkstationPanel>
        </Show>

        <WorkstationPanel title="04 // EDGE CLEANUP & EXPORT" badge="BATCH">
          <Checkbox
            label="Edge De-Fringing (Color Bleed)"
            checked={keyMode() === 'chroma' ? chromaOptions().defringe : options().defringe}
            onChange={(c) => {
              if (keyMode() === 'chroma') setChromaOptions((o) => ({ ...o, defringe: c }));
              else setOptions((o) => ({ ...o, defringe: c }));
            }}
          />
          <Checkbox
            label="Invert Output Alpha"
            checked={keyMode() === 'chroma' ? chromaOptions().invertAlpha : options().invertAlpha}
            onChange={(c) => {
              if (keyMode() === 'chroma') setChromaOptions((o) => ({ ...o, invertAlpha: c }));
              else setOptions((o) => ({ ...o, invertAlpha: c }));
            }}
          />
          <div class="flex gap-1.5 pt-1">
            <Button
              size="xs"
              variant="outline"
              onClick={() => {
                setOptions({ ...DEFAULT_BRIGHTNESS_ALPHA_OPTIONS });
                setChromaOptions({ ...DEFAULT_CHROMA_KEY_OPTIONS });
              }}
            >
              RESET
            </Button>
            <Button
              size="xs"
              variant="primary"
              class="flex-1"
              disabled={batchItems().length === 0}
              onClick={exportAllBatch}
            >
              EXPORT ALL ({batchItems().length})
            </Button>
          </div>
        </WorkstationPanel>
      </div>
    </div>
  );
}
