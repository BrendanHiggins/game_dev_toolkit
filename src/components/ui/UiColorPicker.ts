import { LitElement, html, PropertyValues } from "lit";
import { live } from "lit/directives/live.js";

export class UiColorPicker extends LitElement {
  // Properties controlled by SolidJS
  public value: string = "#000000";
  public label: string = "";
  public isExpanded: boolean = false;

  // Internal HSV state for the UI sliders
  private _h: number = 0;
  private _s: number = 0;
  private _v: number = 0;

  static get properties() {
    return {
      value: {
        type: String,
        hasChanged(newVal: string, oldVal: string) {
          // Stop the update if the HEX is identical (case-insensitive)
          return newVal?.toLowerCase() !== oldVal?.toLowerCase();
        },
      },
      label: { type: String },
      isExpanded: { type: Boolean, attribute: "is-expanded" },
      _h: { state: true, type: Number },
      _s: { state: true, type: Number },
      _v: { state: true, type: Number },
    };
  }

  // Disable Shadow DOM so Tailwind classes from your app work inside
  createRenderRoot() {
    return this;
  }

  /**
   * EMERGENCY BRAKE: This prevents the "scheduled an update after update completed" error.
   * If SolidJS pushes a value that matches what we already have, we skip the Lit render.
   */
  shouldUpdate(changedProps: PropertyValues<this>) {
    if (changedProps.has("value")) {
      const oldVal = changedProps.get("value")?.toString().toLowerCase();
      const newVal = this.value?.toString().toLowerCase();
      if (oldVal === newVal) return false;
    }
    return true;
  }

  willUpdate(changed: PropertyValues<this>) {
    if (changed.has("value")) {
      this._updateInternalHSV();
    }
  }

  _updateInternalHSV() {
    const hex = (this.value || "#000000").replace("#", "");
    const r = parseInt(hex.substring(0, 2), 16) / 255 || 0;
    const g = parseInt(hex.substring(2, 4), 16) / 255 || 0;
    const b = parseInt(hex.substring(4, 6), 16) / 255 || 0;

    const max = Math.max(r, g, b),
      min = Math.min(r, g, b);
    const d = max - min;

    const newV = max * 100;
    const newS = max === 0 ? 0 : (d / max) * 100;

    let newH = 0;
    if (max !== min) {
      if (max === r) newH = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) newH = (b - r) / d + 2;
      else if (max === b) newH = (r - g) / d + 4;
      newH *= 60;
    }

    // Only update state if values actually changed (avoids extra Lit updates)
    if (this._h !== newH) this._h = newH;
    if (this._s !== newS) this._s = newS;
    if (this._v !== newV) this._v = newV;
  }

  _toggle(e: Event) {
    e.stopPropagation();
    // Toggle internal expansion state so the picker UI opens/closes
    this.isExpanded = !this.isExpanded;
    this.requestUpdate();

    // Emit compatibility event for callers that listen for `color-toggle`
    this.dispatchEvent(
      new CustomEvent("color-toggle", {
        detail: this.isExpanded,
        bubbles: true,
        composed: true,
      }),
    );
  }

  _handleGrid(e: MouseEvent) {
    if (e.buttons !== 1) return;
    const rect = (this.querySelector(".picker-grid") as HTMLElement).getBoundingClientRect();
    this._s = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    this._v = Math.max(0, Math.min(100, (1 - (e.clientY - rect.top) / rect.height) * 100));
    this._notify();
  }

  _notify() {
    const hex = this._hsvToHex(this._h, this._s, this._v);

    // 1. Strict equality check (already present, which is good)
    if (hex.toLowerCase() === this.value?.toLowerCase()) return;

    // 2. Defer the event dispatch to the next "tick"
    // This lets Lit finish its current update before Solid triggers a new one
    queueMicrotask(() => {
      this.dispatchEvent(
        new CustomEvent("update", {
          detail: hex,
          bubbles: true,
          composed: true,
        }),
      );
    });
  }

  _hsvToHex(h: number, s: number, v: number) {
    s /= 100;
    v /= 100;
    const f = (n: number, k = (n + h / 60) % 6) => v - v * s * Math.max(Math.min(k, 4 - k, 1), 0);
    const toHex = (x: number) =>
      Math.round(x * 255)
        .toString(16)
        .padStart(2, "0");
    return `#${toHex(f(5))}${toHex(f(3))}${toHex(f(1))}`.toUpperCase();
  }

  render() {
    return html`
      <div class="flex flex-col w-full">
        <div class="flex items-center gap-2">
          <div
            @click="${this._toggle}"
            class="w-6 h-6 border border-black cursor-pointer active:shadow-none transition-all"
            style="background-color: ${this.value}"
          ></div>
          <span class="text-[10px] font-mono font-bold uppercase">${this.value}</span>
        </div>

        <div
          class="${this.isExpanded
            ? "flex"
            : "hidden"} flex-col mt-4 p-2 border border-black bg-white"
        >
          <div
            class="picker-grid relative w-full h-32 mb-2 cursor-crosshair border border-black"
            style="background-color: hsl(${this._h}, 100%, 50%);"
            @mousedown="${this._handleGrid}"
            @mousemove="${this._handleGrid}"
          >
            <div class="absolute inset-0 bg-linear-to-r from-white to-transparent"></div>
            <div class="absolute inset-0 bg-linear-to-t from-black to-transparent"></div>

            <div
              class="absolute w-2 h-2 border border-white rounded-full -translate-x-1/2 translate-y-1/2 pointer-events-none mix-blend-difference"
              style="left: ${this._s}%; bottom: ${this._v}%;"
            ></div>
          </div>

          <input
            type="range"
            min="0"
            max="360"
            .value="${live(this._h.toString())}"
            @input="${(e: any) => {
              this._h = e.target.value;
              this._notify();
            }}"
            class="w-full h-4 appearance-none cursor-pointer border-y border-black mb-1"
            style="background: linear-gradient(to right, #f00 0%, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00 100%);"
          />

          <button
            @click="${this._toggle}"
            class="text-[9px] font-black uppercase text-right hover:underline"
          >
            [ Close ]
          </button>
        </div>
      </div>
    `;
  }
}

if (!customElements.get("ui-color-picker")) {
  customElements.define("ui-color-picker", UiColorPicker);
}
