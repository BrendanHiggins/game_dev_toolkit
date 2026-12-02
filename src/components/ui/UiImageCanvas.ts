import { LitElement, html } from "lit";

export class UiImageCanvas extends LitElement {
  // Optional display size (CSS) controlled from Solid via `prop:displayWidth` etc.
  public displayWidth: string | undefined = undefined;
  public displayHeight: string | undefined = undefined;

  static get properties() {
    return {
      displayWidth: { type: String, attribute: "display-width" },
      displayHeight: { type: String, attribute: "display-height" },
    };
  }

  get canvas(): HTMLCanvasElement | null {
    return this.querySelector("canvas");
  }

  createRenderRoot() {
    this.style.display = "block";
    return this;
  }

  render() {
    const useInline = this.displayWidth || this.displayHeight;
    const style = `image-rendering: pixelated; ${this.displayWidth ? `width: ${this.displayWidth};` : ""} ${
      this.displayHeight ? `height: ${this.displayHeight};` : ""
    }`;

    return html`
      <section class="flex py-4 w-full items-center justify-center border-b">
        <canvas
          class="z-10 ${useInline
            ? "block"
            : "max-w-full max-h-[70vh] block"} border border-black bg-white"
          style="${style}"
        ></canvas>
      </section>
    `;
  }
}

if (!customElements.get("ui-image-canvas")) {
  customElements.define("ui-image-canvas", UiImageCanvas);
}
