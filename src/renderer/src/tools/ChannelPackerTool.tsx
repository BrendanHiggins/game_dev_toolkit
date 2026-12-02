import { createSignal, createEffect, onMount, For, Show } from 'solid-js';
import { createStore } from 'solid-js/store';
import {
  ChannelSlotConfig,
  SourceChannel,
  packRgbaChannels,
  unpackRgbaChannels,
} from '../lib/channelPacker';
import { useIncomingImage } from '../lib/assetHandoff';
import { imageToCanvas, loadRandomTextures, loadRandomTexture } from '../lib/bundledTextures';
import { Button } from '../components/ui/Button';
import { Slider } from '../components/ui/Slider';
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

type SlotKey = 'r' | 'g' | 'b' | 'a';
type PackerPreset = 'unreal_orm' | 'unity_mask' | 'godot_orm' | 'custom';

interface SlotUiState extends ChannelSlotConfig {
  key: SlotKey;
  roleLabel: string;
  fileName: string;
}

const DEFAULT_SLOTS: SlotUiState[] = [
  { key: 'r', roleLabel: 'RED (R) — AO', fileName: 'EMPTY (FALLBACK)', canvas: null, sourceChannel: 'luma', invert: false, fallback: 255 },
  { key: 'g', roleLabel: 'GREEN (G) — ROUGHNESS', fileName: 'EMPTY (FALLBACK)', canvas: null, sourceChannel: 'luma', invert: false, fallback: 128 },
  { key: 'b', roleLabel: 'BLUE (B) — METALLIC', fileName: 'EMPTY (FALLBACK)', canvas: null, sourceChannel: 'luma', invert: false, fallback: 0 },
  { key: 'a', roleLabel: 'ALPHA (A) — HEIGHT / OPACITY', fileName: 'EMPTY (FALLBACK)', canvas: null, sourceChannel: 'luma', invert: false, fallback: 255 },
];

