import { Component, createSignal, createEffect, createMemo } from "solid-js";
import { UiImageCanvas } from "~/components/ui/UiImageCanvas";
import { makeSeamless } from "~/lib/seamless";  // algorithm helper


/**
 * TileTexture — Pure SolidJS implementation of the original tiling tool.
 *
 * All of the old DOM‑manipulating script logic has been rewritten using
 * reactive signals and effects.  This makes the component easier to reason
 * about, test and gradually convert UI controls to shared Lit elements.
 *
 * The structure below follows the standard page template: flex container,
 * <ui-tool-header>, a canvas component, and control panels implemented with
 * reusable `<ui-*` elements.  This serves as an example for migrating
 * legacy tools; refer to specs/001-tool-template-page for guidelines.
 */

const TileTexture: Component = () => {
  // -----------------------------------------------------------------------
  // Reactive state
  // -----------------------------------------------------------------------
  const [sourceImg, setSourceImg] = createSignal<HTMLImageElement | null>(null);
  const [blend, setBlend] = createSignal<number>(20);
  const [zoom, setZoom] = createSignal<number>(100);
  const [brightness, setBrightness] = createSignal<number>(0);
  const [contrast, setContrast] = createSignal<number>(100);
  const [mirrorMode, setMirrorMode] = createSignal<boolean>(false);
  const [exportSize, setExportSize] = createSignal<number>(512);
  const [status, setStatus] = createSignal<string>("IDLE_NO_MAP");

  const statusMessage = createMemo(() => {
    const s = status();
    switch (s) {
      case "NO_IMAGE_LOADED":
        return "No image loaded";
      case "TOO_SMALL":
        return "Canvas too small to guarantee seamless result";
      case "BUFFER_SYNCED":
        return "";
      default:
        return s;
    }
  });
  const [dataUrl, setDataUrl] = createSignal<string>("");

  // image canvas wiring (same pattern used by other tools)
  const [actualCanvas, setActualCanvas] = createSignal<HTMLCanvasElement | null>(null);
  let canvasRef: UiImageCanvas | undefined;
  const setCanvasRef = (el?: UiImageCanvas) => {
    canvasRef = el;
    if (!el) {
      setActualCanvas(null);
      return;
    }
    requestAnimationFrame(() => setActualCanvas(canvasRef?.canvas ?? null));
  };

  let _exportLock = false;

  // -----------------------------------------------------------------------
  // Helpers
  // -----------------------------------------------------------------------
  const process = () => {
    const img = sourceImg();
    if (!img) {
      setStatus("NO_IMAGE_LOADED");
      setDataUrl("");
      return;
    }
    setStatus("BUFFER_SYNCED");

    const size = exportSize();
    const canvas = actualCanvas();
    if (!canvas) return;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.filter = `brightness(${100 + brightness()}%) contrast(${contrast()}%)`;

    // New seamless algorithm replaces the old quadrant/blend logic.
    // Draw the raw image immediately so the browser can show something, then
    // yield before performing the potentially expensive blending pass.
    ctx.drawImage(img, 0, 0, size, size);

    // warn if canvas too small for meaningful seamlessness
    if (size <= 1) {
      console.warn("Canvas too small for seamless blending");
      setStatus("TOO_SMALL");
    }

    requestAnimationFrame(() => {
      makeSeamless(canvas, { overlap: blend(), mirror: mirrorMode() });
      const url = canvas.toDataURL("image/png");
      setDataUrl(url);
    });
  };

  const handleUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        setSourceImg(img);
      };
      img.src = ev.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const downloadHandler = () => {
    if (_exportLock) return;
    _exportLock = true;
    const canvas = actualCanvas();
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `tex_${Date.now()}.png`;
    link.href = canvas.toDataURL();
    link.click();
    setTimeout(() => {
      _exportLock = false;
    }, 600);
  };

  const copyToClipboard = async () => {
    const canvas = actualCanvas();
    if (!canvas || !navigator.clipboard) return;
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      try {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        alert("Copied to clipboard!");
      } catch (e) {
        console.error(e);
      }
    });
  };

  // preview style object for the simulation grid. using createMemo ensures
  // it is recomputed only when the underlying signals change, but always
  // returns a fresh object for the style binding.
  // previewStyle will now return a CSS text string instead of an object;
  // this guarantees an inline `style="..."` attribute that you can inspect
  // directly in the DOM tree panel.  The logic is identical to before.
  const previewStyle = createMemo(() => {
    const url = dataUrl();
    const z = zoom();
    const size = exportSize();

    if (!url) return "";

    const pixelSize = (size * z) / 100;
    // build a minimal CSS text string; note the trailing semicolons are
    // intentional so the inspector shows each declaration separately.
    return (
      `background-image: url('${url}'); ` +
      `background-size: ${pixelSize}px ${pixelSize}px; ` +
      `background-repeat: repeat;`
    );
  });

  // keep the pipeline running whenever inputs change or when the canvas
  // reference becomes available (first mount).
  createEffect(() => {
    sourceImg();
    blend();
    brightness();
    contrast();
    mirrorMode();
    exportSize();
    actualCanvas();
    process();
  });

  // -----------------------------------------------------------------------
  // Render
  // -----------------------------------------------------------------------
  return (
    <div class="flex flex-col border m-4 h-full">
      <ui-tool-header label="TILE TEXTURE" />

      {/* MAIN VIEWPORT (Simulation Area) */}
      <section id="viewport" class="border-black w-full">
        <ui-image-canvas ref={setCanvasRef} />
      </section>

      {/* toolbar row: import, export size, actions and log */}
      <section class="flex flex-col w-full border-b">
        <div class="flex justify-between items-center gap-2 p-4 w-full">
          <ui-upload-image
            label="IMPORT"
            accept="image/*"
            on:file-upload={(e: CustomEvent<File>) => handleUpload(e.detail)}
          />
          <div class="flex items-center justify-end gap-2">
        <ui-select
          prop:options={[
            { label: "256 x 256 (TINY)", value: 256 },
            { label: "512 x 512 (GAME_READY)", value: 512 },
            { label: "1024 x 1024 (HD_MAP)", value: 1024 },
          ]}
          prop:value={String(exportSize())}
          on:update={(e: CustomEvent) => setExportSize(e.detail)}
        />
        <ui-button label="COPY" onClick={copyToClipboard} />
        <ui-button label="COMMIT_TO_DISK" onClick={downloadHandler} />
        </div>
      </div>
        {statusMessage() && (
          <div class="p-2 text-xs text-red-600 italic">{statusMessage()}</div>
        )}
      </section>

      {/* CONTROLS SECTION */}
      <section class="grid grid-cols-1 md:grid-cols-2 border-b border-black bg-white">
        {/* Module 01: Seamless Logic */}
        <div class="p-4 border-b md:border-b-0 md:border-r border-black flex flex-col justify-between">
          <div class="space-y-6">
            <span class="text-[11px] font-bold uppercase tracking-widest opacity-40">
              01 // SEAMLESS_LOGIC
            </span>
            <ui-slider
              label="Overlap_Feather"
              min={0}
              max={50}
              value={blend()}
              on:update={(e: CustomEvent) => setBlend(e.detail)}
            />
            <ui-checkbox
              label="XY_Mirror_Symmetry"
              value={mirrorMode()}
              on:update={(e: CustomEvent) => setMirrorMode(e.detail)}
            />
          </div>
        </div>

        {/* Module 02: Simulation Preview */}
        <div class="p-4 flex flex-col justify-between">
          <div class="space-y-4">
            <span class="text-[11px] font-bold uppercase tracking-widest opacity-40">
              02 // SIMULATION
            </span>
            <div
              id="preview-grid"
              class="h-32 w-full border border-black bg-white grayscale contrast-125"
              style={previewStyle()}
            ></div>
            <ui-slider
              label="Simulation_Scale"
              min={40}
              max={300}
              value={zoom()}
              on:update={(e: CustomEvent) => setZoom(e.detail)}
            />
          </div>
        </div>

        {/* Module 03: Signal Adjust */}
        <div class="p-4 border-t md:border-r border-black flex flex-col justify-between">
          <div class="space-y-6">
            <span class="text-[11px] font-bold uppercase tracking-widest opacity-40">
              03 // SIGNAL_ADJUST
            </span>
            <ui-slider
              label="GAIN"
              min={-40}
              max={40}
              value={brightness()}
              on:update={(e: CustomEvent) => setBrightness(e.detail)}
            />
            <ui-slider
              label="CNTR"
              min={60}
              max={140}
              value={contrast()}
              on:update={(e: CustomEvent) => setContrast(e.detail)}
            />
          </div>
        </div>
      </section>

      {/* HOW TO USE SECTION */}
      <footer class="p-8 bg-white">
        <div class="p-4 border border-black">
          <h3 class="text-lg font-black uppercase tracking-tighter border-b border-black pb-2 mb-4">
            Manual: Texture_Tiling
          </h3>
          <ol class="list-decimal text-[12px] font-bold space-y-3 pl-4">
            <li>
              Load a source image (buffer) using the{" "}
              <span class="bg-black text-white px-2 py-0.5">Load Buffer</span> button.
            </li>
            <li>
              Use the <span class="bg-black text-white px-2 py-0.5">Overlap Feather</span> slider to
              blend the edges of the texture. High values create smoother transitions but may blur
              unique details.
            </li>
            <li>
              Toggle <span class="bg-black text-white px-2 py-0.5">XY Mirror Symmetry</span> to flip
              every other tile, which helps hide obvious patterns and seams in organic textures.
            </li>
            <li>
              Monitor the <span class="bg-black text-white px-2 py-0.5">Simulation</span> window to
              see how the texture looks when repeated across a large surface.
            </li>
            <li>
              Adjust <span class="bg-black text-white px-2 py-0.5">Gain</span> (Brightness) and{" "}
              <span class="bg-black text-white px-2 py-0.5">Cntr</span> (Contrast) to normalize the
              map for your engine's lighting.
            </li>
            <li>
              Select your target resolution and click{" "}
              <span class="bg-black text-white px-2 py-0.5">Commit to Disk</span> to export the
              final seamless texture.
            </li>
          </ol>

          <div class="mt-8 pt-6 border-t border-black border-dotted">
            <span class="block text-[11px] font-bold uppercase tracking-widest opacity-40 mb-4">
              Technical Details
            </span>
            <ul class="list-disc text-[12px] font-bold space-y-2 pl-4">
              <li>
                This tool uses an "Offset and Alpha-Blend" algorithm to wrap edges around the center
                of the buffer.
              </li>
              <li>
                Best results are achieved with textures that have low directional frequency (e.g.,
                dirt, grass, noise).
              </li>
              <li>
                The simulation preview uses a contrast-boosted grayscale filter to help identify
                "pattern tiling" that might not be visible in color.
              </li>
              <li>
                Exported PNGs are non-indexed and high-fidelity for immediate import into Unity,
                Unreal, or Godot.
              </li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default TileTexture;
