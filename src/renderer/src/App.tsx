import { createSignal, onMount, onCleanup, Switch, Match, Show } from 'solid-js';
import { ThemeProvider } from './themes/context';
import { WorkstationMenuBar } from './components/workstation/WorkstationMenuBar';
import { WorkstationSidebar, TOOLS_LIST } from './components/workstation/WorkstationSidebar';
import { WorkstationStatusBar } from './components/workstation/WorkstationStatusBar';
import type { WorkspaceMode } from './components/workstation/WorkspaceSwitcher';
import { Modal } from './components/ui/Modal';
import { Button } from './components/ui/Button';
import {
  blobToImage,
  dataUrlToImage,
  sendImageToTool,
} from './lib/assetHandoff';
import { exportCanvasImage, ImageExportFormat } from './lib/imageExport';
import { TexturePaintWorkspace } from './texturePaint/TexturePaintWorkspace';
import appIcon from './assets/conway-life-glider.png';

// Tools: Color Labs
import { LutRipperTool } from './tools/LutRipperTool';
import { LutStudioTool } from './tools/LutStudioTool';
import { PaletteSwapperTool } from './tools/PaletteSwapperTool';

// Tools: Audio Tools
import { AudioLooperTool } from './tools/AudioLooperTool';
import { OggTranscoderTool } from './tools/OggTranscoderTool';
import { BitCrusherTool } from './tools/BitCrusherTool';
import { AudioVariantsTool } from './tools/AudioVariantsTool';
import { AudioCleanupTool } from './tools/AudioCleanupTool';
import { SfxSynthTool } from './tools/SfxSynthTool';

// Tools: Image Tools
import { PixelitTool } from './tools/PixelitTool';
import { NormalMapTool } from './tools/NormalMapTool';
import { AtlasGeneratorTool } from './tools/AtlasGeneratorTool';
import { GradientTool } from './tools/GradientTool';
import { ImageProcessorTool } from './tools/ImageProcessorTool';
import { ImageBlendTool } from './tools/ImageBlendTool';
import { OverlayEngineTool } from './tools/OverlayEngineTool';
import { BulkAlphaTool } from './tools/BulkAlphaTool';
import { GrungeEngineTool } from './tools/GrungeEngineTool';
import { TextureTileTool } from './tools/TextureTileTool';
import { VramCrushTool } from './tools/VramCrushTool';
import { ChannelPackerTool } from './tools/ChannelPackerTool';
import { SpriteSlicerTool } from './tools/SpriteSlicerTool';

// Tools: Procedural & World
import { NoiseTool } from './tools/NoiseTool';
import { SplatterTool } from './tools/SplatterTool';

