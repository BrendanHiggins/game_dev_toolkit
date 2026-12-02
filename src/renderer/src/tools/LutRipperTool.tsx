import { createSignal, createEffect, onMount } from 'solid-js';
import {
  extractLutFromImagePair,
  extractLutFromHald,
  drawHaldCanvas,
  exportToCube,
  sampleLut3D,
  gradePixel,
  DEFAULT_GRADE_SETTINGS,
  ColorGradeSettings,
  Lut3D,
} from '../lib/lut';
import { useIncomingImage } from '../lib/assetHandoff';
import { loadRandomTexture, loadImageFromDataUrl } from '../lib/bundledTextures';
import { Button } from '../components/ui/Button';
import { Select } from '../components/ui/Select';
import { WorkstationPanel } from '../components/workstation/WorkstationPanel';
import { ZoomableViewport } from '../components/workstation/ZoomableViewport';

export interface ToolProps {
  onRegisterCanvas?: (canvas: HTMLCanvasElement | null) => void;
  onSetStatus?: (status: string) => void;
  onSetResolution?: (res: string) => void;
}

export function LutRipperTool(props: ToolProps) {
  let mainCanvasRef: HTMLCanvasElement | undefined;

  const [mode, setMode] = createSignal<'pair' | 'hald'>('pair');
  const [beforeImg, setBeforeImg] = createSignal<HTMLImageElement | null>(null);
  const [afterImg, setAfterImg] = createSignal<HTMLImageElement | null>(null);
  const [haldImg, setHaldImg] = createSignal<HTMLImageElement | null>(null);
  const [lutSize, setLutSize] = createSignal<number>(17);
  const [viewMode, setViewMode] = createSignal<'split' | 'before' | 'after' | 'hald'>('split');
  const [extractedLut, setExtractedLut] = createSignal<Lut3D | null>(null);

  const SAMPLE_GRADE: ColorGradeSettings = {
    ...DEFAULT_GRADE_SETTINGS,
    exposure: 0.1,
    contrast: 125,
    saturation: 115,
    shadowsTint: { r: -30, g: 15, b: 40 },
    highlightsTint: { r: 45, g: 25, b: -20 },
    colorBalance: { cyanRed: 10, magentaGreen: -5, yellowBlue: -15 },
  };

  const loadRandomSamplePair = async () => {
    const tex = await loadRandomTexture();
    const w = tex.image.width || 128;
    const h = tex.image.height || 128;

    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (ctx) {
      ctx.drawImage(tex.image, 0, 0, w, h);
      const imgData = ctx.getImageData(0, 0, w, h);
      const data = imgData.data;
      for (let i = 0; i < data.length; i += 4) {
        const [gr, gg, gb] = gradePixel(data[i], data[i + 1], data[i + 2], SAMPLE_GRADE);
        data[i] = gr;
        data[i + 1] = gg;
        data[i + 2] = gb;
      }
      ctx.putImageData(imgData, 0, 0);
    }

    const gradedImg = await loadImageFromDataUrl(c.toDataURL('image/png'));
    setBeforeImg(tex.image);
    setAfterImg(gradedImg);
  };

  onMount(() => {
    const hadIncoming = useIncomingImage('lutripper', (img, name) => {
      setBeforeImg(img);
      props.onSetStatus?.(`LOADED BEFORE IMAGE: ${name}`);
    });
    if (!hadIncoming) {
      void loadRandomSamplePair();
    }
  });

  const ripLut = () => {
    if (!mainCanvasRef) return;
    props.onSetStatus?.('RIPPING LUT TRANSFORMATION...');

    if (mode() === 'pair') {
      const b = beforeImg();
      const a = afterImg();
      if (!b || !a) return;

      const w = Math.min(b.width, a.width);
      const h = Math.min(b.height, a.height);

      const bCanvas = document.createElement('canvas');
      bCanvas.width = w;
      bCanvas.height = h;
      const bCtx = bCanvas.getContext('2d')!;
      bCtx.drawImage(b, 0, 0, w, h);
      const bData = bCtx.getImageData(0, 0, w, h);

      const aCanvas = document.createElement('canvas');
      aCanvas.width = w;
      aCanvas.height = h;
      const aCtx = aCanvas.getContext('2d')!;
      aCtx.drawImage(a, 0, 0, w, h);
      const aData = aCtx.getImageData(0, 0, w, h);

      const lut = extractLutFromImagePair(bData, aData, lutSize());
      setExtractedLut(lut);

      // Render Viewport
      mainCanvasRef.width = w;
      mainCanvasRef.height = h;
      const mCtx = mainCanvasRef.getContext('2d')!;

      const vm = viewMode();
      if (vm === 'before') {
        mCtx.drawImage(bCanvas, 0, 0);
      } else if (vm === 'after') {
        mCtx.drawImage(aCanvas, 0, 0);
      } else if (vm === 'hald') {
        drawHaldCanvas(mainCanvasRef, 8, (r, g, b) => sampleLut3D(lut, r, g, b));
      } else {
        // Split view
        mCtx.drawImage(bCanvas, 0, 0);
        mCtx.save();
        mCtx.beginPath();
        mCtx.rect(w / 2, 0, w / 2, h);
        mCtx.clip();
        mCtx.drawImage(aCanvas, 0, 0);
        mCtx.restore();

        // Divider line
        mCtx.strokeStyle = '#ffffff';
        mCtx.lineWidth = 2;
        mCtx.beginPath();
        mCtx.moveTo(w / 2, 0);
        mCtx.lineTo(w / 2, h);
        mCtx.stroke();
      }

      props.onSetResolution?.(`${w}x${h}`);
      props.onRegisterCanvas?.(mainCanvasRef);
      props.onSetStatus?.(`LUT RIPPED (${lutSize()}x${lutSize()}x${lutSize()})`);
    } else {
      // HALD mode
      const hImg = haldImg();
      if (!hImg) return;

      const hCanvas = document.createElement('canvas');
      hCanvas.width = hImg.width;
      hCanvas.height = hImg.height;
      const hCtx = hCanvas.getContext('2d')!;
      hCtx.drawImage(hImg, 0, 0);

      const level = hImg.width >= 512 ? 8 : 4;
      const lut = extractLutFromHald(hCanvas, level, lutSize());
      setExtractedLut(lut);

      mainCanvasRef.width = hImg.width;
      mainCanvasRef.height = hImg.height;
      const mCtx = mainCanvasRef.getContext('2d')!;
      mCtx.drawImage(hImg, 0, 0);

      props.onSetResolution?.(`${hImg.width}x${hImg.height}`);
      props.onRegisterCanvas?.(mainCanvasRef);
      props.onSetStatus?.(`HALD LUT EXTRACTED`);
    }
  };

  createEffect(() => {
    mode();
    beforeImg();
    afterImg();
    haldImg();
    lutSize();
    viewMode();
    ripLut();
  });

  const exportCubeFile = () => {
    const lut = extractedLut();
    if (!lut) return;
    const cubeText = exportToCube(lut, 'Ripped_Color_LUT');
    const blob = new Blob([cubeText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ripped_lut_${lut.size}x${lut.size}.cube`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportHaldPng = () => {
    const lut = extractedLut();
    if (!lut) return;
    const c = document.createElement('canvas');
    drawHaldCanvas(c, 8, (r, g, b) => sampleLut3D(lut, r, g, b));
    const dataUrl = c.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'ripped_hald8.png';
    a.click();
  };

  const exportNeutralHaldPng = () => {
    const c = document.createElement('canvas');
    drawHaldCanvas(c, 8);
    const dataUrl = c.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'neutral_identity_hald8.png';
    a.click();
  };

  const handleUpload = (file: File, target: 'before' | 'after' | 'hald') => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        if (target === 'before') setBeforeImg(img);
        else if (target === 'after') setAfterImg(img);
        else setHaldImg(img);
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div class="flex-1 flex min-h-0 min-w-0 overflow-hidden bg-[#2b2d30]">
      {/* Viewport */}
      <ZoomableViewport
        overlay={
          <div class="flex items-center gap-2 bg-[#26282b]/90 backdrop-blur-xs border border-[#1c1d1f] p-1.5 rounded-[4px] shadow-lg">
            <Button
              size="xs"
              variant={viewMode() === 'split' ? 'accent' : 'default'}
              onClick={() => setViewMode('split')}
            >
              SPLIT (BEFORE / AFTER)
            </Button>
            <Button
              size="xs"
              variant={viewMode() === 'before' ? 'accent' : 'default'}
              onClick={() => setViewMode('before')}
            >
              BEFORE
            </Button>
            <Button
              size="xs"
              variant={viewMode() === 'after' ? 'accent' : 'default'}
              onClick={() => setViewMode('after')}
            >
              AFTER
            </Button>
            <Button
              size="xs"
              variant={viewMode() === 'hald' ? 'accent' : 'default'}
              onClick={() => setViewMode('hald')}
            >
              HALD 8 GRID
            </Button>

            <div class="h-4 w-px bg-[#1c1d1f]" />

            <Button size="xs" variant="primary" onClick={exportCubeFile}>
              EXPORT .CUBE
            </Button>
            <Button size="xs" variant="default" onClick={exportHaldPng}>
              EXPORT HALD PNG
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
        <WorkstationPanel title="EXTRACTION SOURCE" badge="SOURCE">
          <Select
            label="Extraction Mode"
            value={mode()}
            options={[
              { label: 'Before & After Image Pair', value: 'pair' },
              { label: 'Graded HALD Image', value: 'hald' },
            ]}
            onChange={(val) => setMode(val as 'pair' | 'hald')}
          />

          {mode() === 'pair' ? (
            <div class="flex flex-col gap-2">
              <span class="font-mono text-[10px] text-[#8b949e] uppercase font-bold">
                1. BEFORE (NEUTRAL / RAW)
              </span>
              <label class="flex items-center justify-center h-7 px-3 text-[11px] bg-[#383b40] hover:bg-[#444850] text-[#f0f3f6] border border-[#1c1d1f] rounded-[3px] cursor-pointer">
                <span>CHOOSE BEFORE IMAGE...</span>
                <input
                  type="file"
                  accept="image/*"
                  class="sr-only"
                  onChange={(e) => {
                    const f = e.currentTarget.files?.[0];
                    if (f) handleUpload(f, 'before');
                  }}
                />
              </label>

              <span class="font-mono text-[10px] text-[#8b949e] uppercase font-bold mt-1">
                2. AFTER (COLOR GRADED)
              </span>
              <label class="flex items-center justify-center h-7 px-3 text-[11px] bg-[#383b40] hover:bg-[#444850] text-[#f0f3f6] border border-[#1c1d1f] rounded-[3px] cursor-pointer">
                <span>CHOOSE AFTER IMAGE...</span>
                <input
                  type="file"
                  accept="image/*"
                  class="sr-only"
                  onChange={(e) => {
                    const f = e.currentTarget.files?.[0];
                    if (f) handleUpload(f, 'after');
                  }}
                />
              </label>

              <Button size="xs" variant="outline" onClick={() => void loadRandomSamplePair()}>
                LOAD RANDOM SAMPLE PAIR
              </Button>
            </div>
          ) : (
            <div class="flex flex-col gap-2">
              <span class="font-mono text-[10px] text-[#8b949e] uppercase font-bold">
                GRADED HALD PNG
              </span>
              <label class="flex items-center justify-center h-7 px-3 text-[11px] bg-[#383b40] hover:bg-[#444850] text-[#f0f3f6] border border-[#1c1d1f] rounded-[3px] cursor-pointer">
                <span>UPLOAD GRADED HALD...</span>
                <input
                  type="file"
                  accept="image/*"
                  class="sr-only"
                  onChange={(e) => {
                    const f = e.currentTarget.files?.[0];
                    if (f) handleUpload(f, 'hald');
                  }}
                />
              </label>
            </div>
          )}

          <Select
            label="Color Table Precision (LUT)"
            value={lutSize()}
            options={[
              { label: '17 x 17 x 17 (Fast / Lightweight)', value: 17 },
              { label: '33 x 33 x 33 (Standard DCC / DaVinci)', value: 33 },
            ]}
            onChange={(val) => setLutSize(parseInt(val, 10))}
          />
        </WorkstationPanel>

        <WorkstationPanel title="EXPORT & NEUTRALIZE" badge="OUTPUT">
          <Button size="sm" variant="primary" onClick={exportCubeFile}>
            DOWNLOAD .CUBE 3D LUT
          </Button>
          <Button size="sm" variant="default" onClick={exportHaldPng}>
            DOWNLOAD HALD 8 PNG (512x512)
          </Button>
          <div class="h-px bg-[#1c1d1f] my-1" />
          <Button size="xs" variant="outline" onClick={exportNeutralHaldPng}>
            EXPORT IDENTITY HALD (FOR EXTERNAL GRADING)
          </Button>
          <p class="font-mono text-[10px] text-[#8b949e] leading-normal">
            Take the Neutral Identity HALD into Photoshop, Blender, or DaVinci, apply any color adjustment layers, save, and drop it back here to rip the exact grade.
          </p>
        </WorkstationPanel>
      </div>
    </div>
  );
}
