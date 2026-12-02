import { LitElement, html } from "lit";

export class UiButton extends LitElement {
  label: string = "";
  disabled: boolean = false;

  static get properties() {
    return {
      label: { type: String },
      disabled: { type: Boolean },
    };
  }

  createRenderRoot() {
    return this;
  }

  render() {
    return html`
      <button
        ?disabled=${this.disabled}
        class="btn w-full disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:invert-0"
      >
        ${this.label}
      </button>
    `;
  }
}

if (!customElements.get("ui-button")) {
  customElements.define("ui-button", UiButton);
}
