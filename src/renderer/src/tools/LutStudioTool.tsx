import { createSignal, createEffect, onMount, Show } from 'solid-js';
import {
  ColorGradeSettings,
  DEFAULT_GRADE_SETTINGS,
  buildLutFromSettings,
  drawHaldCanvas,
  exportToCube,
  gradePixel,
  parseCubeLut,
  sampleLut3D,
  Lut3D,
} from '../lib/lut';
import { useIncomingImage } from '../lib/assetHandoff';
import { loadRandomTexture } from '../lib/bundledTextures';
import { Button } from '../components/ui/Button';
import { Slider } from '../components/ui/Slider';
import { Select } from '../components/ui/Select';
import { WorkstationPanel } from '../components/workstation/WorkstationPanel';
import { ZoomableViewport } from '../components/workstation/ZoomableViewport';

export interface ToolProps {
  onRegisterCanvas?: (canvas: HTMLCanvasElement | null) => void;
  onSetStatus?: (status: string) => void;
  onSetResolution?: (res: string) => void;
}

const PRESETS: Record<string, Partial<ColorGradeSettings>> = {
  'Teal & Orange': {
    exposure: 0.1,
    contrast: 125,
    saturation: 110,
    shadowsTint: { r: -30, g: 15, b: 40 },
    highlightsTint: { r: 45, g: 25, b: -20 },
    colorBalance: { cyanRed: 10, magentaGreen: -5, yellowBlue: -15 },
  },
  'Bleach Bypass': {
    contrast: 150,
    saturation: 45,
    brightness: 10,
    gamma: 1.1,
    shadowsTint: { r: 5, g: 5, b: 5 },
    highlightsTint: { r: 10, g: 10, b: 10 },
  },
  'Cyberpunk Neon': {
    contrast: 135,
    saturation: 140,
    hue: 15,
    shadowsTint: { r: 40, g: -20, b: 50 },
    midtonesTint: { r: -10, g: 30, b: 20 },
    highlightsTint: { r: 60, g: 0, b: 40 },
    colorBalance: { cyanRed: 15, magentaGreen: 20, yellowBlue: 10 },
  },
  'Vintage Warm Film': {
    exposure: 0.05,
    contrast: 90,
    saturation: 85,
    gamma: 0.95,
    shadowsTint: { r: 25, g: 15, b: -10 },
    highlightsTint: { r: 35, g: 25, b: 5 },
    colorBalance: { cyanRed: 10, magentaGreen: 5, yellowBlue: -20 },
  },
  'Horror Emerald': {
    contrast: 130,
    saturation: 75,
    gamma: 1.2,
    shadowsTint: { r: -40, g: 25, b: -10 },
    midtonesTint: { r: -30, g: 35, b: 0 },
    highlightsTint: { r: -20, g: 40, b: 10 },
    colorBalance: { cyanRed: -25, magentaGreen: -30, yellowBlue: 15 },
  },
  'Noir Monochrome': {
    contrast: 145,
    saturation: 0,
    gamma: 1.05,
    shadowsTint: { r: 0, g: 0, b: 0 },
    midtonesTint: { r: 0, g: 0, b: 0 },
    highlightsTint: { r: 0, g: 0, b: 0 },
  },
};

