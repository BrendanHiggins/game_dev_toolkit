import { LitElement, html } from "lit";

export class UiToggle extends LitElement {
  value: boolean = false;
  label: string = "";

  static get properties() {
    return {
      value: { type: Boolean },
      label: { type: String },
    };
  }

  createRenderRoot() {
    return this;
  }

  private _handleChange(e: Event) {
    const isChecked = (e.currentTarget as HTMLInputElement).checked;
    this.dispatchEvent(
      new CustomEvent("update", {
        detail: isChecked,
        bubbles: true,
        composed: true,
      }),
    );
  }

  render() {
    return html`
      <div class="flex items-center justify-between py-2 group">
        <span class="text-[10px] font-black uppercase select-none">${this.label}</span>

        <label class="relative inline-flex items-center cursor-pointer">
          <input
            type="checkbox"
            class="sr-only peer"
            .checked=${this.value}
            @change=${this._handleChange}
          />
          <div
            class="w-10 h-5 bg-white border border-black transition-colors 
                      peer-checked:bg-black group-hover:border-neutral-500"
          ></div>
          <div
            class="absolute left-0.75 top-0.75 w-3.5 h-3.5 bg-black border border-black transition-all 
                      peer-checked:translate-x-5 peer-checked:bg-white peer-checked:border-white"
          ></div>
        </label>
      </div>
    `;
  }
}

if (!customElements.get("ui-toggle")) {
  customElements.define("ui-toggle", UiToggle);
}
