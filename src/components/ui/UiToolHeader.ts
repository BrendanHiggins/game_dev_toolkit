import { LitElement, html } from "lit";

export class UiToolHeader extends LitElement {
  label: string = "";

  static get properties() {
    return {
      label: { type: String },
    };
  }

  createRenderRoot() {
    return this;
  }

  render() {
    return html`
      <section class="flex justify-between items-center w-full p-4 border-b">
        <h1 class="text-xl font-black uppercase tracking-tighter">${this.label}</h1>
      </section>
    `;
  }
}

if (!customElements.get("ui-tool-header")) {
  customElements.define("ui-tool-header", UiToolHeader);
}
