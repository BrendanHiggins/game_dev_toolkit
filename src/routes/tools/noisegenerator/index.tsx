import { Component, createEffect, createSignal, For } from "solid-js";
import { createStore } from "solid-js/store";
import { UiImageCanvas } from "~/components/ui/UiImageCanvas";
import { renderComposition, Layer } from "~/lib/noise";

const PREVIEW_SIZE = 256;
const MAX_LAYERS = 4;

const initialLayers: Layer[] = [
  {
    id: 0,
    name: "BASE_LAYER",
    type: "flat",
    blend: "source-over",
    scale: 50,
    thresh: 0,
    detail: 1,
    color: "#000000",
    alpha: 100,
    active: true,
    collapsed: false,
    colorOpen: false,
  },
  {
    id: 1,
    name: "NOISE_LYR_1",
    type: "simplex",
    blend: "source-over",
    scale: 40,
    thresh: 0,
    detail: 1,
    color: "#FFFFFF",
    alpha: 100,
    active: true,
    collapsed: false,
    colorOpen: false,
  },
  {
    id: 2,
    name: "NOISE_LYR_2",
    type: "musgrave",
    blend: "multiply",
    scale: 80,
    thresh: 0,
    detail: 4,
    color: "#000000",
    alpha: 100,
    active: false,
    collapsed: false,
    colorOpen: false,
  },
  {
    id: 3,
    name: "NOISE_LYR_3",
    type: "cellular",
    blend: "multiply",
    scale: 20,
    thresh: 0,
    detail: 1,
    color: "#000000",
    alpha: 100,
    active: false,
    collapsed: false,
    colorOpen: false,
  },
  {
    id: 4,
    name: "NOISE_LYR_4",
    type: "voronoi",
    blend: "multiply",
    scale: 30,
    thresh: 0,
    detail: 1,
    color: "#000000",
    alpha: 100,
    active: false,
    collapsed: false,
    colorOpen: false,
  },
];

