import { Component, createEffect, createSignal, For } from "solid-js";
import { UiImageCanvas } from "~/components/ui/UiImageCanvas";

// Constants used by the generator
const MIN_RES = 32;
const MAX_RES = 256;
const MAX_PREVIEW = 512;

const SplatterGen: Component = () => {
  // -----------------------------------------------------------------------
  // reactive state
  // -----------------------------------------------------------------------
  const [actualCanvas, setActualCanvas] = createSignal<HTMLCanvasElement | null>(null);

  // signal definitions mirroring the original HTML fragment defaults
  const [resolution, setResolution] = createSignal<number>(128);
  const [chaos, setChaos] = createSignal<number>(8);
  const [spread, setSpread] = createSignal<number>(0.5);
  const [opacity, setOpacity] = createSignal<number>(1);
  const [angle, setAngle] = createSignal<number>(0);
  const [blur, setBlur] = createSignal<number>(0);
  const [layerCount, setLayerCount] = createSignal<number>(1);
  const [symmetryAxes, setSymmetryAxes] = createSignal<number>(1);
  // additional tuning
  const [blobSizeFactor, setBlobSizeFactor] = createSignal<number>(1);
  const [segmentCount, setSegmentCount] = createSignal<number>(10);

  const [gradientColor1, setGradientColor1] = createSignal<string>("#FF0000");
  const [gradientColor2, setGradientColor2] = createSignal<string>("#880000");
  const [splatterPattern, setSplatterPattern] = createSignal<"random" | "starburst" | "circular" | "chaotic">("random");

  const [holePoking, setHolePoking] = createSignal<boolean>(false);
  const [holeCount, setHoleCount] = createSignal<number>(800);

  const [seedValue, setSeedValue] = createSignal<string>("");

  const [exportSize, setExportSize] = createSignal<string>("128");

  // internal helpers
  let canvasRef: UiImageCanvas | undefined;
  const setCanvasRef = (el?: UiImageCanvas) => {
    canvasRef = el;
    if (!el) {
      setActualCanvas(null);
      return;
    }
    requestAnimationFrame(() => setActualCanvas(canvasRef?.canvas ?? null));
  };

  // seed / RNG
  let rng: () => number = Math.random;
  let currentSeed: number | null = null;
  const setSeed = (s?: number | null) => {
    currentSeed = s === undefined || s === null ? null : (s >>> 0);
    if (currentSeed === null) {
      rng = Math.random;
    } else {
      let state = currentSeed;
      rng = () => {
        state = (1664525 * state + 1013904223) >>> 0;
        return state / 4294967296;
      };
    }
  };

  // undo stack (data URLs)
  const undoStack: string[] = [];
  const pushUndo = () => {
    const c = actualCanvas();
    if (!c) return;
    try {
      undoStack.push(c.toDataURL());
      if (undoStack.length > 10) undoStack.shift();
    } catch {
      // ignore
    }
  };
  const doUndo = () => {
    const c = actualCanvas();
    if (!c || undoStack.length === 0) return;
    const url = undoStack.pop()!;
    const img = new Image();
    img.onload = () => {
      const ctx = c.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0);
    };
    img.src = url;
  };

  // helpers copied/adapted from original module
  const hexToRgb = (hex: string) => {
    const bigint = parseInt((hex || "#000000").slice(1), 16);
    return { r: (bigint >> 16) & 255, g: (bigint >> 8) & 255, b: bigint & 255 };
  };
  const generateGradientColor = (t: number) => {
    const c1 = hexToRgb(gradientColor1());
    const c2 = hexToRgb(gradientColor2());
    const r = Math.round(c1.r * (1 - t) + c2.r * t);
    const g = Math.round(c1.g * (1 - t) + c2.g * t);
    const b = Math.round(c1.b * (1 - t) + c2.b * t);
    return `rgb(${r}, ${g}, ${b})`;
  };
  const generateGradientRgb = (t: number) => {
    const c1 = hexToRgb(gradientColor1());
    const c2 = hexToRgb(gradientColor2());
    const r = Math.round(c1.r * (1 - t) + c2.r * t);
    const g = Math.round(c1.g * (1 - t) + c2.g * t);
    const b = Math.round(c1.b * (1 - t) + c2.b * t);
    return { r, g, b };
  };

  const drawBlob = (cx: number, cy: number, radius: number, ctx: CanvasRenderingContext2D) => {
    const rSq = radius * radius;
    const blurAmount = blur();
    for (let y = Math.floor(cy - radius); y <= Math.ceil(cy + radius); y++) {
      for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x++) {
        const dx = x - cx;
        const dy = y - cy;
        const distance = dx * dx + dy * dy;
        const noise = rng() * 0.4 + 0.8;
        if (distance < rSq * noise) {
          ctx.globalAlpha = Math.max(0, 1 - (distance / (rSq * noise)) * (blurAmount / 10));
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    ctx.globalAlpha = 1;
  };

  const addHolePokingNoise = (size: number, ctx: CanvasRenderingContext2D) => {
    let noiseDensity = Math.floor(rng() * 500 + 500);
    if (!isNaN(holeCount())) noiseDensity = holeCount();
    for (let i = 0; i < noiseDensity; i++) {
      ctx.clearRect(Math.floor(rng() * size), Math.floor(rng() * size), 1, 1);
    }
  };


  const generate = () => {
    const c = actualCanvas();
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    pushUndo();
    const size = resolution();
    c.width = size;
    c.height = size;
    ctx.clearRect(0, 0, size, size);
    const centerX = size / 2;
    const centerY = size / 2;
    const maxRadius = (size / 2) * spread();
    const numTendrils = chaos();
    const baseAngle = (angle() * Math.PI) / 180;
    const pattern = splatterPattern();
    const lc = layerCount();
    const sa = symmetryAxes();

    for (let layer = 0; layer < lc; layer++) {
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = opacity() * (1 - layer / lc) || 1;
      for (let axis = 0; axis < sa; axis++) {
        const symmetryAngle = (axis / sa) * Math.PI * 2;
        for (let i = 0; i < 4; i++) {
          const ox = (rng() - 0.5) * (size * 0.1);
          const oy = (rng() - 0.5) * (size * 0.1);
          const r = (size * 0.05 + rng() * size * 0.08) * blobSizeFactor();
          const t = rng();
          const rotatedX =
            centerX + Math.cos(symmetryAngle) * ox - Math.sin(symmetryAngle) * oy;
          const rotatedY =
            centerY + Math.sin(symmetryAngle) * ox + Math.cos(symmetryAngle) * oy;
          ctx.fillStyle = generateGradientColor(t);
          drawBlob(rotatedX, rotatedY, r, ctx);
        }
        for (let i = 0; i < numTendrils; i++) {
          let ang = baseAngle + (i / numTendrils) * Math.PI * 2 + rng() * 0.5;
          if (pattern === "starburst") ang = (i / numTendrils) * Math.PI * 2;
          else if (pattern === "circular") ang = (i / numTendrils) * Math.PI * 2 + baseAngle;
          else if (pattern === "chaotic") ang = rng() * Math.PI * 2;
          let length = maxRadius * (0.5 + rng() * 0.5);
          for (let j = 0; j < segmentCount(); j++) {
            const t = j / 10;
            const sx = centerX + Math.cos(ang) * (length * t);
            const sy = centerY + Math.sin(ang) * (length * t);
            const r = 2 * (1 - t) + rng() * 2;
            ang += (rng() - 0.5) * 0.2;
            const rotatedX =
              centerX +
              Math.cos(symmetryAngle) * (sx - centerX) -
              Math.sin(symmetryAngle) * (sy - centerY);
            const rotatedY =
              centerY +
              Math.sin(symmetryAngle) * (sx - centerX) +
              Math.cos(symmetryAngle) * (sy - centerY);
            ctx.fillStyle = generateGradientColor(t);
            if (r > 0.5) drawBlob(rotatedX, rotatedY, r, ctx);
          }
        }
      }
    }

    if (holePoking()) addHolePokingNoise(size, ctx);
  };

  // utilities exposed by UI
  const exportImage = (size: number) => {
    const c = actualCanvas();
    if (!c) return;
    const tmp = document.createElement("canvas");
    tmp.width = tmp.height = size;
    const tctx = tmp.getContext("2d");
    if (!tctx) return;
    tctx.imageSmoothingEnabled = true;
    tctx.drawImage(c, 0, 0, size, size);
    const a = document.createElement("a");
    a.download = `SPLAT_EXPORT_${Date.now()}.png`;
    a.href = tmp.toDataURL("image/png");
    a.click();
  };

  const download = () => {
    const c = actualCanvas();
    if (!c) return;
    try {
      const a = document.createElement("a");
      a.download = `SPLAT_EXPORT_${Date.now()}.png`;
      a.href = c.toDataURL("image/png");
      a.click();
    } catch (err) {
      console.error("Download failed", err);
    }
  };

  const randomizeAll = () => {
    const s = Math.floor(Math.random() * 4294967295) >>> 0;
    setSeed(s);
    setSeedValue(String(s));
    setResolution(Math.floor(rng() * (MAX_RES - MIN_RES + 1) + MIN_RES));
    setChaos(Math.floor(rng() * (20 - 2 + 1) + 2));
    setSpread(parseFloat((rng() * (0.9 - 0.1) + 0.1).toFixed(2)));
    setOpacity(parseFloat((rng() * (1 - 0.1) + 0.1).toFixed(1)));
    setAngle(Math.floor(rng() * 361));
    setLayerCount(Math.floor(rng() * 5) + 1);
    setSymmetryAxes(Math.floor(rng() * 12) + 1);
    setSplatterPattern(
      (['random','starburst','circular','chaotic'] as const)[
        Math.floor(rng() * 4)
      ]
    );
    const hp = rng() < 0.5;
    setHolePoking(hp);
    if (hp) setHoleCount(Math.floor(rng() * 2000));
  };

  const applySeedClick = () => {
    const s = parseInt(seedValue());
    if (!isNaN(s)) {
      setSeed(s);
      generate();
    }
  };

  const randomizeSeedClick = () => {
    const s = Math.floor(Math.random() * 4294967295) >>> 0;
    setSeedValue(String(s));
    setSeed(s);
  };

  createEffect(() => {
    resolution();
    chaos();
    spread();
    opacity();
    angle();
    blur();
    layerCount();
    symmetryAxes();
    blobSizeFactor();
    segmentCount();
    gradientColor1();
    gradientColor2();
    splatterPattern();
    holePoking();
    holeCount();
    seedValue();
    exportSize();
    const t = setTimeout(generate, 120);
    return () => clearTimeout(t);
  });

  // no preview zoom effect; canvas sizing handled in generate()


  const applyPreset = (v: string) => {
    if (v === 'ink') {
      setGradientColor1('#000000');
      setGradientColor2('#333333');
    }
    if (v === 'blood') {
      setGradientColor1('#660000');
      setGradientColor2('#FF0000');
    }
    if (v === 'paint') {
      setGradientColor1('#FFB000');
      setGradientColor2('#800080');
    }
  };

  return (
    <div class="flex flex-col border m-4 h-full overflow-auto font-mono text-black selection:bg-black selection:text-white bg-white">
      <ui-tool-header label="SPLATTER GEN" />

      {/* canvas display; wrapper provides border and spacing */}
      <div class="border-b border-black p-4 md:p-8 flex flex-col items-center">
        <ui-image-canvas ref={setCanvasRef} />
        <div class="mt-4 flex gap-8 text-[11px] font-bold uppercase opacity-40 tracking-widest">
          <span>{`BUFFER: ${resolution()}x${resolution()} | HEX: ${gradientColor1()} -> ${gradientColor2()}`}</span>
        </div>
      </div>

      <section class="flex justify-between items-center gap-2 p-4 w-full border-b border-black bg-white">
        <div class="flex items-center gap-2 w-full">
          <ui-number-input
            prop:value={parseFloat(seedValue() || "0")}
            prop:placeholder="seed"
            on:update={(e: CustomEvent) => setSeedValue(String(e.detail))}
          />
          <ui-button label="RANDOMIZE_SEED" onClick={randomizeSeedClick} />
          <ui-button label="RANDOMIZE" onClick={randomizeAll} />
          <ui-button label="REGENERATE" onClick={generate} />
        </div>
        <div class="flex items-center gap-2 w-full justify-end">
          <ui-select
            prop:options={[
              { label: '128', value: '128' },
              { label: '256', value: '256' },
              { label: '512', value: '512' },
            ]}
            prop:value={exportSize()}
            on:update={(e: CustomEvent) => setExportSize(e.detail)}
          />
          <ui-button label="SAVE_PNG" onClick={download} />
        </div>
      </section>

      <section class="grid grid-cols-1 md:grid-cols-2 border-b border-black bg-white">
        {/* module 1 */}
        <div class="p-4 border-b md:border-b-0 md:border-r border-black flex flex-col justify-between">
          <div>
            <span class="text-[11px] font-bold uppercase tracking-widest opacity-40">
              01 // SIGNAL_PROCESSING
            </span>
            <div class="mt-6 space-y-6">
              <ui-slider
                label="RESOLUTION"
                value={resolution()}
                min={32}
                max={256}
                on:update={(e) => setResolution(Math.round(parseInt(e.detail) / 16) * 16)}
              />
              <div class="grid grid-cols-2 gap-6">
                <ui-slider
                  label="SYMMETRY"
                  value={symmetryAxes()}
                  min={1}
                  max={12}
                  on:update={(e) => setSymmetryAxes(parseInt(e.detail))}
                />
                <ui-slider
                  label="LAYERS"
                  value={layerCount()}
                  min={1}
                  max={5}
                  on:update={(e) => setLayerCount(parseInt(e.detail))}
                />
              </div>
              <ui-slider
                label="IMPACT_CHAOS"
                value={chaos()}
                min={2}
                max={20}
                on:update={(e) => setChaos(parseInt(e.detail))}
              />
              <div class="grid grid-cols-2 gap-4 pt-2">
                <ui-select
                  prop:options={[
                    { label: "RANDOM_WALK", value: "random" },
                    { label: "STARBURST", value: "starburst" },
                    { label: "CYCLIC", value: "circular" },
                    { label: "CHAOTIC", value: "chaotic" },
                  ]}
                  prop:value={splatterPattern()}
                  on:update={(e: CustomEvent) =>
                    setSplatterPattern(e.detail as any)
                  }
                />
                <div class="flex items-center gap-2">
                  <ui-color-picker
                    label="COLOR1"
                    value={gradientColor1()}
                    on:update={(e) => setGradientColor1(e.detail)}
                  />
                  <ui-color-picker
                    label="COLOR2"
                    value={gradientColor2()}
                    on:update={(e) => setGradientColor2(e.detail)}
                  />
                </div>
                <ui-slider
                  label="BLOB_SCALE"
                  value={blobSizeFactor()}
                  min={0.1}
                  max={2}
                  on:update={(e) => setBlobSizeFactor(parseFloat(e.detail))}
                />
                <ui-slider
                  label="SEGMENTS"
                  value={segmentCount()}
                  min={5}
                  max={20}
                  on:update={(e) => setSegmentCount(parseInt(e.detail))}
                />
              </div>
            </div>
          </div>
        </div>
        {/* module 2 */}
        <div class="p-4 flex flex-col justify-between">
          <div>
            <span class="text-[11px] font-bold uppercase tracking-widest opacity-40">
              02 // VOID_GEOMETRY
            </span>
            <div class="mt-6 space-y-6">
              <div class="flex flex-col gap-4">
                <ui-checkbox
                  label="Hole_Punch"
                  value={holePoking()}
                  on:update={(e) => setHolePoking(e.detail)}
                />
              </div>
              {holePoking() && (
                <ui-slider
                  label="HOLE_DENSITY"
                  value={holeCount()}
                  min={0}
                  max={5000}
                  on:update={(e) => setHoleCount(parseInt(e.detail))}
                />
              )}
            </div>
          </div>
        </div>
      </section>

      <section class="p-4 border-black flex items-center gap-3">
        <ui-button label="UNDO" onClick={doUndo} />
        <ui-select
          prop:options={[
            { label: 'INK', value: 'ink' },
            { label: 'BLOOD', value: 'blood' },
            { label: 'PAINT', value: 'paint' },
          ]}
          prop:value=""
          on:update={(e: CustomEvent) => applyPreset(e.detail)}
        />
      </section>

      <footer class="p-8 bg-white">
        <div class="p-4 border border-black">
          <h3 class="text-lg font-black uppercase tracking-tighter border-b border-black pb-2 mb-4">
            Manual: Splatter_Generation
          </h3>
          <p class="text-[12px]">
            Use the controls above to modify parameters and generate splatter
            textures. Export using the buttons at the top.
          </p>
        </div>
      </footer>
    </div>
  );
};

export default SplatterGen;

