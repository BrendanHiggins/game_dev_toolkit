import { createSignal, createEffect, onMount, onCleanup, Show } from 'solid-js';
import {
  SliceGridConfig,
  computeFrameRects,
  createSampleSpriteSheet,
  extractFrameCanvas,
  repackHorizontalStrip,
} from '../lib/spriteSlicer';
import { useIncomingImage } from '../lib/assetHandoff';
import { imageToCanvas } from '../lib/bundledTextures';
import { Button } from '../components/ui/Button';
import { Slider } from '../components/ui/Slider';
import { Checkbox } from '../components/ui/Checkbox';
import { WorkstationPanel } from '../components/workstation/WorkstationPanel';
import { ZoomableViewport } from '../components/workstation/ZoomableViewport';

export interface ToolProps {
  onRegisterCanvas?: (canvas: HTMLCanvasElement | null) => void;
  onSetStatus?: (status: string) => void;
  onSetResolution?: (res: string) => void;
}

export function SpriteSlicerTool(props: ToolProps) {
  let canvasRef: HTMLCanvasElement | undefined;
  let fileInputRef: HTMLInputElement | undefined;

  const [sheetCanvas, setSheetCanvas] = createSignal<HTMLCanvasElement | null>(null);
  const [sheetName, setSheetName] = createSignal<string>('sample_orb_4x2.png');
  const [viewMode, setViewMode] = createSignal<'anim' | 'grid'>('anim');
  const [cols, setCols] = createSignal<number>(4);
  const [rows, setRows] = createSignal<number>(2);
  const [frameCount, setFrameCount] = createSignal<number>(8);
  const [margin, setMargin] = createSignal<number>(0);
  const [padding, setPadding] = createSignal<number>(0);
  const [fps, setFps] = createSignal<number>(10);
  const [isPlaying, setIsPlaying] = createSignal<boolean>(true);
  const [pingPong, setPingPong] = createSignal<boolean>(false);
  const [activeFrame, setActiveFrame] = createSignal<number>(0);

  let pingDir = 1;

  const config = (): SliceGridConfig => ({
    cols: cols(),
    rows: rows(),
    margin: margin(),
    padding: padding(),
    frameCount: frameCount(),
  });

  const frameRects = () => {
    const s = sheetCanvas();
    if (!s) return [];
    return computeFrameRects(s.width, s.height, config());
  };

  const loadSample = () => {
    setSheetCanvas(createSampleSpriteSheet());
    setSheetName('sample_orb_4x2.png');
    setCols(4);
    setRows(2);
    setFrameCount(8);
    setMargin(0);
    setPadding(0);
    setActiveFrame(0);
  };

  onMount(() => {
    const hadIncoming = useIncomingImage('spriteslicer', (img, name) => {
      setSheetCanvas(imageToCanvas(img));
      setSheetName(name);
      setActiveFrame(0);
      props.onSetStatus?.(`LOADED SHEET: ${name}`);
    });
    if (!hadIncoming) {
      loadSample();
    }
  });

  createEffect(() => {
    const playing = isPlaying();
    const rate = Math.max(1, fps());
    const rects = frameRects();
    if (!playing || rects.length <= 1) return;

    const timer = window.setInterval(() => {
      setActiveFrame((cur) => {
        if (!pingPong()) {
          return (cur + 1) % rects.length;
        }
        let next = cur + pingDir;
        if (next >= rects.length) {
          pingDir = -1;
          next = Math.max(0, rects.length - 2);
        } else if (next < 0) {
          pingDir = 1;
          next = Math.min(rects.length - 1, 1);
        }
        return next;
      });
    }, Math.round(1000 / rate));

    onCleanup(() => window.clearInterval(timer));
  });

  const renderCanvas = () => {
    const sheet = sheetCanvas();
    const canvas = canvasRef;
    if (!sheet || !canvas) return;

    const rects = frameRects();
    const idx = Math.max(0, Math.min(activeFrame(), Math.max(0, rects.length - 1)));
    const ctx = canvas.getContext('2d')!;

    if (viewMode() === 'anim' && rects[idx]) {
      const r = rects[idx];
      canvas.width = r.w;
      canvas.height = r.h;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, r.w, r.h);
      ctx.drawImage(sheet, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
      props.onSetResolution?.(`${r.w}x${r.h} (F${idx + 1}/${rects.length})`);
    } else {
      canvas.width = sheet.width;
      canvas.height = sheet.height;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, sheet.width, sheet.height);
      ctx.drawImage(sheet, 0, 0);

      for (let i = 0; i < rects.length; i++) {
        const r = rects[i];
        const isCur = i === idx;
        ctx.strokeStyle = isCur ? '#38bdf8' : 'rgba(255,255,255,0.45)';
        ctx.lineWidth = isCur ? 2 : 1;
        ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      }
      props.onSetResolution?.(`${sheet.width}x${sheet.height}`);
    }

    props.onRegisterCanvas?.(canvas);
    props.onSetStatus?.(`FRAME ${idx + 1} / ${rects.length}`);
  };

  createEffect(() => {
    sheetCanvas();
    viewMode();
    cols();
    rows();
    frameCount();
    margin();
    padding();
    activeFrame();
    renderCanvas();
  });

  const handleImport = async () => {
    if (window.api?.openImage) {
      const res = await window.api.openImage();
      if (!res.canceled && res.dataUrl) {
        const img = new Image();
        img.onload = () => {
          setSheetCanvas(imageToCanvas(img));
          setSheetName(res.fileName ?? 'sheet.png');
          setActiveFrame(0);
        };
        img.src = res.dataUrl;
      }
      return;
    }
    fileInputRef?.click();
  };

  const exportCurrentFrame = async () => {
    const sheet = sheetCanvas();
    const rects = frameRects();
    const r = rects[Math.min(activeFrame(), rects.length - 1)];
    if (!sheet || !r) return;
    const frameCanvas = extractFrameCanvas(sheet, r);
    const dataUrl = frameCanvas.toDataURL('image/png');
    const name = `frame_${String(r.index + 1).padStart(3, '0')}.png`;
    if (window.api?.saveImage) {
      await window.api.saveImage(dataUrl, name);
      return;
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = name;
    a.click();
  };

  const exportAllFrames = () => {
    const sheet = sheetCanvas();
    const rects = frameRects();
    if (!sheet || rects.length === 0) return;
    rects.forEach((r, idx) => {
      window.setTimeout(() => {
        const fc = extractFrameCanvas(sheet, r);
        const a = document.createElement('a');
        a.href = fc.toDataURL('image/png');
        a.download = `frame_${String(r.index + 1).padStart(3, '0')}.png`;
        a.click();
      }, idx * 120);
    });
    props.onSetStatus?.(`EXPORTING ${rects.length} SLICED FRAMES...`);
  };

  const exportStrip = async () => {
    const sheet = sheetCanvas();
    if (!sheet) return;
    const strip = repackHorizontalStrip(sheet, config());
    const dataUrl = strip.toDataURL('image/png');
    if (window.api?.saveImage) {
      await window.api.saveImage(dataUrl, 'sprite_strip.png');
      return;
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'sprite_strip.png';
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
          if (f) {
            const r = new FileReader();
            r.onload = (ev) => {
              const img = new Image();
              img.onload = () => {
                setSheetCanvas(imageToCanvas(img));
                setSheetName(f.name);
                setActiveFrame(0);
              };
              img.src = ev.target?.result as string;
            };
            r.readAsDataURL(f);
          }
          e.currentTarget.value = '';
        }}
      />

      <ZoomableViewport
        checkerboard
        overlay={
          <div class="flex items-center gap-1.5 bg-[#26282b]/90 backdrop-blur-xs border border-[#1c1d1f] p-1.5 rounded-[4px] shadow-lg">
            <Button
              size="xs"
              variant={viewMode() === 'anim' ? 'accent' : 'default'}
              onClick={() => setViewMode('anim')}
            >
              ANIMATION
            </Button>
            <Button
              size="xs"
              variant={viewMode() === 'grid' ? 'accent' : 'default'}
              onClick={() => setViewMode('grid')}
            >
              SHEET GRID
            </Button>

            <div class="h-4 w-px bg-[#1c1d1f] mx-0.5" />

            <Button size="xs" variant="default" onClick={() => setIsPlaying(!isPlaying())}>
              {isPlaying() ? 'PAUSE' : 'PLAY'}
            </Button>
            <Button
              size="xs"
              variant="default"
              onClick={() => {
                setIsPlaying(false);
                const len = Math.max(1, frameRects().length);
                setActiveFrame((c) => (c + 1) % len);
              }}
            >
              STEP +1
            </Button>

            <div class="h-4 w-px bg-[#1c1d1f] mx-0.5" />

            <Button size="xs" variant="primary" onClick={() => void exportCurrentFrame()}>
              EXPORT FRAME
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

      {/* Right Controls Sidebar */}
      <div class="w-96 shrink-0 min-h-0 bg-[#26282b] border-l border-[#1c1d1f] flex flex-col overflow-y-auto dcc-scroll p-3 gap-3">
        <WorkstationPanel
          title="SPRITE SHEET SOURCE"
          badge={sheetCanvas() ? `${sheetCanvas()!.width}×${sheetCanvas()!.height}` : 'EMPTY'}
        >
          <div class="px-2 py-1.5 bg-[#141414] border border-[#2c2c2c] rounded-[2px] font-mono text-[10px] text-[#94a3b8] truncate">
            {sheetName()}
          </div>
          <div class="grid grid-cols-2 gap-1.5">
            <Button size="xs" variant="default" onClick={() => void handleImport()}>
              IMPORT SHEET...
            </Button>
            <Button size="xs" variant="outline" onClick={loadSample}>
              SAMPLE SHEET
            </Button>
          </div>
        </WorkstationPanel>

        <WorkstationPanel title="GRID SLICING" badge={`${frameRects().length} FRAMES`}>
          <Slider
            label="Columns"
            value={cols()}
            min={1}
            max={32}
            onChange={(val) => {
              setCols(val);
              setFrameCount(val * rows());
            }}
          />
          <Slider
            label="Rows"
            value={rows()}
            min={1}
            max={32}
            onChange={(val) => {
              setRows(val);
              setFrameCount(cols() * val);
            }}
          />
          <Slider
            label="Frame Count Limit"
            value={frameCount()}
            min={1}
            max={Math.max(1, cols() * rows())}
            onChange={(val) => setFrameCount(val)}
          />
          <Slider
            label="Outer Margin"
            value={margin()}
            min={0}
            max={64}
            unit="px"
            onChange={(val) => setMargin(val)}
          />
          <Slider
            label="Cell Padding"
            value={padding()}
            min={0}
            max={64}
            unit="px"
            onChange={(val) => setPadding(val)}
          />
          <Show when={frameRects()[0]}>
            <div class="px-2 py-1.5 bg-[#141414] border border-[#2c2c2c] rounded-[2px] font-mono text-[10px] text-[#94a3b8]">
              CELL SIZE: <span class="text-white">{frameRects()[0].w}×{frameRects()[0].h} px</span>
            </div>
          </Show>
        </WorkstationPanel>

        <WorkstationPanel title="FLIPBOOK PLAYBACK" badge={`${fps()} FPS`}>
          <Slider
            label="Framerate"
            value={fps()}
            min={1}
            max={60}
            unit=" FPS"
            onChange={(val) => setFps(val)}
          />
          <Checkbox
            label="Ping-Pong Playback"
            checked={pingPong()}
            onChange={(c) => setPingPong(c)}
          />
        </WorkstationPanel>

        <WorkstationPanel title="BATCH EXPORT" badge="SLICE">
          <div class="flex flex-col gap-1.5">
            <Button size="sm" variant="primary" onClick={exportAllFrames}>
              SLICE & EXPORT ALL ({frameRects().length} PNGS)
            </Button>
            <Button size="xs" variant="default" onClick={() => void exportStrip()}>
              EXPORT HORIZONTAL STRIP PNG
            </Button>
          </div>
        </WorkstationPanel>
      </div>
    </div>
  );
}
