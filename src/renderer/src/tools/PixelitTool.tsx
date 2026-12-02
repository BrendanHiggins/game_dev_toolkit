import { createSignal, createEffect, onMount } from 'solid-js';
import {
  DEFAULT_PIXELIT_SETTINGS,
  PixelitDitherMethod,
  PixelitPaletteMode,
  PixelitSettings,
  runPixelitPipeline,
} from '../lib/pixelit';
import { useIncomingImage } from '../lib/assetHandoff';
import { loadRandomTexture } from '../lib/bundledTextures';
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

export function PixelitTool(props: ToolProps) {
  let canvasRef: HTMLCanvasElement | undefined;
  let fileInputRef: HTMLInputElement | undefined;

  const [originalImage, setOriginalImage] = createSignal<HTMLImageElement | null>(null);
  const [settings, setSettings] = createSignal<PixelitSettings>({
    ...DEFAULT_PIXELIT_SETTINGS,
  });
  const [showOriginal, setShowOriginal] = createSignal<boolean>(false);
  const [copyFeedback, setCopyFeedback] = createSignal<boolean>(false);

  const loadImageFromDataUrl = (dataUrl: string) => {
    const img = new Image();
    img.onload = () => setOriginalImage(img);
    img.src = dataUrl;
  };

  const loadRandomSample = async () => {
    const tex = await loadRandomTexture();
    setOriginalImage(tex.image);
  };

  onMount(() => {
    const hadIncoming = useIncomingImage('pixelit', (img, name) => {
      setOriginalImage(img);
      props.onSetStatus?.(`LOADED INTO PIXEL IT: ${name}`);
    });
    if (!hadIncoming) {
      void loadRandomSample();
    }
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

  const handleExport = async () => {
    if (!canvasRef) return;
    const dataUrl = canvasRef.toDataURL('image/png');
    if (window.api?.saveImage) {
      const res = await window.api.saveImage(dataUrl, 'pixelit_export.png');
      if (!res.canceled && res.filePath) {
        props.onSetStatus?.(`EXPORTED: ${res.filePath}`);
      }
      return;
    }
    const a = document.createElement('a');
    a.download = 'pixelit_export.png';
    a.href = dataUrl;
    a.click();
  };

  const renderPipeline = () => {
    const img = originalImage();
    const canvas = canvasRef;
    if (!img || !canvas) return;

    props.onSetStatus?.('PIXELIZING BUFFER...');

    const cur = settings();
    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = img.width;
    srcCanvas.height = img.height;
    const sctx = srcCanvas.getContext('2d')!;
    sctx.drawImage(img, 0, 0);

    if (showOriginal()) {
      const workW = cur.exportSize === 'native' ? img.width : cur.exportSize;
      const workH = cur.exportSize === 'native' ? img.height : cur.exportSize;
      canvas.width = workW;
      canvas.height = workH;
      const ctx = canvas.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      const scale = Math.max(workW / img.width, workH / img.height);
      const sw = Math.max(1, Math.round(workW / scale));
      const sh = Math.max(1, Math.round(workH / scale));
      const sx = Math.floor((img.width - sw) / 2);
      const sy = Math.floor((img.height - sh) / 2);
      ctx.drawImage(srcCanvas, sx, sy, sw, sh, 0, 0, workW, workH);
      props.onSetResolution?.(`${workW}x${workH}`);
      props.onRegisterCanvas?.(canvas);
      props.onSetStatus?.('VIEWING ORIGINAL');
      return;
    }

    const processed = runPixelitPipeline(srcCanvas, cur);
    canvas.width = processed.width;
    canvas.height = processed.height;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(processed, 0, 0);

    props.onSetResolution?.(`${processed.width}x${processed.height}`);
    props.onRegisterCanvas?.(canvas);
    props.onSetStatus?.('READY');
  };

  createEffect(() => {
    originalImage();
    settings();
    showOriginal();
    renderPipeline();
  });

  return (
    <div class="flex-1 flex min-h-0 min-w-0 overflow-hidden bg-[#2b2d30]">
      {/* Center Viewport Area */}
      <ZoomableViewport
        overlay={
          <div class="flex items-center gap-2 bg-[#26282b]/90 backdrop-blur-xs border border-[#1c1d1f] p-1.5 rounded-[4px] shadow-lg">
            <Button
              size="xs"
              variant={showOriginal() ? 'accent' : 'default'}
              onClick={() => setShowOriginal(!showOriginal())}
            >
              {showOriginal() ? 'VIEWING ORIGINAL' : 'SHOW ORIGINAL'}
            </Button>

            <Button
              size="xs"
              variant="outline"
              onClick={() => setSettings({ ...DEFAULT_PIXELIT_SETTINGS })}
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

            <Button size="xs" variant="primary" onClick={() => void handleExport()}>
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
          style={{ 'image-rendering': 'pixelated' }}
        />
      </ZoomableViewport>

      {/* Right Controls Panel */}
      <div class="w-96 shrink-0 min-h-0 bg-[#26282b] border-l border-[#1c1d1f] flex flex-col overflow-y-auto dcc-scroll p-3 gap-3">
        <WorkstationPanel title="SOURCE ASSET" badge="INPUT">
          <div class="flex flex-col gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              class="sr-only"
              onChange={(e) => {
                const file = e.currentTarget.files?.[0];
                if (file) handleFileUpload(file);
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

        <WorkstationPanel title="01 // SPATIAL GEOMETRY" badge="PIXELS">
          <Slider
            label="Pixel Density"
            value={settings().pixelSize}
            min={1}
            max={64}
            unit="px"
            onChange={(val) => setSettings((s) => ({ ...s, pixelSize: val }))}
          />
          <Slider
            label="Edge Sensitivity"
            value={settings().edgeSensitivity}
            min={0}
            max={100}
            unit="%"
            onChange={(val) => setSettings((s) => ({ ...s, edgeSensitivity: val }))}
          />
        </WorkstationPanel>

        <WorkstationPanel title="02 // SIGNAL GAIN" badge="BCS">
          <Slider
            label="Brightness"
            value={settings().brightness}
            min={-100}
            max={100}
            onChange={(val) => setSettings((s) => ({ ...s, brightness: val }))}
          />
          <Slider
            label="Contrast"
            value={settings().contrast}
            min={0}
            max={200}
            unit="%"
            onChange={(val) => setSettings((s) => ({ ...s, contrast: val }))}
          />
          <Slider
            label="Saturation"
            value={settings().saturation}
            min={0}
            max={200}
            unit="%"
            onChange={(val) => setSettings((s) => ({ ...s, saturation: val }))}
          />
        </WorkstationPanel>

        <WorkstationPanel title="03 // CHROMA MAPPING" badge="PALETTE">
          <ResolutionStepper
            label="Output Dimension"
            value={settings().exportSize}
            allowNative={true}
            onSelectNative={() => setSettings((s) => ({ ...s, exportSize: 'native' }))}
            onChange={(val) => setSettings((s) => ({ ...s, exportSize: val }))}
          />
          <Select
            label="Palette"
            value={settings().paletteMode}
            disabled={settings().legacyQuakeIILut}
            options={[
              { label: '16 Colors (Adaptive)', value: 'adaptive-16' },
              { label: 'RAW (Full Color)', value: 'raw' },
              { label: '2 Colors (Adaptive)', value: 'adaptive-2' },
              { label: '4 Colors (Adaptive)', value: 'adaptive-4' },
              { label: '8 Colors (Adaptive)', value: 'adaptive-8' },
              { label: '32 Colors (Adaptive)', value: 'adaptive-32' },
              { label: '64 Colors (Adaptive)', value: 'adaptive-64' },
              { label: 'Game Boy DMG-01 (4)', value: 'gameboy' },
              { label: 'PICO-8 (16)', value: 'pico8' },
              { label: 'NES Retro (16)', value: 'nes' },
              { label: 'ENDESGA 32 (32)', value: 'endesga32' },
              { label: 'CGA (4)', value: 'cga' },
            ]}
            onChange={(val) =>
              setSettings((s) => ({ ...s, paletteMode: val as PixelitPaletteMode }))
            }
          />
          <div class="pt-1 border-t border-[#1c1d1f]">
            <Checkbox
              label="Legacy Quake II LUT (256-Col)"
              checked={settings().legacyQuakeIILut}
              onChange={(c) => setSettings((s) => ({ ...s, legacyQuakeIILut: c }))}
            />
          </div>
        </WorkstationPanel>

        <WorkstationPanel title="04 // RENDER POST" badge="POST">
          <Select
            label="Dither Method"
            value={settings().ditherMethod}
            options={[
              { label: 'None (Nearest Match)', value: 'none' },
              { label: 'Floyd-Steinberg', value: 'floyd' },
              { label: 'Atkinson Diffusion', value: 'atkinson' },
              { label: 'Bayer 4×4 (Ordered)', value: 'bayer4' },
              { label: 'Bayer 2×2 (Ordered)', value: 'bayer2' },
            ]}
            onChange={(val) =>
              setSettings((s) => ({ ...s, ditherMethod: val as PixelitDitherMethod }))
            }
          />
          <Slider
            label="Dither Strength"
            value={settings().ditherStrength}
            min={0}
            max={100}
            unit="%"
            disabled={settings().ditherMethod === 'none'}
            onChange={(val) => setSettings((s) => ({ ...s, ditherStrength: val }))}
          />
          <div class="pt-1 border-t border-[#1c1d1f]">
            <Checkbox
              label="Structural Outline"
              checked={settings().structuralOutline}
              onChange={(c) => setSettings((s) => ({ ...s, structuralOutline: c }))}
            />
          </div>
        </WorkstationPanel>
      </div>
    </div>
  );
}