export function LutStudioTool(props: ToolProps) {
  let canvasRef: HTMLCanvasElement | undefined;

  const [previewImage, setPreviewImage] = createSignal<HTMLImageElement | null>(null);
  const [viewMode, setViewMode] = createSignal<'graded' | 'split' | 'original' | 'hald'>('graded');
  const [lutResolution, setLutResolution] = createSignal<number>(33);
  const [externalLut, setExternalLut] = createSignal<{ name: string; lut: Lut3D } | null>(null);
  const [lutIntensity, setLutIntensity] = createSignal<number>(100);

  // Settings
  const [settings, setSettings] = createSignal<ColorGradeSettings>({ ...DEFAULT_GRADE_SETTINGS });

  const loadRandomSample = async () => {
    const tex = await loadRandomTexture();
    setPreviewImage(tex.image);
  };

  onMount(() => {
    const hadIncoming = useIncomingImage('lutstudio', (img, name) => {
      setPreviewImage(img);
      props.onSetStatus?.(`LOADED INTO COLOR GRADING: ${name}`);
    });
    if (!hadIncoming) {
      void loadRandomSample();
    }
  });

  const applyAllGrading = (r: number, g: number, b: number, st: ColorGradeSettings): [number, number, number] => {
    const ext = externalLut();
    const inten = Math.max(0, Math.min(1, lutIntensity() / 100));
    let cr = r;
    let cg = g;
    let cb = b;
    if (ext && inten > 0) {
      const [lr, lg, lb] = sampleLut3D(ext.lut, r, g, b);
      cr = Math.round(r * (1 - inten) + lr * inten);
      cg = Math.round(g * (1 - inten) + lg * inten);
      cb = Math.round(b * (1 - inten) + lb * inten);
    }
    return gradePixel(cr, cg, cb, st);
  };

  const renderStudio = () => {
    if (!canvasRef) return;
    const img = previewImage();
    const st = settings();
    const vm = viewMode();

    if (vm === 'hald') {
      props.onSetStatus?.('RENDERING HALD 8 TABLE...');
      drawHaldCanvas(canvasRef, 8, (r, g, b) => applyAllGrading(r, g, b, st));
      props.onSetResolution?.('512x512');
      props.onRegisterCanvas?.(canvasRef);
      props.onSetStatus?.('READY');
      return;
    }

    if (!img) return;
    const w = img.width;
    const h = img.height;
    canvasRef.width = w;
    canvasRef.height = h;

    const ctx = canvasRef.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0, w, h);

    if (vm === 'original') {
      props.onSetResolution?.(`${w}x${h}`);
      props.onRegisterCanvas?.(canvasRef);
      props.onSetStatus?.('READY');
      return;
    }

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;
    const splitX = vm === 'split' ? Math.floor(w / 2) : 0;

    for (let y = 0; y < h; y++) {
      for (let x = splitX; x < w; x++) {
        const idx = (y * w + x) * 4;
        const [gr, gg, gb] = applyAllGrading(data[idx], data[idx + 1], data[idx + 2], st);
        data[idx] = gr;
        data[idx + 1] = gg;
        data[idx + 2] = gb;
      }
    }

    ctx.putImageData(imgData, 0, 0);

    if (vm === 'split') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, h);
      ctx.stroke();
    }

    props.onSetResolution?.(`${w}x${h}`);
    props.onRegisterCanvas?.(canvasRef);
    props.onSetStatus?.('READY');
  };

  createEffect(() => {
    previewImage();
    viewMode();
    settings();
    externalLut();
    lutIntensity();
    renderStudio();
  });

  const applyPreset = (name: string) => {
    const p = PRESETS[name];
    if (!p) return;
    setSettings((prev) => ({
      ...DEFAULT_GRADE_SETTINGS,
      ...p,
      shadowsTint: { ...DEFAULT_GRADE_SETTINGS.shadowsTint, ...(p.shadowsTint || {}) },
      midtonesTint: { ...DEFAULT_GRADE_SETTINGS.midtonesTint, ...(p.midtonesTint || {}) },
      highlightsTint: { ...DEFAULT_GRADE_SETTINGS.highlightsTint, ...(p.highlightsTint || {}) },
      colorBalance: { ...DEFAULT_GRADE_SETTINGS.colorBalance, ...(p.colorBalance || {}) },
    }));
  };

  const resetGrade = () => {
    setSettings({ ...DEFAULT_GRADE_SETTINGS });
  };

  const exportCube = () => {
    const lut = buildLutFromSettings(settings(), lutResolution());
    const cubeText = exportToCube(lut, 'LutStudio_ColorGrade');
    const blob = new Blob([cubeText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `grade_${lutResolution()}x${lutResolution()}.cube`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportHald = () => {
    const c = document.createElement('canvas');
    drawHaldCanvas(c, 8, (r, g, b) => gradePixel(r, g, b, settings()));
    const dataUrl = c.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'lut_studio_hald8.png';
    a.click();
  };

  const exportCanvasImage = () => {
    if (!canvasRef) return;
    const dataUrl = canvasRef.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'lut_studio_preview.png';
    a.click();
  };

  const handleFileUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => setPreviewImage(img);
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
              variant={viewMode() === 'graded' ? 'accent' : 'default'}
              onClick={() => setViewMode('graded')}
            >
              GRADED
            </Button>
            <Button
              size="xs"
              variant={viewMode() === 'split' ? 'accent' : 'default'}
              onClick={() => setViewMode('split')}
            >
              SPLIT PREVIEW
            </Button>
            <Button
              size="xs"
              variant={viewMode() === 'original' ? 'accent' : 'default'}
              onClick={() => setViewMode('original')}
            >
              ORIGINAL
            </Button>
            <Button
              size="xs"
              variant={viewMode() === 'hald' ? 'accent' : 'default'}
              onClick={() => setViewMode('hald')}
            >
              HALD 8 GRID
            </Button>

            <div class="h-4 w-px bg-[#1c1d1f]" />

            <Button size="xs" variant="primary" onClick={exportCube}>
              EXPORT .CUBE (LUT)
            </Button>
            <Button size="xs" variant="default" onClick={exportHald}>
              EXPORT HALD PNG
            </Button>
            <Button size="xs" variant="outline" onClick={exportCanvasImage}>
              EXPORT PREVIEW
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

      {/* Controls Panel */}
      <div class="w-96 shrink-0 min-h-0 bg-[#26282b] border-l border-[#1c1d1f] flex flex-col overflow-y-auto dcc-scroll p-3 gap-3">
        <WorkstationPanel title="PRESETS & INPUT" badge="STUDIO">
          <div class="flex flex-col gap-2">
            <div class="grid grid-cols-2 gap-1">
              {Object.keys(PRESETS).map((p) => (
                <Button size="xs" variant="outline" onClick={() => applyPreset(p)}>
                  {p}
                </Button>
              ))}
            </div>
            <div class="flex gap-2">
              <label class="flex-1 flex items-center justify-center h-7 px-2 text-[11px] bg-[#383b40] hover:bg-[#444850] text-[#f0f3f6] border border-[#1c1d1f] rounded-[3px] cursor-pointer">
                <span>LOAD CUSTOM IMAGE</span>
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
              <Button size="xs" variant="danger" onClick={resetGrade}>
                RESET
              </Button>
            </div>
            <Button size="xs" variant="outline" onClick={() => void loadRandomSample()}>
              LOAD RANDOM TEXTURE
            </Button>
            <Select
              label="Color Table Size (LUT)"
              value={lutResolution()}
              options={[
                { label: '17 x 17 x 17 (Game Engine / Fast)', value: 17 },
                { label: '33 x 33 x 33 (Standard DCC / DaVinci)', value: 33 },
                { label: '64 x 64 x 64 (High Precision Film)', value: 64 },
              ]}
              onChange={(val) => setLutResolution(parseInt(val, 10))}
            />
          </div>
        </WorkstationPanel>

        <WorkstationPanel
          title="EXTERNAL .CUBE LUT"
          badge={externalLut() ? `${externalLut()!.lut.size}³` : 'NONE'}
        >
          <div class="flex gap-1.5 items-center">
            <label class="flex-1 flex items-center justify-center h-7 px-2 text-[11px] bg-[#383b40] hover:bg-[#444850] text-[#f0f3f6] border border-[#1c1d1f] rounded-[3px] cursor-pointer">
              <span>IMPORT .CUBE LUT...</span>
              <input
                type="file"
                accept=".cube,text/plain"
                class="sr-only"
                onChange={(e) => {
                  const f = e.currentTarget.files?.[0];
                  if (f) {
                    const reader = new FileReader();
                    reader.onload = (ev) => {
                      try {
                        const lut = parseCubeLut((ev.target?.result as string) || '');
                        setExternalLut({ name: f.name, lut });
                        props.onSetStatus?.(`LOADED LUT: ${f.name} (${lut.size}³)`);
                      } catch (err: any) {
                        props.onSetStatus?.(err?.message || 'INVALID .CUBE FILE');
                      }
                    };
                    reader.readAsText(f);
                  }
                  e.currentTarget.value = '';
                }}
              />
            </label>
            <Show when={externalLut()}>
              <Button size="xs" variant="outline" onClick={() => setExternalLut(null)}>
                CLEAR
              </Button>
            </Show>
          </div>
          <Show when={externalLut()}>
            <div class="px-2 py-1 bg-[#141414] border border-[#2c2c2c] rounded-[2px] font-mono text-[10px] text-[#94a3b8] truncate">
              {externalLut()!.name}
            </div>
            <Slider
              label="LUT Intensity"
              value={lutIntensity()}
              min={0}
              max={100}
              unit="%"
              onChange={(val) => setLutIntensity(val)}
            />
          </Show>
        </WorkstationPanel>

        <WorkstationPanel title="TONE & EXPOSURE" badge="GLOBAL">
          <Slider
            label="Exposure Offset"
            value={settings().exposure}
            min={-2}
            max={2}
            step={0.05}
            unit=" EV"
            onChange={(val) => setSettings((s) => ({ ...s, exposure: val }))}
          />
          <Slider
            label="Brightness"
            value={settings().brightness}
            min={-100}
            max={100}
            onChange={(val) => setSettings((s) => ({ ...s, brightness: val }))}
          />
          <Slider
            label="Contrast Ratio"
            value={settings().contrast}
            min={0}
            max={200}
            unit="%"
            onChange={(val) => setSettings((s) => ({ ...s, contrast: val }))}
          />
          <Slider
            label="Color Saturation"
            value={settings().saturation}
            min={0}
            max={200}
            unit="%"
            onChange={(val) => setSettings((s) => ({ ...s, saturation: val }))}
          />
          <Slider
            label="Gamma Curve"
            value={settings().gamma}
            min={0.2}
            max={2.5}
            step={0.05}
            onChange={(val) => setSettings((s) => ({ ...s, gamma: val }))}
          />
          <Slider
            label="Hue Rotation"
            value={settings().hue}
            min={-180}
            max={180}
            unit="°"
            onChange={(val) => setSettings((s) => ({ ...s, hue: val }))}
          />
        </WorkstationPanel>

        <WorkstationPanel title="3-WAY SPLIT TONING" badge="TINT">
          <span class="font-mono text-[10px] text-[#8b949e] font-bold uppercase">Shadows Tint</span>
          <div class="grid grid-cols-3 gap-1">
            <Slider
              label="R"
              value={settings().shadowsTint.r}
              min={-100}
              max={100}
              onChange={(v) => setSettings((s) => ({ ...s, shadowsTint: { ...s.shadowsTint, r: v } }))}
            />
            <Slider
              label="G"
              value={settings().shadowsTint.g}
              min={-100}
              max={100}
              onChange={(v) => setSettings((s) => ({ ...s, shadowsTint: { ...s.shadowsTint, g: v } }))}
            />
            <Slider
              label="B"
              value={settings().shadowsTint.b}
              min={-100}
              max={100}
              onChange={(v) => setSettings((s) => ({ ...s, shadowsTint: { ...s.shadowsTint, b: v } }))}
            />
          </div>

          <span class="font-mono text-[10px] text-[#8b949e] font-bold uppercase mt-2">Highlights Tint</span>
          <div class="grid grid-cols-3 gap-1">
            <Slider
              label="R"
              value={settings().highlightsTint.r}
              min={-100}
              max={100}
              onChange={(v) => setSettings((s) => ({ ...s, highlightsTint: { ...s.highlightsTint, r: v } }))}
            />
            <Slider
              label="G"
              value={settings().highlightsTint.g}
              min={-100}
              max={100}
              onChange={(v) => setSettings((s) => ({ ...s, highlightsTint: { ...s.highlightsTint, g: v } }))}
            />
            <Slider
              label="B"
              value={settings().highlightsTint.b}
              min={-100}
              max={100}
              onChange={(v) => setSettings((s) => ({ ...s, highlightsTint: { ...s.highlightsTint, b: v } }))}
            />
          </div>
        </WorkstationPanel>

        <WorkstationPanel title="COLOR BALANCE" badge="RGB">
          <Slider
            label="Cyan / Red"
            value={settings().colorBalance.cyanRed}
            min={-100}
            max={100}
            onChange={(v) => setSettings((s) => ({ ...s, colorBalance: { ...s.colorBalance, cyanRed: v } }))}
          />
          <Slider
            label="Magenta / Green"
            value={settings().colorBalance.magentaGreen}
            min={-100}
            max={100}
            onChange={(v) => setSettings((s) => ({ ...s, colorBalance: { ...s.colorBalance, magentaGreen: v } }))}
          />
          <Slider
            label="Yellow / Blue"
            value={settings().colorBalance.yellowBlue}
            min={-100}
            max={100}
            onChange={(v) => setSettings((s) => ({ ...s, colorBalance: { ...s.colorBalance, yellowBlue: v } }))}
          />
        </WorkstationPanel>
      </div>
    </div>
  );
}
