import { LitElement, html } from "lit";

export class UiUploadImage extends LitElement {
  label: string = "IMPORT_IMAGE";
  accept: string = "image/*";
  disabled: boolean = false;

  static get properties() {
    return {
      label: { type: String },
      accept: { type: String },
      disabled: { type: Boolean },
    };
  }

  createRenderRoot() {
    return this;
  }

  private _handleFile(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      // Dispatched as a unique event name to avoid native 'change' conflicts
      this.dispatchEvent(
        new CustomEvent("file-upload", {
          detail: input.files[0],
          bubbles: true,
          composed: true,
        }),
      );
      // Reset input so the same file can be uploaded twice if needed
      input.value = "";
    }
  }

  render() {
    return html`
      <label
        class="btn w-full flex items-center justify-center cursor-pointer ${this.disabled
          ? "opacity-50 pointer-events-none"
          : ""}"
      >
        ${this.label}
        <input
          type="file"
          class="hidden"
          .accept=${this.accept}
          ?disabled=${this.disabled}
          @change=${this._handleFile}
        />
      </label>
    `;
  }
}

if (!customElements.get("ui-upload-image")) {
  customElements.define("ui-upload-image", UiUploadImage);
}