const NoiseGenerator: Component = () => {
  const [layers, setLayers] = createStore<Layer[]>(initialLayers);
  const [seed, setSeed] = createSignal(Math.random());
  const [exportSize, setExportSize] = createSignal(512);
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

  const renderPreview = async (size = PREVIEW_SIZE) => {
    const canvas = actualCanvas();
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // produce composition canvas and blit
    const out = renderComposition(layers, size, seed());
    canvas.width = out.width;
    canvas.height = out.height;
    const scale = Math.min(1, PREVIEW_SIZE / Math.max(out.width, out.height));
    canvas.style.width = `${Math.round(out.width * scale)}px`;
    canvas.style.height = `${Math.round(out.height * scale)}px`;
    ctx.drawImage(out, 0, 0);
  };

  const exportImage = (size: number) => {
    const out = renderComposition(layers, size, seed());
    out.toBlob((blob) => {
      if (!blob) return;
      const link = document.createElement("a");
      link.download = `noise_${size}px_${Date.now()}.png`;
      link.href = URL.createObjectURL(blob);
      link.click();
      URL.revokeObjectURL(link.href);
    }, "image/png");
  };

  const copyToClipboard = async () => {
    const out = renderComposition(layers, exportSize(), seed());
    out.toBlob(async (blob) => {
      if (!blob || !navigator.clipboard) return;
      try {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        alert("Copied to clipboard!");
      } catch (e) {
        console.error(e);
      }
    });
  };

  // UI mutators
  const toggleActive = (i: number) => {
    setLayers(i, "active", (v) => !v);
    // if re-activating and alpha is 0, set a default alpha
    if (!layers[i].active && layers[i].alpha === 0) setLayers(i, "alpha", 50);
  };

  const toggleCollapse = (i: number) => {
    setLayers(i, "collapsed", (v) => !v);
  };

  const resetFactory = () => {
    setLayers(initialLayers.map((l) => ({ ...l })));
  };

  const regen = () => {
    setSeed(Math.random());
  };

  // Debounced preview render: subscribe to canvas, seed, and relevant layer props
  createEffect(() => {
    const c = actualCanvas();
    if (!c) return;

    // create a lightweight snapshot of layer properties we care about for preview
    const _deps = layers
      .map(
        (l) =>
          `${l.active},${l.scale},${l.thresh},${l.detail},${l.color},${l.alpha},${l.type},${l.blend}`,
      )
      .join("|");
    void _deps;
    void seed();
    void exportSize();

    const t = setTimeout(() => {
      const size = Math.min(exportSize(), 512);
      void renderPreview(size);
    }, 80);
    return () => clearTimeout(t);
  });

  return (
    <div class="flex flex-col border m-4">
      <ui-tool-header label="NOISE GENERATOR" />
      <ui-image-canvas ref={setCanvasRef} />

      <section class="flex justify-end gap-2 p-4 w-full border-b">
        <ui-select
          prop:options={[
            { label: "16 PX", value: "16" },
            { label: "32 PX", value: "32" },
            { label: "64 PX", value: "64" },
            { label: "128 PX", value: "128" },
            { label: "256 PX", value: "256" },
            { label: "512 PX", value: "512" },
          ]}
          prop:value={String(exportSize())}
          on:update={(e: CustomEvent) => setExportSize(parseInt(e.detail))}
        />
        <ui-button label="RESET_FACTORY" onClick={resetFactory} />
        <ui-button label="REGEN_SEED" onClick={regen} />
        <ui-button label="COPY" onClick={copyToClipboard} />
        <ui-button label="EXPORT" onClick={() => exportImage(exportSize())} />
      </section>

      <div class="flex flex-col p-4">
        <span class="tool-header">01 // LAYER_PARAMS</span>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
          <For each={layers.slice(0, MAX_LAYERS)}>
            {(ly, idx) => {
              const i = idx();
              return (
                <div class="flex flex-col gap-4 p-4 border bg-white">
                  <div class="flex justify-between mb-2 border-b pb-2 items-center">
                    <div>
                      <strong>Layer {i}</strong> <span class="ml-2">{ly.name}</span>
                    </div>
                    <div class="flex items-center gap-2">
                      <button
                        class="btn"
                        aria-expanded={!ly.collapsed ? "true" : "false"}
                        aria-controls={`layer-controls-${ly.id}`}
                        onClick={() => toggleCollapse(i)}
                      >
                        {ly.collapsed ? "Expand" : "Collapse"}
                      </button>
                      <ui-button
                        label={ly.active ? "Visible" : "Hidden"}
                        onClick={() => toggleActive(i)}
                      />
                    </div>
                  </div>

                  <div
                    id={`layer-controls-${ly.id}`}
                    class="collapse-transition"
                    classList={{ hidden: ly.collapsed }}
                  >
                    <ui-select
                      label="TYPE"
                      prop:options={[
                        { label: "FLAT", value: "flat" },
                        { label: "SIMPLEX", value: "simplex" },
                        { label: "MUSGRAVE", value: "musgrave" },
                        { label: "CELLULAR", value: "cellular" },
                        { label: "VORONOI", value: "voronoi" },
                        { label: "STATIC", value: "static" },
                      ]}
                      prop:value={ly.type}
                      on:update={(e: CustomEvent) => setLayers(i, "type", e.detail)}
                    />
                    <ui-select
                      label="BLEND"
                      prop:options={[
                        { label: "NORMAL", value: "source-over" },
                        { label: "MULTIPLY", value: "multiply" },
                      ]}
                      prop:value={ly.blend}
                      on:update={(e: CustomEvent) => setLayers(i, "blend", e.detail)}
                    />
                    <ui-color-picker
                      label="COLOR"
                      prop:value={ly.color}
                      prop:isExpanded={ly.colorOpen}
                      on:color-toggle={(e: CustomEvent) => setLayers(i, "colorOpen", e.detail)}
                      on:update={(e: CustomEvent) => setLayers(i, "color", e.detail)}
                    />
                    <div class="grid grid-cols-2 gap-4 mt-4 mb-2">
                      <ui-slider
                        label="SCALE"
                        prop:value={ly.scale}
                        min={1}
                        max={200}
                        on:update={(e) => setLayers(i, "scale", parseInt(e.detail))}
                      />
                      <ui-slider
                        label="THRESH"
                        prop:value={ly.thresh}
                        min={-100}
                        max={100}
                        on:update={(e) => setLayers(i, "thresh", parseInt(e.detail))}
                      />
                      <ui-slider
                        label="DETAIL"
                        prop:value={ly.detail}
                        min={1}
                        max={8}
                        on:update={(e) => setLayers(i, "detail", parseInt(e.detail))}
                      />

                      <ui-slider
                        label="ALPHA"
                        prop:value={ly.alpha}
                        min={0}
                        max={100}
                        on:update={(e) => setLayers(i, "alpha", parseInt(e.detail))}
                      />
                    </div>
                  </div>
                </div>
              );
            }}
          </For>
        </div>
      </div>

      <footer class="p-4 bg-white border-black w-full">
        <p class="text-[11px] font-medium leading-relaxed opacity-60">
          Noise generator migrated from legacy fragment. Use layer tabs to edit parameters and
          export textures.
        </p>
      </footer>
    </div>
  );
};

export default NoiseGenerator;
