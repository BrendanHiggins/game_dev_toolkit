import { createSignal, createEffect, onMount, Show } from 'solid-js';
import { makeSeamless } from '../lib/seamless';
import { useIncomingImage } from '../lib/assetHandoff';
import { loadRandomTexture } from '../lib/bundledTextures';
import { Button } from '../components/ui/Button';
import { Slider } from '../components/ui/Slider';
import { Checkbox } from '../components/ui/Checkbox';
import { ResolutionStepper } from '../components/ui/ResolutionStepper';
import { WorkstationPanel } from '../components/workstation/WorkstationPanel';
import { ZoomableViewport } from '../components/workstation/ZoomableViewport';
import { MeshViewer } from '../three/MeshViewer';

export interface ToolProps {
  onRegisterCanvas?: (canvas: HTMLCanvasElement | null) => void;
  onSetStatus?: (status: string) => void;
  onSetResolution?: (res: string) => void;
}

export function TextureTileTool(props: ToolProps) {
  let singleCanvasRef: HTMLCanvasElement | undefined;
  let tiledCanvasRef: HTMLCanvasElement | undefined;

  const [sourceImg, setSourceImg] = createSignal<HTMLImageElement | null>(null);
  const [blend, setBlend] = createSignal<number>(25);
  const [mirror, setMirror] = createSignal<boolean>(false);
  const [brightness, setBrightness] = createSignal<number>(0);
  const [contrast, setContrast] = createSignal<number>(100);
  const [exportSize, setExportSize] = createSignal<number>(512);
  const [viewMode, setViewMode] = createSignal<'single' | 'repeat2x2' | 'repeat4x4' | '3d'>('single');
  const [renderVersion, setRenderVersion] = createSignal<number>(0);

  const loadRandomSample = async () => {
    const tex = await loadRandomTexture();
    setSourceImg(tex.image);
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

  const handleNativeOpen = async () => {
    if (window.api?.openImage) {
      const res = await window.api.openImage();
      if (!res.canceled && res.dataUrl) {
        const img = new Image();
        img.onload = () => setSourceImg(img);
        img.src = res.dataUrl;
      }
    }
  };

  const processSeamless = () => {
    const img = sourceImg();
    if (!img || !singleCanvasRef) return;

    props.onSetStatus?.('BLENDING EDGES...');
    const size = exportSize();
    singleCanvasRef.width = size;
    singleCanvasRef.height = size;

    const ctx = singleCanvasRef.getContext('2d')!;
    ctx.filter = `brightness(${100 + brightness()}%) contrast(${contrast()}%)`;
    ctx.drawImage(img, 0, 0, size, size);
    ctx.filter = 'none';

    makeSeamless(singleCanvasRef, {
      overlap: blend(),
      mirror: mirror(),
    });

    setRenderVersion((v) => v + 1);
    props.onSetResolution?.(`${size}x${size}`);
    props.onRegisterCanvas?.(singleCanvasRef);

    // Also update 2x2 or 4x4 repeat canvas
    renderRepeatPreview();
    props.onSetStatus?.('READY');
  };

  const renderRepeatPreview = () => {
    if (!singleCanvasRef || !tiledCanvasRef) return;
    const size = exportSize();
    const mode = viewMode();
    const repeat = mode === 'repeat4x4' ? 4 : 2;
    tiledCanvasRef.width = size;
    tiledCanvasRef.height = size;

    const tctx = tiledCanvasRef.getContext('2d')!;
    tctx.clearRect(0, 0, size, size);

    const step = size / repeat;
    for (let y = 0; y < repeat; y++) {
      for (let x = 0; x < repeat; x++) {
        tctx.drawImage(singleCanvasRef, x * step, y * step, step, step);
      }
    }
  };

  onMount(() => {
    const hadIncoming = useIncomingImage('tiletexture', (img, name) => {
      setSourceImg(img);
      props.onSetStatus?.(`LOADED INTO TEXTURE TILE: ${name}`);
    });
    if (!hadIncoming) {
      void loadRandomSample();
    }
  });

  createEffect(() => {
    sourceImg();
    blend();
    mirror();
    brightness();
    contrast();
    exportSize();
    processSeamless();
  });

  createEffect(() => {
    const mode = viewMode();
    renderRepeatPreview();
    if (mode === 'single') {
      props.onRegisterCanvas?.(singleCanvasRef || null);
    } else if (mode === 'repeat2x2' || mode === 'repeat4x4') {
      props.onRegisterCanvas?.(tiledCanvasRef || null);
    }
  });

  const handleExport = async () => {
    const isRepeat = viewMode() === 'repeat2x2' || viewMode() === 'repeat4x4';
    const canvas = isRepeat ? (tiledCanvasRef || singleCanvasRef) : singleCanvasRef;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const filename = isRepeat ? 'seamless_tile_repeat.png' : 'seamless_tile_export.png';
    if (window.api?.saveImage) {
      await window.api.saveImage(dataUrl, filename);
    } else {
      const a = document.createElement('a');
      a.download = filename;
      a.href = dataUrl;
      a.click();
    }
  };

  return (
    <div class="flex-1 flex min-h-0 min-w-0 overflow-hidden bg-[#2b2d30]">
      {/* Main Viewport Area */}
      <ZoomableViewport
        disabled={viewMode() === '3d'}
        overlay={
          <div class="flex items-center gap-2 bg-[#26282b]/90 backdrop-blur-xs border border-[#1c1d1f] p-1.5 rounded-[4px] shadow-lg">
            <Button
              size="xs"
              variant={viewMode() === 'single' ? 'accent' : 'default'}
              onClick={() => setViewMode('single')}
            >
              1X SINGLE
            </Button>
            <Button
              size="xs"
              variant={viewMode() === 'repeat2x2' ? 'accent' : 'default'}
              onClick={() => setViewMode('repeat2x2')}
            >
              2X2 TILING
            </Button>
            <Button
              size="xs"
              variant={viewMode() === 'repeat4x4' ? 'accent' : 'default'}
              onClick={() => setViewMode('repeat4x4')}
            >
              4X4 TILING
            </Button>
            <Button
              size="xs"
              variant={viewMode() === '3d' ? 'accent' : 'default'}
              onClick={() => setViewMode('3d')}
            >
              3D MESH PREVIEW
            </Button>

            <div class="h-4 w-px bg-[#1c1d1f]" />

            <Button size="xs" variant="primary" onClick={handleExport}>
              EXPORT PNG
            </Button>
          </div>
        }
      >
        {/* Single Canvas Viewport */}
        <div class={viewMode() === 'single' ? 'flex items-center justify-center' : 'hidden'}>
          <canvas
            ref={(el) => {
              singleCanvasRef = el;
              if (viewMode() === 'single') props.onRegisterCanvas?.(el);
            }}
            class="shadow-md rounded-[2px]"
            style={{ 'image-rendering': exportSize() <= 64 ? 'pixelated' : 'auto' }}
          />
        </div>

        {/* Tiled Repeat Canvas Viewport */}
        <div
          class={
            viewMode() === 'repeat2x2' || viewMode() === 'repeat4x4'
              ? 'flex items-center justify-center'
              : 'hidden'
          }
        >
          <canvas
            ref={(el) => {
              tiledCanvasRef = el;
              if (viewMode() === 'repeat2x2' || viewMode() === 'repeat4x4') props.onRegisterCanvas?.(el);
            }}
            class="shadow-md rounded-[2px]"
            style={{ 'image-rendering': exportSize() <= 64 ? 'pixelated' : 'auto' }}
          />
        </div>

        {/* 3D Mesh Viewport */}
        <div
          class={`w-full h-full max-h-[75vh] border border-[#1c1d1f] rounded-[4px] overflow-hidden ${
            viewMode() === '3d' ? 'block' : 'hidden'
          }`}
        >
          <MeshViewer
            diffuseCanvas={() => {
              renderVersion();
              return singleCanvasRef || null;
            }}
            repeat={2}
          />
        </div>
      </ZoomableViewport>

      {/* Right Controls Panel */}
      <div class="w-96 shrink-0 min-h-0 bg-[#26282b] border-l border-[#1c1d1f] flex flex-col overflow-y-auto dcc-scroll p-3 gap-3">
        <WorkstationPanel title="INPUT TEXTURE" badge="SOURCE">
          <div class="flex flex-col gap-2">
            <Button size="sm" variant="default" onClick={handleNativeOpen}>
              BROWSE TEXTURE FILE...
            </Button>
            <label class="flex items-center justify-center h-8 px-3 text-[12px] bg-[#383b40] hover:bg-[#444850] text-[#f0f3f6] border border-[#1c1d1f] rounded-[3px] cursor-pointer transition-colors">
              <span>UPLOAD LOCAL FILE</span>
              <input
                type="file"
                accept="image/*"
                class="sr-only"
                onChange={(e) => {
                  const file = e.currentTarget.files?.[0];
                  if (file) handleFileUpload(file);
                }}
              />
            </label>
            <Button size="xs" variant="outline" onClick={() => void loadRandomSample()}>
              LOAD RANDOM TEXTURE
            </Button>
            <ResolutionStepper
              label="Target Resolution"
              value={exportSize()}
              onChange={(val) => setExportSize(val)}
            />
          </div>
        </WorkstationPanel>

        <WorkstationPanel title="SEAMLESS BLENDING" badge="EDGES">
          <Slider
            label="Edge Overlap Blend"
            value={blend()}
            min={0}
            max={50}
            unit="%"
            onChange={(val) => setBlend(val)}
          />
          <Checkbox
            label="Apply XY Mirror Symmetry"
            checked={mirror()}
            onChange={(c) => setMirror(c)}
          />
        </WorkstationPanel>

        <WorkstationPanel title="POST ADJUSTMENT" badge="COLOR">
          <Slider
            label="Brightness Offset"
            value={brightness()}
            min={-100}
            max={100}
            onChange={(val) => setBrightness(val)}
          />
          <Slider
            label="Contrast Ratio"
            value={contrast()}
            min={0}
            max={200}
            unit="%"
            onChange={(val) => setContrast(val)}
          />
        </WorkstationPanel>
      </div>
    </div>
  );
}
