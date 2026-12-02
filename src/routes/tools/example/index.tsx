import { Component, createSignal, createEffect } from "solid-js";
import { createStore } from "solid-js/store";
import { UiImageCanvas } from "~/components/ui/UiImageCanvas";

// This is a simple demo tool copied from template.tsx.  It should build and
// render the placeholder box when you navigate to /tools/foo.

const FooTool: Component = () => {
  const [exampleCount, setExampleCount] = createSignal<number>(0);
  const [actualCanvas, setActualCanvas] = createSignal<HTMLCanvasElement | null>(null);
  const [storeState, setStoreState] = createStore<{foo: string}>({foo: "bar"});

  let canvasRef: UiImageCanvas | undefined;
  const setCanvasRef = (el?: UiImageCanvas) => {
    canvasRef = el;
    if (!el) {
      setActualCanvas(null);
      return;
    }
    requestAnimationFrame(() => setActualCanvas(canvasRef?.canvas ?? null));
  };

  createEffect(() => {
    console.log("foo exampleCount", exampleCount());
  });

  return (
    <div class="flex flex-col border m-4 h-full">
      <ui-tool-header label="FOO DEMO" />
      <ui-image-canvas
        on:ref={(e: CustomEvent) => setCanvasRef(e.detail)}
      />
      <section class="flex justify-end gap-2 p-4 w-full border-b">
        <ui-button label="ACTION1" onClick={() => console.log("foo1")} />
        <ui-button label="ACTION2" onClick={() => console.log("foo2")} />
      </section>
      <section class="grid grid-cols-1 md:grid-cols-2 border-b p-4 gap-4">
        <div class="flex flex-col gap-4">
          <span class="tool-header">// CONTROLS</span>
        </div>
        <div class="flex flex-col gap-4">
            <span class="tool-header">// MORE CONTROLS</span>
        </div>
      </section>
      <div class="placeholder p-4">
        This is the template placeholder for the Foo tool.
      </div>
      <button
        class="ui-button"
        onClick={() => setExampleCount(exampleCount() + 1)}
      >
        Increment ({exampleCount()})
      </button>
    </div>
  );
};

export default FooTool;