function MainWorkstation() {
  const [workspaceMode, setWorkspaceMode] = createSignal<WorkspaceMode>('toolbox');
  const [activeToolId, setActiveToolId] = createSignal<string>('lutstudio');
  const [activeCanvas, setActiveCanvas] = createSignal<HTMLCanvasElement | null>(null);
  const [statusText, setStatusText] = createSignal<string>('READY');
  const [resolutionText, setResolutionText] = createSignal<string>('512x512');
  const [showHelp, setShowHelp] = createSignal<boolean>(false);
  const [showAbout, setShowAbout] = createSignal<boolean>(false);
  const [isDraggingImage, setIsDraggingImage] = createSignal<boolean>(false);
  let dragDepth = 0;

  const activeTool = () => TOOLS_LIST.find((t) => t.id === activeToolId()) || TOOLS_LIST[0];

  const isAudioTool = () =>
    ['audiolooper', 'oggtranscoder', 'bitcrusher', 'audiovariants', 'audiocleanup', 'sfxsynth'].includes(
      activeToolId(),
    );

  const handleExportFormat = async (fmt: ImageExportFormat) => {
    const canvas = activeCanvas();
    if (!canvas) return;
    const res = await exportCanvasImage(canvas, `${activeToolId()}_export`, fmt);
    if (res.saved && res.filePath) {
      setStatusText(`EXPORTED: ${res.filePath}`);
      setTimeout(() => setStatusText('READY'), 2000);
    }
  };

  const handleExportCanvas = async () => {
    await handleExportFormat('png');
  };

  const handleSendToTool = async (targetToolId: string) => {
    const canvas = activeCanvas();
    if (!canvas) return;
    try {
      const img = await dataUrlToImage(canvas.toDataURL('image/png'));
      sendImageToTool(targetToolId, img, `${activeTool().name}.png`);
      if (targetToolId === 'texturepaint') {
        setWorkspaceMode('paint');
        setStatusText('SENT ASSET TO TEXTURE PAINT');
      } else {
        setActiveToolId(targetToolId);
        setWorkspaceMode('toolbox');
        setStatusText(`SENT ASSET TO ${targetToolId.toUpperCase()}`);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSendFromPaintToToolbox = async (
    paintCanvas: HTMLCanvasElement,
    targetToolId: string,
  ) => {
    try {
      const img = await dataUrlToImage(paintCanvas.toDataURL('image/png'));
      sendImageToTool(targetToolId, img, 'Texture Paint.png');
      setActiveToolId(targetToolId);
      setWorkspaceMode('toolbox');
      setStatusText(`SENT TEXTURE PAINT → ${targetToolId.toUpperCase()}`);
      setTimeout(() => setStatusText('READY'), 2200);
    } catch (err) {
      console.error(err);
    }
  };

  const handleCopyCanvas = async () => {
    const canvas = activeCanvas();
    if (!canvas) return;

    const dataUrl = canvas.toDataURL('image/png');
    if (window.api?.copyImageToClipboard) {
      const ok = await window.api.copyImageToClipboard(dataUrl);
      if (ok) {
        setStatusText('COPIED TO CLIPBOARD');
        setTimeout(() => setStatusText('READY'), 2000);
      }
    } else {
      canvas.toBlob(async (blob) => {
        if (!blob) return;
        try {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          setStatusText('COPIED TO CLIPBOARD');
          setTimeout(() => setStatusText('READY'), 2000);
        } catch (err) {
          console.error(err);
        }
      });
    }
  };

  // Keyboard shortcut listener (Ctrl+S for export, Ctrl+V for clipboard image paste)
  const onKeyDown = (e: KeyboardEvent) => {
    if (workspaceMode() !== 'toolbox') return;
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault();
      void handleExportCanvas();
    }
  };

  const onPaste = async (e: ClipboardEvent) => {
    if (workspaceMode() !== 'toolbox') return;
    const el = document.activeElement as HTMLElement | null;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
    const items = e.clipboardData?.items;
    if (!items) return;

    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        const blob = items[i].getAsFile();
        if (blob) {
          e.preventDefault();
          try {
            const img = await blobToImage(blob);
            sendImageToTool(activeToolId(), img, 'clipboard_paste.png');
            setStatusText(`PASTED IMAGE INTO ${activeTool().name.toUpperCase()}`);
            setTimeout(() => setStatusText('READY'), 2000);
          } catch (err) {
            console.error(err);
          }
          return;
        }
      }
    }
  };

  onMount(() => {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('paste', onPaste);
    onCleanup(() => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('paste', onPaste);
    });
  });

  return (
    <div class="dcc-app flex flex-col w-screen h-screen overflow-hidden bg-[var(--bg-main)] text-[var(--text-main)]">
      {/* Toolbox Workspace */}
      <div
        class={
          workspaceMode() === 'toolbox'
            ? 'flex flex-1 flex-col min-h-0 min-w-0 overflow-hidden'
            : 'hidden'
        }
      >
        {/* Top Workstation Bar */}
        <WorkstationMenuBar
          workspaceMode={workspaceMode()}
          onSwitchMode={setWorkspaceMode}
          activeToolName={activeTool().name}
          activeToolId={activeToolId()}
          activeToolCategory={activeTool().category}
          activeToolDescription={activeTool().description}
          onSelectTool={(id) => setActiveToolId(id)}
          onExport={handleExportCanvas}
          onExportFormat={handleExportFormat}
          onSendToTool={(id) => void handleSendToTool(id)}
          canSendImage={Boolean(activeCanvas()) && !isAudioTool()}
          onCopyCanvas={handleCopyCanvas}
          onOpenHelp={() => setShowHelp(true)}
          onOpenAbout={() => setShowAbout(true)}
        />

      {/* Main Workspace: Left Sidebar + Center Tool Viewport & Inspector */}
      <div class="flex-1 flex min-h-0 min-w-0 overflow-hidden">
        <WorkstationSidebar
          activeToolId={activeToolId()}
          onSelectTool={(id) => setActiveToolId(id)}
        />

        <main
          class="flex-1 flex min-h-0 min-w-0 overflow-hidden relative"
          onDragEnter={(e) => {
            if (e.dataTransfer?.types?.includes('Files')) {
              dragDepth++;
              setIsDraggingImage(true);
            }
          }}
          onDragOver={(e) => {
            if (e.dataTransfer?.types?.includes('Files')) {
              e.preventDefault();
            }
          }}
          onDragLeave={() => {
            dragDepth = Math.max(0, dragDepth - 1);
            if (dragDepth === 0) setIsDraggingImage(false);
          }}
          onDrop={(e) => {
            dragDepth = 0;
            setIsDraggingImage(false);
            if (e.defaultPrevented) return;
            const files = e.dataTransfer?.files;
            if (!files || files.length === 0) return;
            const imgFile = Array.from(files).find((f) => f.type.startsWith('image/'));
            if (!imgFile) return;
            e.preventDefault();
            void blobToImage(imgFile).then((img) => {
              sendImageToTool(activeToolId(), img, imgFile.name);
              setStatusText(`DROPPED ${imgFile.name.toUpperCase()}`);
            });
          }}
        >
          <Show when={isDraggingImage() && !isAudioTool()}>
            <div class="pointer-events-none absolute inset-3 z-40 rounded-[6px] border-2 border-dashed border-[#0e70c0] bg-[#0e70c0]/15 backdrop-blur-[1px] flex items-center justify-center">
              <div class="px-4 py-2 rounded-[4px] bg-[#141517]/95 border border-[#0e70c0] font-mono text-[12px] font-bold uppercase tracking-wider text-white shadow-xl">
                DROP IMAGE TO LOAD INTO {activeTool().name}
              </div>
            </div>
          </Show>
          <Switch>
            {/* Color Labs */}
            <Match when={activeToolId() === 'lutripper'}>
              <LutRipperTool
                onRegisterCanvas={(c) => setActiveCanvas(c)}
                onSetStatus={(s) => setStatusText(s)}
                onSetResolution={(r) => setResolutionText(r)}
              />
            </Match>
            <Match when={activeToolId() === 'lutstudio'}>
              <LutStudioTool
                onRegisterCanvas={(c) => setActiveCanvas(c)}
                onSetStatus={(s) => setStatusText(s)}
                onSetResolution={(r) => setResolutionText(r)}
              />
            </Match>
            <Match when={activeToolId() === 'paletteswapper'}>
              <PaletteSwapperTool
                onRegisterCanvas={(c) => setActiveCanvas(c)}
                onSetStatus={(s) => setStatusText(s)}
                onSetResolution={(r) => setResolutionText(r)}
              />
            </Match>

            {/* Audio Tools */}
            <Match when={activeToolId() === 'audiolooper'}>
              <AudioLooperTool
                onRegisterCanvas={(c) => setActiveCanvas(c)}
                onSetStatus={(s) => setStatusText(s)}
                onSetResolution={(r) => setResolutionText(r)}
              />
            </Match>
            <Match when={activeToolId() === 'oggtranscoder'}>
              <OggTranscoderTool
                onRegisterCanvas={(c) => setActiveCanvas(c)}
                onSetStatus={(s) => setStatusText(s)}
                onSetResolution={(r) => setResolutionText(r)}
              />
            </Match>
            <Match when={activeToolId() === 'bitcrusher'}>
              <BitCrusherTool
                onRegisterCanvas={(c) => setActiveCanvas(c)}
                onSetStatus={(s) => setStatusText(s)}
                onSetResolution={(r) => setResolutionText(r)}
              />
            </Match>
            <Match when={activeToolId() === 'audiovariants'}>
              <AudioVariantsTool
                onRegisterCanvas={(c) => setActiveCanvas(c)}
                onSetStatus={(s) => setStatusText(s)}
                onSetResolution={(r) => setResolutionText(r)}
              />
            </Match>
            <Match when={activeToolId() === 'audiocleanup'}>
              <AudioCleanupTool
                onRegisterCanvas={(c) => setActiveCanvas(c)}
                onSetStatus={(s) => setStatusText(s)}
                onSetResolution={(r) => setResolutionText(r)}
              />
            </Match>
            <Match when={activeToolId() === 'sfxsynth'}>
              <SfxSynthTool
                onRegisterCanvas={(c) => setActiveCanvas(c)}
                onSetStatus={(s) => setStatusText(s)}
                onSetResolution={(r) => setResolutionText(r)}
              />
            </Match>

            {/* Image Tools */}
            <Match when={activeToolId() === 'pixelit'}>
              <PixelitTool
                onRegisterCanvas={(c) => setActiveCanvas(c)}
                onSetStatus={(s) => setStatusText(s)}
                onSetResolution={(r) => setResolutionText(r)}
              />
            </Match>
            <Match when={activeToolId() === 'normalmap'}>
              <NormalMapTool
                onRegisterCanvas={(c) => setActiveCanvas(c)}
                onSetStatus={(s) => setStatusText(s)}
                onSetResolution={(r) => setResolutionText(r)}
              />
            </Match>
            <Match when={activeToolId() === 'atlasgenerator'}>
              <AtlasGeneratorTool
                onRegisterCanvas={(c) => setActiveCanvas(c)}
                onSetStatus={(s) => setStatusText(s)}
                onSetResolution={(r) => setResolutionText(r)}
              />
            </Match>
            <Match when={activeToolId() === 'gradientgenerator'}>
              <GradientTool
                onRegisterCanvas={(c) => setActiveCanvas(c)}
                onSetStatus={(s) => setStatusText(s)}
                onSetResolution={(r) => setResolutionText(r)}
              />
            </Match>
            <Match when={activeToolId() === 'imageprocessor'}>
              <ImageProcessorTool
                onRegisterCanvas={(c) => setActiveCanvas(c)}
                onSetStatus={(s) => setStatusText(s)}
                onSetResolution={(r) => setResolutionText(r)}
              />
            </Match>
            <Match when={activeToolId() === 'imageblend'}>
              <ImageBlendTool
                onRegisterCanvas={(c) => setActiveCanvas(c)}
                onSetStatus={(s) => setStatusText(s)}
                onSetResolution={(r) => setResolutionText(r)}
              />
            </Match>
            <Match when={activeToolId() === 'overlayengine'}>
              <OverlayEngineTool
                onRegisterCanvas={(c) => setActiveCanvas(c)}
                onSetStatus={(s) => setStatusText(s)}
                onSetResolution={(r) => setResolutionText(r)}
              />
            </Match>
            <Match when={activeToolId() === 'bulkalpha'}>
              <BulkAlphaTool
                onRegisterCanvas={(c) => setActiveCanvas(c)}
                onSetStatus={(s) => setStatusText(s)}
                onSetResolution={(r) => setResolutionText(r)}
              />
            </Match>
            <Match when={activeToolId() === 'grungeengine'}>
              <GrungeEngineTool
                onRegisterCanvas={(c) => setActiveCanvas(c)}
                onSetStatus={(s) => setStatusText(s)}
                onSetResolution={(r) => setResolutionText(r)}
              />
            </Match>
            <Match when={activeToolId() === 'tiletexture'}>
              <TextureTileTool
                onRegisterCanvas={(c) => setActiveCanvas(c)}
                onSetStatus={(s) => setStatusText(s)}
                onSetResolution={(r) => setResolutionText(r)}
              />
            </Match>
            <Match when={activeToolId() === 'vramcrush'}>
              <VramCrushTool
                onRegisterCanvas={(c) => setActiveCanvas(c)}
                onSetStatus={(s) => setStatusText(s)}
                onSetResolution={(r) => setResolutionText(r)}
              />
            </Match>
            <Match when={activeToolId() === 'channelpacker'}>
              <ChannelPackerTool
                onRegisterCanvas={(c) => setActiveCanvas(c)}
                onSetStatus={(s) => setStatusText(s)}
                onSetResolution={(r) => setResolutionText(r)}
              />
            </Match>
            <Match when={activeToolId() === 'spriteslicer'}>
              <SpriteSlicerTool
                onRegisterCanvas={(c) => setActiveCanvas(c)}
                onSetStatus={(s) => setStatusText(s)}
                onSetResolution={(r) => setResolutionText(r)}
              />
            </Match>

            {/* Procedural & World */}
            <Match when={activeToolId() === 'noisegenerator'}>
              <NoiseTool
                onRegisterCanvas={(c) => setActiveCanvas(c)}
                onSetStatus={(s) => setStatusText(s)}
                onSetResolution={(r) => setResolutionText(r)}
              />
            </Match>
            <Match when={activeToolId() === 'splattergen'}>
              <SplatterTool
                onRegisterCanvas={(c) => setActiveCanvas(c)}
                onSetStatus={(s) => setStatusText(s)}
                onSetResolution={(r) => setResolutionText(r)}
              />
            </Match>
          </Switch>
        </main>
      </div>

      {/* Bottom Status Bar */}
      <WorkstationStatusBar
        toolName={activeTool().name}
        resolution={resolutionText()}
        statusText={statusText()}
      />
      </div>

      {/* Texture Paint Workspace */}
      <div
        class={
          workspaceMode() === 'paint'
            ? 'flex flex-1 flex-col min-h-0 min-w-0 overflow-hidden'
            : 'hidden'
        }
      >
        <TexturePaintWorkspace
          active={workspaceMode() === 'paint'}
          onSwitchMode={setWorkspaceMode}
          onSendToToolbox={(canvas, targetToolId) =>
            void handleSendFromPaintToToolbox(canvas, targetToolId)
          }
        />
      </div>

      {/* Help Modal */}
      <Modal
        open={showHelp()}
        onClose={() => setShowHelp(false)}
        title="GAME DEV TOOLKIT // WORKSTATION GUIDE"
        footer={<Button variant="primary" onClick={() => setShowHelp(false)}>CLOSE</Button>}
      >
        <div class="flex flex-col gap-3 font-mono text-[12px] leading-relaxed max-h-[70vh] overflow-y-auto dcc-scroll pr-1">
          <p class="text-[#c8d1dc]">
            <strong class="text-white">Game Dev Toolkit v2.0</strong> is a high-performance offline desktop workstation for game asset processing, freehand layered texture painting, procedural texture generation, 3D material inspection, and audio design.
          </p>

          <div class="p-2.5 bg-[#111111] border border-[#2c2c2c] rounded-[3px]">
            <div class="font-bold text-[#0e70c0] mb-1">PROGRAM DETAILS & WORKFLOWS:</div>
            <ul class="list-disc list-inside space-y-1.5 text-[#94a3b8]">
              <li><strong class="text-white">Toolbox ↔ Texture Paint:</strong> Use the top-left switcher to jump between modular Toolbox utilities and the layered Texture Paint editor with custom .ABR brushes without losing state.</li>
              <li><strong class="text-white">Send To ▾ Handoff:</strong> Send textures seamlessly back and forth between Texture Paint and Toolbox tools (Normal Map Gen, Pixel It, Bulk Alpha, LUT Studio, etc.) from the top bar.</li>
              <li><strong class="text-white">Toolbox Navigation:</strong> Navigate between Image, Procedural, Color, and Audio tools in the left sidebar. Click category headers to collapse or expand groups.</li>
              <li><strong class="text-white">Instant Search:</strong> Filter tools quickly by typing keywords (e.g. <em>VRAM</em>, <em>Sobel</em>, <em>Atlas</em>, <em>DSP</em>) into the sidebar search bar.</li>
              <li><strong class="text-white">Active Tool Help (?):</strong> Click the <strong>?</strong> icon next to the active tool badge in the header bar for full capabilities and documentation of the currently loaded tool.</li>
              <li><strong class="text-white">Interactive 3D Viewport:</strong> Normal Map Gen, Grunge Overlays, and Texture Tile support real-time 3D mesh inspection (Cube, Sphere, Plane, Cylinder) with PBR lighting and rotation controls.</li>
              <li><strong class="text-white">Offline & Native:</strong> All algorithms execute client-side on typed arrays and canvas contexts with zero telemetry or network dependencies.</li>
            </ul>
          </div>

          <div class="p-2.5 bg-[#111111] border border-[#2c2c2c] rounded-[3px]">
            <div class="font-bold text-[#0e70c0] mb-1">HOTKEYS & SHORTCUTS:</div>
            <div class="grid grid-cols-2 gap-2 text-[#94a3b8]">
              <div><code class="text-white bg-black/40 px-1 rounded border border-[#2c2c2c]">CTRL+S</code> Export active canvas</div>
              <div><code class="text-white bg-black/40 px-1 rounded border border-[#2c2c2c]">CTRL+C</code> Copy canvas to clipboard</div>
              <div><code class="text-white bg-black/40 px-1 rounded border border-[#2c2c2c]">CTRL+V</code> Paste clipboard image</div>
              <div><code class="text-white bg-black/40 px-1 rounded border border-[#2c2c2c]">DRAG & DROP</code> Load dropped image</div>
              <div><code class="text-white bg-black/40 px-1 rounded border border-[#2c2c2c]">SCROLL / + / -</code> Zoom viewport</div>
              <div><code class="text-white bg-black/40 px-1 rounded border border-[#2c2c2c]">DRAG</code> Pan viewport</div>
              <div><code class="text-white bg-black/40 px-1 rounded border border-[#2c2c2c]">0 / DBL-CLICK</code> Fit viewport</div>
              <div><code class="text-white bg-black/40 px-1 rounded border border-[#2c2c2c]">1</code> Actual size (100%)</div>
            </div>
          </div>
        </div>
      </Modal>

      {/* About Modal */}
      <Modal
        open={showAbout()}
        onClose={() => setShowAbout(false)}
        title="ABOUT GAME DEV TOOLKIT"
        footer={<Button variant="primary" onClick={() => setShowAbout(false)}>CLOSE</Button>}
      >
        <div class="flex flex-col gap-3 font-mono text-[12px] leading-relaxed">
          <div class="flex items-center gap-3 pb-3 border-b border-[#1c1d1f]">
            <img
              src={appIcon}
              alt="Game Dev Toolkit"
              class="w-10 h-10 rounded-[3px] object-contain"
            />
            <div>
              <div class="text-[14px] font-bold text-white">GAME DEV TOOLKIT</div>
              <div class="text-[11px] text-[#8b949e]">Version 2.0.0 (Packable Desktop Workstation)</div>
            </div>
          </div>

          <p class="text-[#c8d1dc]">
            Built with <strong>TypeScript</strong>, <strong>Electron</strong>, <strong>Three.js</strong>, <strong>SolidJS</strong>, and <strong>Bun / Vite</strong>.
          </p>

          <p class="text-[#8b949e]">
            A high-performance procedural game development asset workstation featuring a variety of texture tools, audio utilities, and a mini texture painting interface.
          </p>

          <div class="flex flex-col gap-1 text-[11px] text-[#8b949e] pt-2 border-t border-[#1c1d1f]">
            <p>
              Icon by{' '}
              <a
                href="https://delapouite.com/"
                target="_blank"
                rel="noopener noreferrer"
                class="text-[#38bdf8] hover:underline"
              >
                Delapouite
              </a>{' '}
              under{' '}
              <a
                href="http://creativecommons.org/licenses/by/3.0/"
                target="_blank"
                rel="noopener noreferrer"
                class="text-[#38bdf8] hover:underline"
              >
                CC BY 3.0
              </a>
              .
            </p>
            <p>
              Bundled textures (Tiny Texture Pack 1, 2 &amp; 3) by{' '}
              <a
                href="https://screamingbrainstudios.itch.io/"
                target="_blank"
                rel="noopener noreferrer"
                class="text-[#38bdf8] hover:underline"
              >
                Screaming Brain Studios
              </a>
              .
            </p>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <MainWorkstation />
    </ThemeProvider>
  );
}
