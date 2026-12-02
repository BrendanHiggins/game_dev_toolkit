import { LitElement, html } from "lit";

export class UiNumberInput extends LitElement {
  value: number = 0;
  placeholder: string = "";
  min?: number;
  max?: number;

  static get properties() {
    return {
      value: { type: Number },
      placeholder: { type: String },
      min: { type: Number },
      max: { type: Number },
    };
  }

  createRenderRoot() {
    return this;
  }

  render() {
    return html`
      <input
        type="number"
        .value=${String(this.value)}
        placeholder=${this.placeholder}
        ?min=${this.min !== undefined}
        .min=${this.min}
        ?max=${this.max !== undefined}
        .max=${this.max}
        @input=${(e: Event) => {
          const val = parseFloat((e.currentTarget as HTMLInputElement).value);
          this.dispatchEvent(
            new CustomEvent("update", {
              detail: val,
              bubbles: true,
              composed: true,
            }),
          );
        }}
        class="border border-black px-2 h-8 w-28"
      />
    `;
  }
}

if (!customElements.get("ui-number-input")) {
  customElements.define("ui-number-input", UiNumberInput);
}
