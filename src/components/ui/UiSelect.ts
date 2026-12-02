import { LitElement, html } from "lit";

interface SelectOption {
  label?: string;
  value: string | number;
}

export class UiSelect extends LitElement {
  // 1. Tell TypeScript these properties exist on the class
  options: SelectOption[] = [];
  value: string = "";
  label?: string;

  // 2. Define reactive properties for Lit's engine
  static get properties() {
    return {
      options: { type: Array },
      value: { type: String },
      label: { type: String },
    };
  }

  // 3. Override createRenderRoot to disable Shadow DOM so styles can be applied directly
  createRenderRoot() {
    return this;
  }

  constructor() {
    super();
  }

  render() {
    return html`
      <div class="flex items-center justify-end gap-2 w-full">
        ${this.label
          ? html`
              <span
                class="flex items-center text-[10px] font-black uppercase w-24 text-right select-none"
              >
                ${this.label}
              </span>
            `
          : ""}
        <select
          .value=${String(this.value)}
          @change=${(e: Event) => {
            const val = (e.currentTarget as HTMLSelectElement).value;
            this.dispatchEvent(
              new CustomEvent("update", {
                detail: val,
                bubbles: true,
                composed: true, // Required to cross Shadow DOM boundary
              }),
            );
          }}
          class="border border-black bg-white px-2 h-8 text-[11px] font-bold outline-none w-full cursor-pointer"
        >
          ${this.options.map(
            (opt) => html`
              <option .value=${String(opt.value)} ?selected=${this.value === opt.value}>
                ${opt.label?.toUpperCase()}
              </option>
            `,
          )}
        </select>
      </div>
    `;
  }
}

if (!customElements.get("ui-select")) {
  customElements.define("ui-select", UiSelect);
}
