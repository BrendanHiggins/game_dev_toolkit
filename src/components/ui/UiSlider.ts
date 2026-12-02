import { LitElement, html } from "lit";

export class UiSlider extends LitElement {
  // 1. Property declarations for TS
  value: number = 0;
  label: string = "";
  min: number = 0;
  max: number = 100;
  step: number = 1;

  // 2. Lit reactive properties
  static get properties() {
    return {
      value: { type: Number },
      label: { type: String },
      min: { type: Number },
      max: { type: Number },
    };
  }

  // 3. Disable Shadow DOM to use global Tailwind styles
  createRenderRoot() {
    return this;
  }

  constructor() {
    super();
  }

  render() {
    return html`
      <div class="flex flex-col items-center h-12 gap-2">
        <label class="text-[11px] text-left w-full">${this.label}</label>
        <div class="flex flex-row items-center justify-between w-full gap-2">
          <input
            type="range"
            .min=${String(this.min)}
            .max=${String(this.max)}
            .value=${String(this.value)}
            .step=${String(this.step)}
            @input=${(e: Event) => {
              const val = parseInt((e.currentTarget as HTMLInputElement).value);
              this.dispatchEvent(
                new CustomEvent("update", {
                  detail: val,
                  bubbles: true,
                  composed: true,
                }),
              );
            }}
            class="w-full accent-black cursor-pointer"
          />
          <span class="border border-black px-1.5 w-24 text-center">${this.value}%</span>
        </div>
      </div>
    `;
  }
}

if (!customElements.get("ui-slider")) {
  customElements.define("ui-slider", UiSlider);
}
