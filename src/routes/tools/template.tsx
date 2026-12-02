import { Component, createSignal, createEffect } from "solid-js";
import { createStore } from "solid-js/store";
import { UiImageCanvas } from "~/components/ui/UiImageCanvas";

// -----------------------------------------------------------------------------
// TOOL TEMPLATE
// -----------------------------------------------------------------------------
// This file is a starting point for every tool in the collection.  Copy it
// into a new folder under `src/routes/tools/` and rename the component
// accordingly (e.g. `MyTool`), then start replacing the placeholder sections
// with your own logic.  Comments throughout explain the common patterns used
// by the existing tools.
//
// When you require additional Lit UI components, import them above **and**
// add a corresponding import in `src/entry-client.tsx`.  Also update
// `src/types/lit-jsx.d.ts` to register the element for JSX typing.
//
// If you are migrating an existing tool, port any raw JavaScript into Solid
// signals/effects and consider placing reusable helpers under `src/lib/`.
// New libraries should only be created if the code is large and likely
// reusable across multiple tools.
// -----------------------------------------------------------------------------

const TemplateTool: Component = () => {
  // -----------------------------------------------------------------------
  // Example reactive state
  // -----------------------------------------------------------------------
  const [exampleCount, setExampleCount] = createSignal<number>(0);
  const [actualCanvas, setActualCanvas] = createSignal<HTMLCanvasElement | null>(null);
  const [storeState, setStoreState] = createStore<{ foo: string }>({ foo: "bar" });

  // Canvas reference handling (common pattern)
  let canvasRef: UiImageCanvas | undefined;
  const setCanvasRef = (el?: UiImageCanvas) => {
    canvasRef = el;
    if (!el) {
      setActualCanvas(null);
      return;
    }
    requestAnimationFrame(() => setActualCanvas(canvasRef?.canvas ?? null));
  };

  // -----------------------------------------------------------------------
  // Effects / logic
  // -----------------------------------------------------------------------
  createEffect(() => {
    // replace with tool-specific side effects
    console.log("exampleCount", exampleCount());
  });

  // -----------------------------------------------------------------------
  // Render
  // -----------------------------------------------------------------------
  return (
    <div class="flex flex-col border m-4 h-full">
      {/* persistent header used across tools */}
      <ui-tool-header label="TEMPLATE TOOL" />

      {/* optional canvas area – include if your tool works with images */}
      <ui-image-canvas on:ref={(e: CustomEvent) => setCanvasRef(e.detail)} />

      {/* first control area: top‑level buttons / selects */}
      <section class="flex justify-end gap-2 p-4 w-full border-b">
        {/* placeholder controls – replace or remove as needed */}
        <ui-button label="ACTION1" onClick={() => console.log("action1")} />
        <ui-button label="ACTION2" onClick={() => console.log("action2")} />
      </section>

      {/* second control area: main settings grid or panels */}
      <section class="grid grid-cols-1 md:grid-cols-2 border-b p-4 gap-4">
        <div class="flex flex-col gap-4">
          <span class="tool-header">// CONTROLS</span>
          {/* insert your controls here (sliders, selects, etc.) */}
        </div>
        <div class="flex flex-col gap-4">
          <span class="tool-header">// MORE CONTROLS</span>
          {/* additional controls or panels can go here */}
        </div>
      </section>

      {/* main content placeholder – this region can host overflow panels, additional controls,
          or even user instructions. Keep it if your tool needs extra space or explanatory text. */}
      <div class="placeholder p-4">
        This area can serve as an overflow container, extra controls, or instructions. Remove or
        repurpose when you have a definitive UI.
      </div>

      {/* example signal binding */}
      <button class="ui-button" onClick={() => setExampleCount(exampleCount() + 1)}>
        Increment ({exampleCount()})
      </button>
    </div>
  );
};

export default TemplateTool;
