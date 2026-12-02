import { createSignal, createEffect, For, Component } from "solid-js";
import { PixelColor, applyBCS } from "../../../lib/color";
import { UiImageCanvas } from "~/components/ui/UiImageCanvas";

/**
 * Pixelit — a small client-side image pixelation + optional dithering tool.
 *
 * This file was refactored for clarity and maintainability: the original
 * monolithic `render` pipeline has been split into focused helper functions.
 * Each helper is documented thoroughly so a human reader can understand
 * the full algorithmic flow (load -> preprocess -> sample -> quantize -> draw).
 */

type DitherMethod = "none" | "floyd";

const MAX_PREVIEW = 512; // maximum visible preview size (CSS) in pixels

const Pixelit: Component = () => {
  // -----------------------------------------------------------------------
  // Reactive state (Solid signals)
  // -----------------------------------------------------------------------
  // Each signal represents a single piece of UI state or control. Signals
  // are intentionally kept flat and explicit so dependencies are obvious.
  const [actualCanvas, setActualCanvas] = createSignal<HTMLCanvasElement | null>(null);

  // Spatial controls
  const [pixelSize, setPixelSize] = createSignal<number>(4); // size of pixel-block

  // Color controls (brightness / contrast / saturation handled in applyBCS)
  const [brightness, setBrightness] = createSignal<number>(0);
  const [contrast, setContrast] = createSignal<number>(100);
  const [saturation, setSaturation] = createSignal<number>(100);

  // Export / palette / dithering controls
  const [exportSize, setExportSize] = createSignal<string>("256");
  const [paletteSize, setPaletteSize] = createSignal<number>(16); // 0 -> RAW
  const [dithering, setDithering] = createSignal<DitherMethod>("none");
  const [ditherStrength, setDitherStrength] = createSignal<number>(50);

  // Image state
  const [originalImage, setOriginalImage] = createSignal<HTMLImageElement | null>(null);
  const [showOriginal, setShowOriginal] = createSignal<boolean>(false);

  // Reference to the Lit-based `<ui-image-canvas>` element. We store the
  // element so we can read its internal `<canvas>` DOM node when available.
  let canvasRef: UiImageCanvas | undefined;

  // -----------------------------------------------------------------------
  // Utility helpers (small, focused, documented)
  // -----------------------------------------------------------------------

  // Simple animation-frame yield helper — used to keep UI responsive during
  // expensive image processing steps by yielding back to the browser.
  const raf = () => new Promise((r) => requestAnimationFrame(r));

  /**
   * Read a File object and resolve with a fully-loaded HTMLImageElement.
   * This encapsulates FileReader + <img> loading and returns a Promise so
   * callers can await a ready-to-draw image.
   */
  const readImageFromFile = (file: File): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Failed to read file"));
      reader.onload = (ev) => {
        const img = new Image();
        img.onerror = () => reject(new Error("Image failed to load"));
        img.onload = () => resolve(img);
        img.src = (ev.target as FileReader).result as string;
      };
      reader.readAsDataURL(file);
    });

  /**
   * Stable function-ref for the custom element. Solid will call this when the
   * `ui-image-canvas` mounts and when it unmounts (el = undefined). We use
   * requestAnimationFrame to ensure the Lit element has rendered its <canvas>.
   */
  const setCanvasRef = (el?: UiImageCanvas) => {
    canvasRef = el;
    if (!el) {
      setActualCanvas(null);
      return;
    }
    // Defer one frame so the internal <canvas> exists on the element.
    requestAnimationFrame(() => setActualCanvas(canvasRef?.canvas ?? null));
  };

  /**
   * Draws the provided source image into a new offscreen canvas sized to the
   * requested work width/height. Performs a center-crop to preserve aspect.
   * Returns the offscreen canvas and its 2D rendering context.
   */
  const createOffscreenImage = (img: HTMLImageElement, workW: number, workH: number) => {
    const off = document.createElement("canvas");
    off.width = workW;
    off.height = workH;
    const ctx = off.getContext("2d");
    if (!ctx) throw new Error("Unable to create offscreen 2D context");
    ctx.imageSmoothingEnabled = false;

    // Calculate a center-cropped source rectangle that fills the work buffer
    const scale = Math.max(workW / img.width, workH / img.height);
    const sw = Math.round(workW / scale);
    const sh = Math.round(workH / scale);
    const sx = Math.round((img.width - sw) / 2);
    const sy = Math.round((img.height - sh) / 2);

    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, workW, workH);
    return { offscreen: off, ctx } as const;
  };

  /**
   * Spatially samples the image buffer into a tile grid. Each tile is
   * represented by a single `PixelColor` that is sampled from the center of
   * the tile and passed through the brightness/contrast/saturation (BCS)
   * pipeline.
   */
  const sampleTiles = (
    imgData: ImageData,
    cols: number,
    rows: number,
    tileW: number,
    tileH: number,
    br: number,
    co: number,
    sa: number,
  ) => {
    const tiles: PixelColor[][] = new Array(rows);
    const w = imgData.width;
    for (let y = 0; y < rows; y++) {
      tiles[y] = new Array(cols);
      for (let x = 0; x < cols; x++) {
        const sampleX = Math.floor(x * tileW + tileW / 2);
        const sampleY = Math.floor(y * tileH + tileH / 2);
        const idx = (sampleY * w + sampleX) * 4;
        const [r, g, b] = applyBCS(
          imgData.data[idx],
          imgData.data[idx + 1],
          imgData.data[idx + 2],
          br,
          co,
          sa,
        );
        tiles[y][x] = { r, g, b };
      }
    }
    return tiles;
  };

  /**
   * Quantizes a tile-grid to a reduced palette and optionally applies
   * Floyd–Steinberg error diffusion. The algorithm modifies the supplied
   * `tiles` array in-place and returns it for convenience.
   */
  const quantizeTiles = (
    tiles: PixelColor[][],
    palCount: number,
    ditherType: DitherMethod,
    ditherStrengthVal: number,
  ) => {
    // No-op if palette size is zero (RAW)
    if (palCount <= 0) return tiles;

    const rows = tiles.length;
    const cols = tiles[0].length;
    const factor = 255 / (palCount - 1);
    const ditherStr = ditherStrengthVal / 50; // original normalization

    if (ditherType === "floyd") {
      // Floyd–Steinberg error diffusion (standard kernel)
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const c = tiles[y][x];
          const nr = Math.round(Math.round(c.r / factor) * factor);
          const ng = Math.round(Math.round(c.g / factor) * factor);
          const nb = Math.round(Math.round(c.b / factor) * factor);

          const errR = (c.r - nr) * ditherStr;
          const errG = (c.g - ng) * ditherStr;
          const errB = (c.b - nb) * ditherStr;

          tiles[y][x] = { r: nr, g: ng, b: nb };

          // Distribute error to neighboring tiles (bounds-checked)
          if (x + 1 < cols) {
            tiles[y][x + 1].r += (errR * 7) / 16;
            tiles[y][x + 1].g += (errG * 7) / 16;
            tiles[y][x + 1].b += (errB * 7) / 16;
          }
          if (y + 1 < rows) {
            if (x > 0) {
              tiles[y + 1][x - 1].r += (errR * 3) / 16;
              tiles[y + 1][x - 1].g += (errG * 3) / 16;
              tiles[y + 1][x - 1].b += (errB * 3) / 16;
            }
            tiles[y + 1][x].r += (errR * 5) / 16;
            tiles[y + 1][x].g += (errG * 5) / 16;
            tiles[y + 1][x].b += (errB * 5) / 16;
            if (x + 1 < cols) {
              tiles[y + 1][x + 1].r += (errR * 1) / 16;
              tiles[y + 1][x + 1].g += (errG * 1) / 16;
              tiles[y + 1][x + 1].b += (errB * 1) / 16;
            }
          }
        }
      }
    } else {
      // Simple nearest-palette quantization (no error diffusion)
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const c = tiles[y][x];
          tiles[y][x] = {
            r: Math.round(Math.round(c.r / factor) * factor),
            g: Math.round(Math.round(c.g / factor) * factor),
            b: Math.round(Math.round(c.b / factor) * factor),
          };
        }
      }
    }

    return tiles;
  };

  /**
   * Paints the quantized tile grid into the visible canvas element. This
   * function also updates the canvas drawing buffer size and its CSS size so
   * the UI accurately reflects the export resolution.
   */
  const paintTilesToCanvas = (
    canvas: HTMLCanvasElement,
    ctx: CanvasRenderingContext2D,
    tiles: PixelColor[][],
    tileW: number,
    tileH: number,
    workW: number,
    workH: number,
  ) => {
    const scale = Math.min(1, MAX_PREVIEW / Math.max(workW, workH));
    canvas.width = workW;
    canvas.height = workH;
    canvas.style.width = `${Math.round(workW * scale)}px`;
    canvas.style.height = `${Math.round(workH * scale)}px`;

    ctx.imageSmoothingEnabled = false;

    const rows = tiles.length;
    const cols = tiles[0].length;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const c = tiles[y][x];
        // Use integer RGB in the style so colors are exact
        ctx.fillStyle = `rgb(${Math.round(c.r)},${Math.round(c.g)},${Math.round(c.b)})`;
        ctx.fillRect(
          Math.floor(x * tileW),
          Math.floor(y * tileH),
          Math.ceil(tileW),
          Math.ceil(tileH),
        );
      }
    }
  };

  // -----------------------------------------------------------------------
  // High-level render pipeline (orchestrates helpers above)
  // -----------------------------------------------------------------------
  const renderPipeline = async () => {
    const img = originalImage();
    const canvas = actualCanvas();
    if (!img || !canvas) return; // nothing to do

    // yield to ensure DOM/canvas are ready and keep UI responsive
    await raf();

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    // Read control values once (avoid re-reading signals throughout)
    const pSize = pixelSize();
    const palCount = paletteSize();
    const expSize = exportSize();
    const br = brightness();
    const co = contrast() / 100; // normalize contrast to multiplier
    const sa = saturation() / 100;
    const ditherType = dithering();
    const ditherStr = ditherStrength();

    // Decide working buffer size (native or fixed export size)
    let workW = img.width,
      workH = img.height;
    if (expSize !== "native") {
      workW = parseInt(expSize, 10);
      workH = parseInt(expSize, 10);
    }

    // Draw source into offscreen buffer (center-cropped)
    const { offscreen, ctx: octx } = createOffscreenImage(img, workW, workH);

    // If the user wants to inspect the original (pre-pixelation), just
    // blit the offscreen buffer and return early.
    if (showOriginal()) {
      canvas.width = workW;
      canvas.height = workH;
      const scale = Math.min(1, MAX_PREVIEW / Math.max(workW, workH));
      canvas.style.width = `${Math.round(workW * scale)}px`;
      canvas.style.height = `${Math.round(workH * scale)}px`;
      ctx.drawImage(offscreen, 0, 0);
      return;
    }

    // Acquire pixel buffer from the offscreen canvas and yield (long op)
    const imgData = octx.getImageData(0, 0, workW, workH);
    await raf();

    // Spatial mapping: compute tile grid and sample colors
    const cols = Math.max(1, Math.round(workW / pSize));
    const rows = Math.max(1, Math.round(workH / pSize));
    const tileW = workW / cols;
    const tileH = workH / rows;

    let tiles = sampleTiles(imgData, cols, rows, tileW, tileH, br, co, sa);
    await raf();

    // Color pipeline: quantize / dither based on user controls
    tiles = quantizeTiles(tiles, palCount, ditherType, ditherStr);
    await raf();

    // Final render: paint the tile grid into the visible canvas
    paintTilesToCanvas(canvas, ctx, tiles, tileW, tileH, workW, workH);
  };

  // -----------------------------------------------------------------------
  // Event handlers / public actions
  // -----------------------------------------------------------------------

  // Use an async handler that awaits the parsed image and updates state.
  // The reactive `createEffect` below will observe `originalImage` and
  // automatically invoke `renderPipeline` when appropriate.
  const handleUpload = async (file: File) => {
    try {
      const img = await readImageFromFile(file);
      setOriginalImage(img);
      // no direct call to renderPipeline: rely on reactive effect
    } catch (err) {
      // In a real app you'd show a user-facing error; here we fail silently
      // to keep the UI simple while preserving behaviour.
      console.error("Failed to load image:", err);
    }
  };

  // Download the currently rendered canvas as PNG (if available)
  const downloadImage = () => {
    const canvas = actualCanvas();
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = "image.png";
    link.href = canvas.toDataURL();
    link.click();
  };

  // -----------------------------------------------------------------------
  // Reactive wiring — re-run rendering whenever inputs change
  // -----------------------------------------------------------------------
  createEffect(() => {
    // Touch all signals we depend on so Solid registers them as dependencies
    const img = originalImage();
    const canvas = actualCanvas();
    if (!img || !canvas) return;

    pixelSize();
    brightness();
    contrast();
    saturation();
    exportSize();
    paletteSize();
    dithering();
    ditherStrength();
    showOriginal();

    // Orchestrate the rendering pipeline (async, but effect may re-run)
    void renderPipeline();
  });

  // -----------------------------------------------------------------------
  // Render (JSX)
  // -----------------------------------------------------------------------
  return (
    <div class="flex flex-col border m-4 h-full">
      <ui-tool-header label="Pixelit" />

      {/* The Lit-based canvas component. We use a function ref so mount/unmount
          reliably updates the `actualCanvas` signal. */}
      <ui-image-canvas ref={setCanvasRef} />

      <section class="flex items-center gap-2 p-4 w-full border-b">
        <div class="flex items-center gap-2 w-full">
          <ui-upload-image
            label="IMPORT_IMAGE"
            accept="image/png, image/jpeg"
            on:file-upload={(e: CustomEvent) => handleUpload(e.detail)}
          />
        </div>

        <div class="flex items-center gap-2 w-full justify-end">
          <ui-select
            prop:options={[
              { label: "native", value: "native" },
              { label: "128px", value: 128 },
              { label: "256px", value: 256 },
              { label: "512px", value: 512 },
              { label: "1024px", value: 1024 },
            ]}
            prop:value={String(exportSize())}
            on:update={(e: CustomEvent) => setExportSize(e.detail)}
          />

          <ui-button
            label={showOriginal() ? "Show_Pixelized" : "Show_Original"}
            onClick={() => setShowOriginal(!showOriginal())}
            disabled={!originalImage()}
          />

          <ui-button label="EXPORT_IMAGE" onClick={downloadImage} disabled={!originalImage()} />
        </div>
      </section>

      <section class="grid grid-cols-1 md:grid-cols-2 border-b p-4 gap-4">
        <div class="flex flex-col gap-4">
          <span class="tool-header">01 // SPATIAL_PARAMETERS</span>
          <ui-slider
            label="PIXEL_DENSITY"
            value={pixelSize()}
            min={1}
            max={64}
            on:update={(e) => setPixelSize(parseInt(e.detail))}
          />

          <ui-slider
            label="DITHER_STRENGTH"
            value={ditherStrength()}
            on:update={(e) => setDitherStrength(parseInt(e.detail))}
          />

          <ui-select
            label="Dither_Algo"
            prop:options={[
              { label: "NONE", value: "none" },
              { label: "FLOYD_STEIN", value: "floyd" },
            ]}
            prop:value={String(dithering())}
            on:update={(e: CustomEvent) => setDithering(e.detail)}
          />
        </div>

        <div class="flex flex-col gap-4">
          <span class="tool-header">02 // COLOR_PARAMETERS</span>
          <div class="flex flex-col gap-2">
            <For
              each={[
                {
                  label: "BRIGHTNESS",
                  val: brightness,
                  set: setBrightness,
                  min: -100,
                  max: 100,
                },
                {
                  label: "CONTRAST",
                  val: contrast,
                  set: setContrast,
                  min: 0,
                  max: 200,
                },
                {
                  label: "SATURATION",
                  val: saturation,
                  set: setSaturation,
                  min: 0,
                  max: 200,
                },
              ]}
            >
              {(ctrl) => (
                <ui-slider
                  label={ctrl.label}
                  value={ctrl.val()}
                  min={ctrl.min}
                  max={ctrl.max}
                  on:update={(e) => ctrl.set(parseInt(e.detail))}
                />
              )}
            </For>
          </div>

          <ui-select
            label="Color_Depth"
            prop:options={[
              { label: "RAW", value: 0 },
              { label: "16-BIT", value: 16 },
              { label: "8-BIT", value: 8 },
              { label: "4-BIT", value: 4 },
              { label: "2-BIT", value: 2 },
              { label: "1-BIT", value: 1 },
            ]}
            prop:value={String(paletteSize())}
            on:update={(e: CustomEvent) => setPaletteSize(parseInt(e.detail))}
          />
        </div>
      </section>

      <footer class="p-4 bg-white border-black w-full">
        <p class="text-[11px] font-medium leading-relaxed opacity-60">
          Pixelit provides algorithmic downscaling and error-diffusion dithering for assets.
          Optimized for sprite generation and low-fidelity aesthetic mapping. Input processing is
          performed locally on the client buffer.
        </p>
      </footer>
    </div>
  );
};

export default Pixelit;
