import { CgArrowUp, CgShapeCircle } from "solid-icons/cg";
import { createSignal, createEffect, For, Component } from "solid-js";
import { createStore } from "solid-js/store";
import { UiImageCanvas } from "~/components/ui/UiImageCanvas";

interface GradientStop {
  color: string;
  alpha: number;
  pos: number;
  isOpen: boolean;
}

type GradientType = "linear" | "radial";

const GradientGenerator: Component = () => {
  // -----------------------------------------------------------------------
  // Reactive State
  // -----------------------------------------------------------------------
  const [actualCanvas, setActualCanvas] = createSignal<HTMLCanvasElement | null>(null);
  const [type, setType] = createSignal<GradientType>("linear");
  const [direction, setDirection] = createSignal<string>("e");
  const [exportSize, setExportSize] = createSignal<string>("512");
  const [stops, setStops] = createStore<GradientStop[]>([
    { color: "#000000", alpha: 100, pos: 0, isOpen: false },
    { color: "#ffffff", alpha: 100, pos: 100, isOpen: false },
  ]);

  let canvasRef: UiImageCanvas | undefined;

  // -----------------------------------------------------------------------
  // Logic & Helpers
  // -----------------------------------------------------------------------

  const setCanvasRef = (el?: UiImageCanvas) => {
    canvasRef = el;
    if (!el) {
      setActualCanvas(null);
      return;
    }
    requestAnimationFrame(() => setActualCanvas(canvasRef?.canvas ?? null));
  };

  const drawGradient = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.clearRect(0, 0, w, h);
    let grad: CanvasGradient;

    if (type() === "linear") {
      let x0 = 0,
        y0 = 0,
        x1 = 0,
        y1 = 0;
      switch (direction()) {
        case "n":
          x0 = w / 2;
          y0 = h;
          x1 = w / 2;
          y1 = 0;
          break;
        case "s":
          x0 = w / 2;
          y0 = 0;
          x1 = w / 2;
          y1 = h;
          break;
        case "e":
          x0 = 0;
          y0 = h / 2;
          x1 = w;
          y1 = h / 2;
          break;
        case "w":
          x0 = w;
          y0 = h / 2;
          x1 = 0;
          y1 = h / 2;
          break;
        case "ne":
          x0 = 0;
          y0 = h;
          x1 = w;
          y1 = 0;
          break;
        case "nw":
          x0 = w;
          y0 = h;
          x1 = 0;
          y1 = 0;
          break;
        case "se":
          x0 = 0;
          y0 = 0;
          x1 = w;
          y1 = h;
          break;
        case "sw":
          x0 = w;
          y0 = 0;
          x1 = 0;
          y1 = h;
          break;
        default:
          x0 = w / 2;
          y0 = 0;
          x1 = w / 2;
          y1 = h;
          break;
      }
      grad = ctx.createLinearGradient(x0, y0, x1, y1);
    } else {
      let cx = w / 2,
        cy = h / 2;
      switch (direction()) {
        case "nw":
          cx = 0;
          cy = 0;
          break;
        case "ne":
          cx = w;
          cy = 0;
          break;
        case "sw":
          cx = 0;
          cy = h;
          break;
        case "se":
          cx = w;
          cy = h;
          break;
        case "n":
          cx = w / 2;
          cy = 0;
          break;
        case "s":
          cx = w / 2;
          cy = h;
          break;
        case "e":
          cx = w;
          cy = h / 2;
          break;
        case "w":
          cx = 0;
          cy = h / 2;
          break;
        default:
          cx = w / 2;
          cy = h / 2;
          break;
      }
      const r = Math.max(w, h);
      grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    }

    stops.forEach((stop) => {
      const r = parseInt(stop.color.slice(1, 3), 16);
      const g = parseInt(stop.color.slice(3, 5), 16);
      const b = parseInt(stop.color.slice(5, 7), 16);
      const a = stop.alpha / 100;
      const pos = Math.max(0, Math.min(1, stop.pos / 100));
      grad.addColorStop(pos, `rgba(${r},${g},${b},${a})`);
    });

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  };

  const addStop = () => {
    const current = stops;
    if (current.length >= 4) return;
    const last = current[current.length - 1];
    setStops([
      ...current,
      { color: last.color, alpha: last.alpha, pos: Math.min(100, last.pos + 20), isOpen: false },
    ]);
  };

  const removeStop = () => {
    const current = stops;
    if (current.length <= 1) return;
    setStops(current.slice(0, -1));
  };

  const updateStop = (index: number, key: keyof GradientStop, value: any) => {
    if (stops[index] && (stops[index] as any)[key] === value) return;
    // use store path setter for fine-grained update
    setStops(index, key as any, value);
  };

  const exportImage = (size: number) => {
    const tempCanvas = document.createElement("canvas");
    tempCanvas.width = size;
    tempCanvas.height = size;
    const tCtx = tempCanvas.getContext("2d");
    if (!tCtx) return;
    drawGradient(tCtx, size, size);

    const link = document.createElement("a");
    link.download = `gradient_${size}px.png`;
    link.href = tempCanvas.toDataURL("image/png");
    link.click();
  };

  const copyToClipboard = async () => {
    // Render the gradient into a temporary canvas at the user-selected size
    const size = parseInt(exportSize(), 10) || 512;
    const tempCanvas = document.createElement("canvas");
    tempCanvas.width = size;
    tempCanvas.height = size;
    const tCtx = tempCanvas.getContext("2d");
    if (!tCtx || !navigator.clipboard) return;

    drawGradient(tCtx, size, size);

    tempCanvas.toBlob(async (blob) => {
      if (blob) {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        alert("Copied to clipboard!");
      }
    });
  };

  // -----------------------------------------------------------------------
  // Effects
  // -----------------------------------------------------------------------
  createEffect(() => {
    const canvas = actualCanvas();
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Static preview size
    canvas.width = 512;
    canvas.height = 512;
    drawGradient(ctx, 512, 512);
  });

  // -----------------------------------------------------------------------
  // Render
  // -----------------------------------------------------------------------
  return (
    <div class="flex flex-col border m-4 h-full">
      <ui-tool-header label="GRADIENT GENERATOR" />
      <ui-image-canvas ref={setCanvasRef} />
      <section class="flex justify-end gap-2 p-4 w-full border-b">
        <ui-select
          prop:options={[
            { label: "16 PX", value: 16 },
            { label: "32 PX", value: 32 },
            { label: "64 PX", value: 64 },
            { label: "128 PX", value: 128 },
            { label: "256 PX", value: 256 },
            { label: "512 PX", value: 512 },
          ]}
          prop:value={String(exportSize())}
          on:update={(e: CustomEvent) => setExportSize(e.detail)}
        />

        <ui-button label="COPY_TO_CLIPBOARD" onClick={copyToClipboard} />
        <ui-button label="EXPORT" onClick={() => exportImage(parseInt(exportSize(), 10))} />
      </section>
      <section class="grid grid-cols-1 md:grid-cols-2 border-b p-4 gap-4">
        <div class="flex flex-col gap-4">
          {/* 01 // TOPOLOGY */}
          <span class="tool-header">// TOPOLOGY</span>
          <ui-select
            label="TYPE"
            prop:options={[
              { label: "LINEAR (DIRECTIONAL)", value: "linear" },
              { label: "RADIAL (VIGNETTE)", value: "radial" },
            ]}
            prop:value={type()}
            on:update={(e: CustomEvent) => setType(e.detail as GradientType)}
          />

          <div class="flex flex-col gap-2">
            <label class="text-xs">ORIGIN</label>
            <div class="grid grid-cols-3 gap-4 w-24">
              <For each={["nw", "n", "ne", "w", "c", "e", "sw", "s", "se"]}>
                {(dir) => (
                  <button
                    onClick={() => setDirection(dir)}
                    disabled={type() === "linear" && dir === "c"}
                    class={`btn btn-icon btn--mono h-8 w-8 flex items-center justify-center border border-black text-sm
                      ${direction() === dir ? "bg-black text-white" : "bg-white text-black"}
                      ${type() === "linear" && dir === "c" ? "opacity-20 cursor-not-allowed" : "hover:bg-gray-100"}
                    `}
                  >
                    {dir === "nw" && <CgArrowUp style={{ transform: "rotate(-45deg)" }} />}
                    {dir === "n" && <CgArrowUp />}
                    {dir === "ne" && <CgArrowUp style={{ transform: "rotate(45deg)" }} />}
                    {dir === "w" && <CgArrowUp style={{ transform: "rotate(-90deg)" }} />}
                    {dir === "c" && <CgShapeCircle />}
                    {dir === "e" && <CgArrowUp style={{ transform: "rotate(90deg)" }} />}
                    {dir === "sw" && <CgArrowUp style={{ transform: "rotate(-135deg)" }} />}
                    {dir === "s" && <CgArrowUp style={{ transform: "rotate(180deg)" }} />}
                    {dir === "se" && <CgArrowUp style={{ transform: "rotate(135deg)" }} />}
                  </button>
                )}
              </For>
            </div>
          </div>
        </div>
        <div class="flex flex-col gap-4">
          <span class="tool-header">// CHROMATIC_STOPS</span>
          <div class="flex flex-col gap-4">
            <For each={stops}>
              {(stop, index) => (
                <div class="flex flex-col gap-2 border border-black p-4 bg-white w-full">
                  <div class="flex justify-between">
                    <span class="text-black uppercase text-[10px] font-black">
                      STOP_{index() + 1}
                    </span>
                    <span class="text-[10px] font-bold">{stop.pos}%</span>
                  </div>

                  <div class="flex flex-col gap-4">
                    <ui-color-picker
                      label="Color"
                      prop:value={stop.color}
                      prop:isExpanded={stop.isOpen} // <--- Pass the state from Solid
                      on:update={(e: CustomEvent) => updateStop(index(), "color", e.detail)}
                      on:color-toggle={(e: CustomEvent) => updateStop(index(), "isOpen", e.detail)} // <--- Handle the toggle
                    />

                    <ui-slider
                      label="POSITION"
                      value={stop.pos}
                      min={0}
                      max={100}
                      on:update={(e) => updateStop(index(), "pos", parseInt(e.detail))}
                    />
                    <ui-slider
                      label="OPACITY"
                      value={stop.alpha}
                      min={0}
                      max={100}
                      on:update={(e) => updateStop(index(), "alpha", parseInt(e.detail))}
                    />
                  </div>
                </div>
              )}
            </For>
          </div>
          <div class="flex gap-2 justify-end">
            <ui-button label="ADD" onClick={addStop} disabled={stops.length >= 4} />
            <ui-button label="REMOVE" onClick={removeStop} disabled={stops.length <= 1} />
          </div>
        </div>
      </section>

      <footer class="p-4 bg-white border-black w-full">
        <p class="text-[11px] font-medium leading-relaxed opacity-60 uppercase">
          Procedural gradient generation pipeline. Coordinates are normalized to canvas buffer
          space. Supports multi-stop alpha blending.
        </p>
      </footer>
    </div>
  );
};

export default GradientGenerator;
