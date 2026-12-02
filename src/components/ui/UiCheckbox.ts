import { LitElement, html } from "lit";

export class UiCheckbox extends LitElement {
  // 1. Property declarations for TS
  value: boolean = false;
  label: string = "";

  // 2. Lit reactive properties
  static get properties() {
    return {
      value: { type: Boolean },
      label: { type: String },
    };
  }

  // 3. Disable Shadow DOM
  createRenderRoot() {
    return this;
  }

  constructor() {
    super();
  }

  render() {
    return html`
      <div class="flex items-center justify-between py-2">
        <span class="text-[10px] font-black uppercase select-none">${this.label}</span>
        <input
          type="checkbox"
          .checked=${this.value}
          @change=${(e: Event) => {
            const isChecked = (e.currentTarget as HTMLInputElement).checked;
            this.dispatchEvent(
              new CustomEvent("update", {
                detail: isChecked,
                bubbles: true,
                composed: true,
              }),
            );
          }}
          class="w-4 h-4 accent-black border border-black cursor-pointer appearance-none checked:bg-black checked:after:content-['✓'] checked:after:text-white checked:after:flex checked:after:justify-center checked:after:text-[10px] bg-white transition-colors"
        />
      </div>
    `;
  }
}

if (!customElements.get("ui-checkbox")) {
  customElements.define("ui-checkbox", UiCheckbox);
}