export function ChannelPackerTool(props: ToolProps) {
  let canvasRef: HTMLCanvasElement | undefined;
  let fileInputRef: HTMLInputElement | undefined;
  let pendingTarget: SlotKey | 'unpack' = 'r';

  const [toolMode, setToolMode] = createSignal<'pack' | 'unpack'>('pack');
  const [preset, setPreset] = createSignal<PackerPreset>('unreal_orm');
  const [exportSize, setExportSize] = createSignal<number | 'native'>('native');
  const [slots, setSlots] = createStore<SlotUiState[]>(DEFAULT_SLOTS.map((s) => ({ ...s })));

  // Unpack state
  const [unpackSource, setUnpackSource] = createSignal<HTMLCanvasElement | null>(null);
  const [unpackName, setUnpackName] = createSignal<string>('NO SOURCE LOADED');
  const [unpackView, setUnpackView] = createSignal<'rgba' | SlotKey>('rgba');
  const [copyFeedback, setCopyFeedback] = createSignal<boolean>(false);

  const loadSamplePack = async () => {
    const picked = await loadRandomTextures(3);
    if (picked[0]) {
      setSlots(0, { canvas: imageToCanvas(picked[0].image), fileName: picked[0].name });
    }
    if (picked[1]) {
      setSlots(1, { canvas: imageToCanvas(picked[1].image), fileName: picked[1].name });
    }
    if (picked[2]) {
      setSlots(2, { canvas: imageToCanvas(picked[2].image), fileName: picked[2].name });
    }
    if (picked[0]) {
      setUnpackSource(imageToCanvas(picked[0].image));
      setUnpackName(picked[0].name);
    }
  };

  onMount(() => {
    const hadIncoming = useIncomingImage('channelpacker', (img, name) => {
      const c = imageToCanvas(img);
      if (toolMode() === 'unpack') {
        setUnpackSource(c);
        setUnpackName(name);
      } else {
        setSlots(0, { canvas: c, fileName: name });
        setUnpackSource(c);
        setUnpackName(name);
      }
      props.onSetStatus?.(`LOADED INTO CHANNEL PACKER: ${name}`);
    });
    if (!hadIncoming) {
      void loadSamplePack();
    }
  });

  const applyPreset = (p: PackerPreset) => {
    setPreset(p);
    if (p === 'unreal_orm') {
      setSlots(0, { roleLabel: 'RED (R) — AMBIENT OCCLUSION', invert: false, fallback: 255 });
      setSlots(1, { roleLabel: 'GREEN (G) — ROUGHNESS', invert: false, fallback: 128 });
      setSlots(2, { roleLabel: 'BLUE (B) — METALLIC', invert: false, fallback: 0 });
      setSlots(3, { roleLabel: 'ALPHA (A) — OPACITY / HEIGHT', invert: false, fallback: 255 });
    } else if (p === 'unity_mask') {
      setSlots(0, { roleLabel: 'RED (R) — METALLIC', invert: false, fallback: 0 });
      setSlots(1, { roleLabel: 'GREEN (G) — AMBIENT OCCLUSION', invert: false, fallback: 255 });
      setSlots(2, { roleLabel: 'BLUE (B) — DETAIL MASK', invert: false, fallback: 0 });
      setSlots(3, { roleLabel: 'ALPHA (A) — SMOOTHNESS (INV ROUGH)', invert: true, fallback: 255 });
    } else if (p === 'godot_orm') {
      setSlots(0, { roleLabel: 'RED (R) — AMBIENT OCCLUSION', invert: false, fallback: 255 });
      setSlots(1, { roleLabel: 'GREEN (G) — ROUGHNESS', invert: false, fallback: 128 });
      setSlots(2, { roleLabel: 'BLUE (B) — METALLIC', invert: false, fallback: 0 });
      setSlots(3, { roleLabel: 'ALPHA (A) — UNUSED (255)', invert: false, fallback: 255 });
    }
  };

  const resolvePackDimensions = (): { w: number; h: number } => {
    const es = exportSize();
    if (es !== 'native') return { w: es, h: es };
    for (let i = 0; i < slots.length; i++) {
      const c = slots[i].canvas;
      if (c) return { w: c.width, h: c.height };
    }
    return { w: 512, h: 512 };
  };

  const renderPipeline = () => {
    const canvas = canvasRef;
    if (!canvas) return;

    if (toolMode() === 'pack') {
      const { w, h } = resolvePackDimensions();
      const packed = packRgbaChannels({
        width: w,
        height: h,
        r: slots[0],
        g: slots[1],
        b: slots[2],
        a: slots[3],
      });
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d')!;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(packed, 0, 0);

      props.onSetResolution?.(`${w}x${h}`);
      props.onRegisterCanvas?.(canvas);
      props.onSetStatus?.(`PACKED RGBA (${preset().toUpperCase()})`);
      return;
    }

    const src = unpackSource();
    if (!src) return;
    const vw = unpackView();
    canvas.width = src.width;
    canvas.height = src.height;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, src.width, src.height);

    if (vw === 'rgba') {
      ctx.drawImage(src, 0, 0);
    } else {
      const split = unpackRgbaChannels(src);
      ctx.drawImage(split[vw], 0, 0);
    }

    props.onSetResolution?.(`${src.width}x${src.height}`);
    props.onRegisterCanvas?.(canvas);
    props.onSetStatus?.(`UNPACK PREVIEW: ${vw.toUpperCase()}`);
  };

  createEffect(() => {
    toolMode();
    exportSize();
    for (let i = 0; i < slots.length; i++) {
      slots[i].canvas;
      slots[i].sourceChannel;
      slots[i].invert;
      slots[i].fallback;
    }
    unpackSource();
    unpackView();
    renderPipeline();
  });

  const assignLoadedImage = (img: HTMLImageElement, fileName: string, target: SlotKey | 'unpack') => {
    const c = imageToCanvas(img);
    if (target === 'unpack') {
      setUnpackSource(c);
      setUnpackName(fileName);
      return;
    }
    const idx = slots.findIndex((s) => s.key === target);
    if (idx !== -1) {
      setSlots(idx, { canvas: c, fileName });
    }
  };

  const handleImport = async (target: SlotKey | 'unpack') => {
    if (window.api?.openImage) {
      const res = await window.api.openImage();
      if (!res.canceled && res.dataUrl) {
        const img = new Image();
        img.onload = () => assignLoadedImage(img, res.fileName ?? 'image.png', target);
        img.src = res.dataUrl;
      }
      return;
    }
    pendingTarget = target;
    fileInputRef?.click();
  };

  const handleRandomForSlot = async (target: SlotKey | 'unpack') => {
    const tex = await loadRandomTexture();
    assignLoadedImage(tex.image, tex.name, target);
  };

  const handleCopy = async () => {
    if (!canvasRef) return;
    const dataUrl = canvasRef.toDataURL('image/png');
    if (window.api?.copyImageToClipboard) {
      await window.api.copyImageToClipboard(dataUrl);
    }
    setCopyFeedback(true);
    props.onSetStatus?.('COPIED PNG TO CLIPBOARD');
    window.setTimeout(() => setCopyFeedback(false), 1500);
  };

  const exportActivePng = async () => {
    if (!canvasRef) return;
    const dataUrl = canvasRef.toDataURL('image/png');
    const name = toolMode() === 'pack' ? `packed_${preset()}.png` : `channel_${unpackView()}.png`;
    if (window.api?.saveImage) {
      const res = await window.api.saveImage(dataUrl, name);
      if (!res.canceled && res.filePath) props.onSetStatus?.(`EXPORTED: ${res.filePath}`);
      return;
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = name;
    a.click();
  };

  const exportAllUnpacked = () => {
    const src = unpackSource();
    if (!src) return;
    const split = unpackRgbaChannels(src);
    (['r', 'g', 'b', 'a'] as const).forEach((ch, idx) => {
      window.setTimeout(() => {
        const a = document.createElement('a');
        a.href = split[ch].toDataURL('image/png');
        a.download = `unpacked_${ch.toUpperCase()}.png`;
        a.click();
      }, idx * 140);
    });
    props.onSetStatus?.('EXPORTING R, G, B, A CHANNELS...');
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
          if (f) {
            const r = new FileReader();
            r.onload = (ev) => {
              const img = new Image();
              img.onload = () => assignLoadedImage(img, f.name, pendingTarget);
              img.src = ev.target?.result as string;
            };
            r.readAsDataURL(f);
          }
          e.currentTarget.value = '';
        }}
      />

      {/* Viewport */}
      <ZoomableViewport
        checkerboard
        overlay={
          <div class="flex items-center gap-1.5 bg-[#26282b]/90 backdrop-blur-xs border border-[#1c1d1f] p-1.5 rounded-[4px] shadow-lg">
            <Show when={toolMode() === 'unpack'}>
              {(['rgba', 'r', 'g', 'b', 'a'] as const).map((ch) => (
                <Button
                  size="xs"
                  variant={unpackView() === ch ? 'accent' : 'default'}
                  onClick={() => setUnpackView(ch)}
                >
                  {ch.toUpperCase()}
                </Button>
              ))}
              <div class="h-4 w-px bg-[#1c1d1f] mx-0.5" />
            </Show>

            <Button
              size="xs"
              variant={copyFeedback() ? 'accent' : 'default'}
              onClick={() => void handleCopy()}
            >
              {copyFeedback() ? 'COPIED' : 'COPY'}
            </Button>
            <Button size="xs" variant="primary" onClick={() => void exportActivePng()}>
              {toolMode() === 'pack' ? 'EXPORT PACKED PNG' : 'EXPORT CHANNEL PNG'}
            </Button>
            <Show when={toolMode() === 'unpack'}>
              <Button size="xs" variant="default" onClick={exportAllUnpacked}>
                EXPORT ALL 4 (R/G/B/A)
              </Button>
            </Show>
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

      {/* Right Controls Sidebar */}
      <div class="w-96 shrink-0 min-h-0 bg-[#26282b] border-l border-[#1c1d1f] flex flex-col overflow-y-auto dcc-scroll p-3 gap-3">
        <WorkstationPanel title="MODE & PRESET" badge={toolMode().toUpperCase()}>
          <div class="grid grid-cols-2 gap-1.5">
            <Button
              size="xs"
              variant={toolMode() === 'pack' ? 'accent' : 'default'}
              onClick={() => setToolMode('pack')}
            >
              PACK RGBA
            </Button>
            <Button
              size="xs"
              variant={toolMode() === 'unpack' ? 'accent' : 'default'}
              onClick={() => setToolMode('unpack')}
            >
              UNPACK RGBA
            </Button>
          </div>

          <Show when={toolMode() === 'pack'}>
            <Select
              label="Engine Target Preset"
              value={preset()}
              options={[
                { label: 'Unreal ORM (AO / Rough / Metal)', value: 'unreal_orm' },
                { label: 'Unity Mask (Metal / AO / Detail / Smooth)', value: 'unity_mask' },
                { label: 'Godot ORM (AO / Rough / Metal)', value: 'godot_orm' },
                { label: 'Custom RGBA Mapping', value: 'custom' },
              ]}
              onChange={(val) => applyPreset(val as PackerPreset)}
            />
            <ResolutionStepper
              label="Output Resolution"
              value={exportSize()}
              allowNative
              onSelectNative={() => setExportSize('native')}
              onChange={(val) => setExportSize(val)}
            />
          </Show>
        </WorkstationPanel>

        <Show
          when={toolMode() === 'pack'}
          fallback={
            <WorkstationPanel title="UNPACK SOURCE" badge="RGBA">
              <div class="px-2 py-1.5 bg-[#141414] border border-[#2c2c2c] rounded-[2px] font-mono text-[10px] text-[#94a3b8] truncate">
                {unpackName()}
              </div>
              <div class="grid grid-cols-2 gap-1.5">
                <Button size="xs" variant="default" onClick={() => void handleImport('unpack')}>
                  IMPORT PACKED...
                </Button>
                <Button size="xs" variant="outline" onClick={() => void handleRandomForSlot('unpack')}>
                  LOAD RANDOM
                </Button>
              </div>
              <p class="font-mono text-[10px] text-[#8b949e] leading-relaxed">
                Select R, G, B, or A in the bottom bar to inspect individual extracted grayscale maps or export all 4 at once.
              </p>
            </WorkstationPanel>
          }
        >
          <WorkstationPanel title="CHANNEL SLOTS (R / G / B / A)" badge="4-CH">
            <div class="flex flex-col gap-2.5">
              <For each={slots}>
                {(slot, idx) => (
                  <div class="p-2 bg-[#1b1c1f] border border-[#2c2c2c] rounded-[3px] flex flex-col gap-1.5">
                    <div class="flex items-center justify-between gap-2">
                      <span class="font-mono text-[10px] font-bold text-[#e2e8f0] uppercase truncate">
                        {slot.roleLabel}
                      </span>
                      <span class="font-mono text-[9px] text-[#8b949e] shrink-0">
                        {slot.canvas ? `${slot.canvas.width}×${slot.canvas.height}` : `FILL ${slot.fallback}`}
                      </span>
                    </div>

                    <div class="flex items-center gap-1.5">
                      <Button
                        size="xs"
                        variant="default"
                        class="flex-1"
                        onClick={() => void handleImport(slot.key)}
                      >
                        {slot.canvas ? 'REPLACE...' : 'IMPORT...'}
                      </Button>
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => void handleRandomForSlot(slot.key)}
                      >
                        RANDOM
                      </Button>
                      <Show when={slot.canvas}>
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() =>
                            setSlots(idx(), { canvas: null, fileName: 'EMPTY (FALLBACK)' })
                          }
                        >
                          CLEAR
                        </Button>
                      </Show>
                    </div>

                    <div class="grid grid-cols-2 gap-2 items-end">
                      <Select
                        label="Read Channel"
                        value={slot.sourceChannel}
                        disabled={!slot.canvas}
                        options={[
                          { label: 'Luminance', value: 'luma' },
                          { label: 'Red (R)', value: 'r' },
                          { label: 'Green (G)', value: 'g' },
                          { label: 'Blue (B)', value: 'b' },
                          { label: 'Alpha (A)', value: 'a' },
                        ]}
                        onChange={(val) =>
                          setSlots(idx(), 'sourceChannel', val as SourceChannel)
                        }
                      />
                      <div class="pb-1">
                        <Checkbox
                          label="Invert"
                          checked={slot.invert}
                          onChange={(c) => setSlots(idx(), 'invert', c)}
                        />
                      </div>
                    </div>

                    <Show when={!slot.canvas}>
                      <Slider
                        label="Solid Fallback Value"
                        value={slot.fallback}
                        min={0}
                        max={255}
                        onChange={(val) => setSlots(idx(), 'fallback', val)}
                      />
                    </Show>
                  </div>
                )}
              </For>
            </div>
          </WorkstationPanel>
        </Show>
      </div>
    </div>
  );
}
